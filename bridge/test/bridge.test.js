// End-to-end test of the bridge against a mock provider (OAuth + MCP).
// Run: node test/bridge.test.js
import http from "node:http";
import assert from "node:assert/strict";
import crypto from "node:crypto";

const seen = { tokenCalls: [], mcpCalls: [] };
let refreshCount = 0;

const upstream = http.createServer(async (req, res) => {
  let body = "";
  for await (const c of req) body += c;
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/token") {
    const f = Object.fromEntries(new URLSearchParams(body));
    seen.tokenCalls.push({ f, auth: req.headers.authorization });
    res.setHeader("content-type", "application/json");
    if (f.grant_type === "authorization_code" && f.code === "good-code") {
      return res.end(JSON.stringify({ access_token: "UP-ACCESS-1", refresh_token: "UP-REFRESH-1", expires_in: 7200 }));
    }
    if (f.grant_type === "refresh_token" && f.refresh_token === "UP-REFRESH-1") {
      refreshCount++;
      return res.end(JSON.stringify({ access_token: `UP-ACCESS-R${refreshCount}`, expires_in: 7200 }));
    }
    return res.end(JSON.stringify({ error: "bad_verification_code" }));
  }
  if (url.pathname.startsWith("/mcp")) {
    seen.mcpCalls.push({ path: url.pathname, query: url.search, auth: req.headers.authorization, session: req.headers["mcp-session-id"], body });
    if (req.headers.authorization === "Bearer REVOKED") { res.statusCode = 401; return res.end(); }
    res.setHeader("mcp-session-id", "sess-123");
    res.setHeader("content-type", "text/event-stream");
    res.write(`event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id: 1, result: { echo: JSON.parse(body || "{}").method } })}\n\n`);
    return res.end();
  }
  res.statusCode = 404;
  res.end();
});
await new Promise((r) => upstream.listen(0, r));
const U = `http://127.0.0.1:${upstream.address().port}`;

Object.assign(process.env, {
  BRIDGE_SECRET: "x".repeat(48),
  PUBLIC_URL: "https://bridge.test",
  GITHUB_CLIENT_ID: "gh-client",
  GITHUB_CLIENT_SECRET: "gh-secret",
  GITHUB_AUTHORIZE_URL: `${U}/authorize`,
  GITHUB_TOKEN_URL: `${U}/token`,
  GITHUB_MCP_URL: `${U}/mcp/`,
  SUPABASE_CLIENT_ID: "sb-client",
  SUPABASE_CLIENT_SECRET: "sb-secret",
  SUPABASE_AUTHORIZE_URL: `${U}/authorize`,
  SUPABASE_TOKEN_URL: `${U}/token`,
  SUPABASE_MCP_URL: `${U}/mcp?features=database,docs`,
});
const { handle } = await import("../api/bridge.js");

const B = "https://bridge.test";
// Simulate Vercel's rewrite: every path arrives at /api/bridge?__path=...
const call = (path, init = {}) => {
  const u = new URL(B + path);
  const inner = new URL(`${B}/api/bridge`);
  inner.searchParams.set("__path", u.pathname.slice(1));
  for (const [k, v] of u.searchParams) inner.searchParams.append(k, v);
  return handle(new Request(inner, init));
};
const CLAUDE_CB = "https://claude.ai/api/mcp/auth_callback";
let passed = 0;
const ok = (name) => { passed++; console.log("  ok -", name); };

for (const p of ["github", "supabase"]) {
  console.log(`\n${p}`);

  // 1. unauthenticated MCP call -> 401 with discovery pointer
  let r = await call(`/${p}/mcp`, { method: "POST", body: "{}" });
  assert.equal(r.status, 401);
  const wa = r.headers.get("www-authenticate");
  assert.match(wa, new RegExp(`resource_metadata="${B}/.well-known/oauth-protected-resource/${p}/mcp"`));
  ok("401 + WWW-Authenticate resource_metadata");

  // 2. discovery
  r = await call(`/.well-known/oauth-protected-resource/${p}/mcp`);
  const prm = await r.json();
  assert.equal(prm.resource, `${B}/${p}/mcp`);
  assert.deepEqual(prm.authorization_servers, [`${B}/${p}`]);
  r = await call(`/.well-known/oauth-authorization-server/${p}`);
  const asm = await r.json();
  assert.equal(asm.issuer, `${B}/${p}`);
  assert.ok(asm.registration_endpoint && asm.code_challenge_methods_supported.includes("S256"));
  r = await call(`/.well-known/openid-configuration/${p}`);
  assert.equal(r.status, 200);
  ok("protected-resource + authorization-server metadata");

  // 3. DCR; reject foreign redirect
  r = await call(`/${p}/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ redirect_uris: ["https://evil.example/cb"] }) });
  assert.equal(r.status, 400);
  r = await call(`/${p}/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: "Claude", redirect_uris: [CLAUDE_CB] }) });
  assert.equal(r.status, 201);
  const { client_id } = await r.json();
  ok("dynamic client registration (foreign redirect refused)");

  // 4. authorize -> provider
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  const q = new URLSearchParams({ response_type: "code", client_id, redirect_uri: CLAUDE_CB, state: "claude-state", code_challenge: challenge, code_challenge_method: "S256", resource: `${B}/${p}/mcp` });
  r = await call(`/${p}/authorize?${q}`);
  assert.equal(r.status, 302);
  const up = new URL(r.headers.get("location"));
  assert.equal(up.origin + up.pathname, `${U}/authorize`);
  assert.equal(up.searchParams.get("client_id"), p === "github" ? "gh-client" : "sb-client");
  assert.equal(up.searchParams.get("redirect_uri"), `${B}/${p}/callback`);
  r = await call(`/${p}/authorize?${new URLSearchParams({ ...Object.fromEntries(q), redirect_uri: "https://claude.ai/other" })}`);
  assert.equal(r.status, 400);
  ok("authorize redirects to provider; unregistered redirect refused");

  // 5. provider calls back
  r = await call(`/${p}/callback?code=good-code&state=${encodeURIComponent(up.searchParams.get("state"))}`);
  assert.equal(r.status, 302);
  const back = new URL(r.headers.get("location"));
  assert.equal(back.origin + back.pathname, CLAUDE_CB);
  assert.equal(back.searchParams.get("state"), "claude-state");
  const code = back.searchParams.get("code");
  assert.ok(code);
  const tc = seen.tokenCalls.at(-1);
  if (p === "github") assert.equal(tc.f.client_secret, "gh-secret");
  else assert.equal(tc.auth, "Basic " + Buffer.from("sb-client:sb-secret").toString("base64"));
  assert.ok(!back.toString().includes("UP-ACCESS"));
  ok("callback swaps code server-side, upstream token never exposed");

  // 6. token exchange: bad PKCE fails, good succeeds
  const form = (o) => ({ method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(o).toString() });
  r = await call(`/${p}/token`, form({ grant_type: "authorization_code", code, client_id, redirect_uri: CLAUDE_CB, code_verifier: "wrong" }));
  assert.equal(r.status, 400);
  r = await call(`/${p}/token`, form({ grant_type: "authorization_code", code, client_id, redirect_uri: CLAUDE_CB, code_verifier: verifier }));
  assert.equal(r.status, 200);
  const tok = await r.json();
  assert.equal(tok.token_type, "Bearer");
  assert.ok(tok.access_token && tok.refresh_token && tok.expires_in > 0);
  assert.ok(!JSON.stringify(tok).includes("UP-ACCESS"));
  ok("token exchange with PKCE (wrong verifier refused)");

  // 7. MCP proxied with upstream token, session header and SSE passed through, query merged
  r = await call(`/${p}/mcp?read_only=true`, {
    method: "POST",
    headers: { authorization: `Bearer ${tok.access_token}`, "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("mcp-session-id"), "sess-123");
  assert.match(r.headers.get("content-type"), /text\/event-stream/);
  const sse = await r.text();
  assert.match(sse, /"echo":"tools\/list"/);
  const mc = seen.mcpCalls.at(-1);
  assert.equal(mc.auth, "Bearer UP-ACCESS-1");
  assert.match(mc.query, /read_only=true/);
  if (p === "supabase") assert.match(mc.query, /features=database/);
  ok("MCP proxied: upstream bearer, session id, SSE stream, query merged");

  // 8. token for one provider is refused by the other
  const other = p === "github" ? "supabase" : "github";
  r = await call(`/${other}/mcp`, { method: "POST", headers: { authorization: `Bearer ${tok.access_token}` }, body: "{}" });
  assert.equal(r.status, 401);
  ok("token bound to its provider");

  // 9. refresh
  r = await call(`/${p}/token`, form({ grant_type: "refresh_token", refresh_token: tok.refresh_token, client_id }));
  assert.equal(r.status, 200);
  const tok2 = await r.json();
  await call(`/${p}/mcp`, { method: "POST", headers: { authorization: `Bearer ${tok2.access_token}` }, body: "{}" });
  assert.match(seen.mcpCalls.at(-1).auth, /^Bearer UP-ACCESS-R\d+$/);
  ok("refresh_token renews upstream access");

  // 10. tampered token refused
  r = await call(`/${p}/mcp`, { method: "POST", headers: { authorization: `Bearer ${tok.access_token.slice(0, -2)}xx` }, body: "{}" });
  assert.equal(r.status, 401);
  ok("tampered token refused");
}

// Landing page
const home = await call("/");
assert.match(await home.text(), /bridge\.test\/github\/mcp/);
ok("landing page lists endpoints");

upstream.close();
console.log(`\nall ${passed} checks passed`);

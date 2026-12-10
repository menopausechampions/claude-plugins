// Claude connector bridge.
//
// Gives each upstream service (GitHub, Supabase) its own MCP address with its own
// OAuth 2.1 sign-in, so a second account can sit beside Claude's native connectors.
//
//   /{provider}/mcp            MCP endpoint, proxied to the provider's official MCP server
//   /{provider}/register       Dynamic Client Registration (RFC 7591)
//   /{provider}/authorize      starts sign-in, sends the person to the provider
//   /{provider}/callback       provider returns here; bridge swaps the code server-side
//   /{provider}/token          authorization_code (PKCE S256) and refresh_token grants
//   /.well-known/...           RFC 9728 and RFC 8414 metadata, path-inserted per provider
//
// It is stateless: client ids, codes and tokens are AES-256-GCM sealed with BRIDGE_SECRET.
// Upstream tokens only ever exist inside sealed values. Nothing is stored.
//
// Environment (set in Vercel, never in the repo):
//   BRIDGE_SECRET                     long random string
//   GITHUB_CLIENT_ID / _SECRET        GitHub OAuth app, callback {PUBLIC_URL}/github/callback
//   SUPABASE_CLIENT_ID / _SECRET      Supabase OAuth app, callback {PUBLIC_URL}/supabase/callback
//   PUBLIC_URL (optional)             e.g. https://claude-connectors.vercel.app
//   ALLOWED_REDIRECT_HOSTS (optional) comma list; default claude.ai,claude.com + loopback

const te = new TextEncoder();
const td = new TextDecoder();

const env = (k, d = "") => (process.env[k] ?? d);

function providers() {
  return {
    github: {
      label: "GitHub",
      authorizeUrl: env("GITHUB_AUTHORIZE_URL", "https://github.com/login/oauth/authorize"),
      tokenUrl: env("GITHUB_TOKEN_URL", "https://github.com/login/oauth/access_token"),
      mcpUrl: env("GITHUB_MCP_URL", "https://api.githubcopilot.com/mcp/"),
      scope: env("GITHUB_SCOPES", "repo read:org read:user user:email workflow"),
      clientId: env("GITHUB_CLIENT_ID"),
      clientSecret: env("GITHUB_CLIENT_SECRET"),
      tokenAuth: "post",
    },
    supabase: {
      label: "Supabase",
      authorizeUrl: env("SUPABASE_AUTHORIZE_URL", "https://api.supabase.com/v1/oauth/authorize"),
      tokenUrl: env("SUPABASE_TOKEN_URL", "https://api.supabase.com/v1/oauth/token"),
      mcpUrl: env(
        "SUPABASE_MCP_URL",
        "https://mcp.supabase.com/mcp?features=docs,account,database,debugging,development,functions,branching",
      ),
      scope: env("SUPABASE_SCOPES", ""),
      clientId: env("SUPABASE_CLIENT_ID"),
      clientSecret: env("SUPABASE_CLIENT_SECRET"),
      tokenAuth: "basic",
    },
  };
}

const TTL = {
  client: 10 * 365 * 86400,
  state: 15 * 60,
  code: 5 * 60,
  access: 3600,
  refresh: 90 * 86400,
};

// ---------- encoding and sealing ----------

function b64u(bytes) {
  let s = "";
  const b = new Uint8Array(bytes);
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unb64u(str) {
  const s = atob(str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

// The sealing key comes from BRIDGE_SECRET when set; otherwise it is derived from the
// OAuth apps' client secrets (high-entropy values the bridge already holds), so a
// deployment needs no extra secret. Rotating either source signs everyone out.
function keySource() {
  const explicit = env("BRIDGE_SECRET");
  if (explicit) return explicit.length >= 32 ? `bridge:${explicit}` : null;
  const derived = [env("SUPABASE_CLIENT_SECRET"), env("GITHUB_CLIENT_SECRET")].filter(Boolean).join("|");
  return derived.length >= 20 ? `derived:${derived}` : null;
}

let keyCache = { secret: null, key: null };
async function key() {
  const secret = keySource();
  if (!secret) throw new HttpError(500, "server_error", "no sealing key: set SUPABASE_CLIENT_SECRET (or BRIDGE_SECRET, 32+ characters)");
  if (keyCache.secret !== secret) {
    const raw = await crypto.subtle.digest("SHA-256", te.encode(secret));
    keyCache = { secret, key: await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]) };
  }
  return keyCache.key;
}

const now = () => Math.floor(Date.now() / 1000);

async function seal(type, data, ttl) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = te.encode(JSON.stringify({ ...data, x: now() + ttl }));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: te.encode(type) }, await key(), body);
  return `${type}.${b64u(iv)}.${b64u(ct)}`;
}

async function unseal(type, token) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== type) return null;
  try {
    const pt = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: unb64u(parts[1]), additionalData: te.encode(type) },
      await key(),
      unb64u(parts[2]),
    );
    const data = JSON.parse(td.decode(pt));
    if (!data.x || data.x < now()) return null;
    return data;
  } catch {
    return null;
  }
}

// ---------- helpers ----------

class HttpError extends Error {
  constructor(status, error, description) {
    super(description);
    this.status = status;
    this.error = error;
  }
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
  "access-control-allow-headers": "authorization, content-type, accept, mcp-session-id, mcp-protocol-version, last-event-id",
  "access-control-expose-headers": "mcp-session-id, www-authenticate",
};

function json(obj, status = 200, extra = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...CORS, ...extra },
  });
}
const redirect = (url) => new Response(null, { status: 302, headers: { location: url, "cache-control": "no-store" } });

function oauthError(status, error, description) {
  return json({ error, error_description: description }, status);
}

function allowedRedirect(uri) {
  let u;
  try { u = new URL(uri); } catch { return false; }
  const loopback = ["localhost", "127.0.0.1", "[::1]"];
  if (u.protocol === "http:" && loopback.includes(u.hostname)) return true;
  if (u.protocol !== "https:") return false;
  const hosts = env("ALLOWED_REDIRECT_HOSTS", "claude.ai,claude.com").split(",").map((h) => h.trim()).filter(Boolean);
  return hosts.some((h) => u.hostname === h || u.hostname.endsWith("." + h));
}

async function readForm(request) {
  const type = request.headers.get("content-type") || "";
  const text = await request.text();
  if (type.includes("application/json")) {
    try { return JSON.parse(text || "{}"); } catch { return {}; }
  }
  return Object.fromEntries(new URLSearchParams(text));
}

async function s256(verifier) {
  return b64u(await crypto.subtle.digest("SHA-256", te.encode(verifier)));
}

function base(request) {
  const configured = env("PUBLIC_URL").replace(/\/+$/, "");
  if (configured) return configured;
  const u = new URL(request.url);
  const proto = request.headers.get("x-forwarded-proto") || u.protocol.replace(":", "");
  const host = request.headers.get("x-forwarded-host") || u.host;
  return `${proto}://${host}`;
}

// ---------- metadata ----------

function resourceMetadata(b, p) {
  return {
    resource: `${b}/${p}/mcp`,
    authorization_servers: [`${b}/${p}`],
    bearer_methods_supported: ["header"],
    resource_name: `${providers()[p].label} (connector bridge)`,
  };
}

function authServerMetadata(b, p) {
  return {
    issuer: `${b}/${p}`,
    authorization_endpoint: `${b}/${p}/authorize`,
    token_endpoint: `${b}/${p}/token`,
    registration_endpoint: `${b}/${p}/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [],
  };
}

function wwwAuthenticate(b, p, error) {
  const parts = [`Bearer resource_metadata="${b}/.well-known/oauth-protected-resource/${p}/mcp"`];
  if (error) parts.push(`error="${error}"`);
  return parts.join(", ");
}

// ---------- upstream token calls ----------

async function upstreamToken(cfg, params) {
  if (!cfg.clientId || !cfg.clientSecret) throw new HttpError(500, "server_error", `${cfg.label} OAuth app is not configured on the bridge`);
  const body = new URLSearchParams(params);
  const headers = { "content-type": "application/x-www-form-urlencoded", accept: "application/json" };
  if (cfg.tokenAuth === "basic") {
    headers.authorization = "Basic " + btoa(`${cfg.clientId}:${cfg.clientSecret}`);
  } else {
    body.set("client_id", cfg.clientId);
    body.set("client_secret", cfg.clientSecret);
  }
  const res = await fetch(cfg.tokenUrl, { method: "POST", headers, body });
  let data = {};
  try { data = await res.json(); } catch { /* non-JSON */ }
  if (!res.ok || data.error || !data.access_token) {
    throw new HttpError(400, "invalid_grant", `${cfg.label} sign-in failed: ${data.error_description || data.error || res.status}`);
  }
  return {
    a: data.access_token,
    r: data.refresh_token || null,
    ae: data.expires_in ? now() + Number(data.expires_in) : null,
  };
}

async function issueTokens(p, clientId, up) {
  let ttl = TTL.access;
  if (up.ae) ttl = Math.max(60, Math.min(ttl, up.ae - now() - 60));
  const access_token = await seal("at", { p, c: clientId, a: up.a }, ttl);
  const refresh_token = await seal("rt", { p, c: clientId, a: up.a, r: up.r, ae: up.ae }, TTL.refresh);
  return json({ access_token, token_type: "Bearer", expires_in: ttl, refresh_token });
}

// ---------- handlers ----------

async function register(request, b, p) {
  const meta = await readForm(request);
  const uris = Array.isArray(meta.redirect_uris) ? meta.redirect_uris : [];
  if (!uris.length) return oauthError(400, "invalid_redirect_uri", "redirect_uris is required");
  const bad = uris.find((u) => !allowedRedirect(u));
  if (bad) return oauthError(400, "invalid_redirect_uri", `redirect URI not allowed: ${bad}`);
  const client_id = await seal("ci", { p, r: uris, n: String(meta.client_name || "").slice(0, 100) }, TTL.client);
  return json(
    {
      client_id,
      client_id_issued_at: now(),
      redirect_uris: uris,
      client_name: meta.client_name,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    201,
  );
}

async function authorize(request, b, p, cfg) {
  const q = new URL(request.url).searchParams;
  const clientId = q.get("client_id");
  const redirectUri = q.get("redirect_uri");
  const client = await unseal("ci", clientId);
  if (!client || client.p !== p) return oauthError(400, "invalid_client", "unknown client_id; register first");
  if (!redirectUri || !client.r.includes(redirectUri)) return oauthError(400, "invalid_request", "redirect_uri does not match registration");

  const back = (err, desc) => {
    const u = new URL(redirectUri);
    u.searchParams.set("error", err);
    if (desc) u.searchParams.set("error_description", desc);
    if (q.get("state")) u.searchParams.set("state", q.get("state"));
    return redirect(u.toString());
  };
  if (q.get("response_type") !== "code") return back("unsupported_response_type");
  const challenge = q.get("code_challenge");
  if (!challenge || (q.get("code_challenge_method") || "plain") !== "S256") return back("invalid_request", "PKCE with S256 is required");
  if (!cfg.clientId) return back("server_error", `${cfg.label} OAuth app is not configured on the bridge`);

  const state = await seal("st", { p, c: clientId, ru: redirectUri, s: q.get("state") || "", cc: challenge }, TTL.state);
  const up = new URL(cfg.authorizeUrl);
  up.searchParams.set("client_id", cfg.clientId);
  up.searchParams.set("redirect_uri", `${b}/${p}/callback`);
  up.searchParams.set("response_type", "code");
  up.searchParams.set("state", state);
  if (cfg.scope) up.searchParams.set("scope", cfg.scope);
  if (p === "github") up.searchParams.set("prompt", "select_account");
  return redirect(up.toString());
}

async function callback(request, b, p, cfg) {
  const q = new URL(request.url).searchParams;
  const st = await unseal("st", q.get("state"));
  if (!st || st.p !== p) return new Response("This sign-in link has expired. Start again from Claude.", { status: 400 });
  const toClient = (params) => {
    const u = new URL(st.ru);
    for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
    if (st.s) u.searchParams.set("state", st.s);
    return redirect(u.toString());
  };
  if (q.get("error")) return toClient({ error: "access_denied", error_description: q.get("error_description") || q.get("error") });
  if (!q.get("code")) return toClient({ error: "invalid_request", error_description: "no code from provider" });
  let up;
  try {
    up = await upstreamToken(cfg, { grant_type: "authorization_code", code: q.get("code"), redirect_uri: `${b}/${p}/callback` });
  } catch (e) {
    return toClient({ error: "server_error", error_description: e.message });
  }
  const code = await seal("cd", { p, c: st.c, ru: st.ru, cc: st.cc, up }, TTL.code);
  return toClient({ code });
}

async function token(request, b, p, cfg) {
  const f = await readForm(request);
  if (f.grant_type === "authorization_code") {
    const d = await unseal("cd", f.code);
    if (!d || d.p !== p) return oauthError(400, "invalid_grant", "code is invalid or expired");
    if (f.client_id && f.client_id !== d.c) return oauthError(400, "invalid_grant", "client_id mismatch");
    if (f.redirect_uri && f.redirect_uri !== d.ru) return oauthError(400, "invalid_grant", "redirect_uri mismatch");
    if (!f.code_verifier || (await s256(f.code_verifier)) !== d.cc) return oauthError(400, "invalid_grant", "PKCE verification failed");
    return issueTokens(p, d.c, d.up);
  }
  if (f.grant_type === "refresh_token") {
    const d = await unseal("rt", f.refresh_token);
    if (!d || d.p !== p) return oauthError(400, "invalid_grant", "refresh_token is invalid or expired");
    if (f.client_id && f.client_id !== d.c) return oauthError(400, "invalid_grant", "client_id mismatch");
    let up = { a: d.a, r: d.r, ae: d.ae };
    if (d.r) {
      up = await upstreamToken(cfg, { grant_type: "refresh_token", refresh_token: d.r });
      if (!up.r) up.r = d.r;
    } else if (d.ae && d.ae < now() + 60) {
      return oauthError(400, "invalid_grant", "upstream session ended; sign in again");
    }
    return issueTokens(p, d.c, up);
  }
  return oauthError(400, "unsupported_grant_type", "use authorization_code or refresh_token");
}

const FORWARD_REQ = ["content-type", "accept", "mcp-session-id", "mcp-protocol-version", "last-event-id", "user-agent"];
const FORWARD_RES = ["content-type", "mcp-session-id", "cache-control"];

async function mcp(request, b, p, cfg, rest, query) {
  const auth = request.headers.get("authorization") || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  const t = m ? await unseal("at", m[1].trim()) : null;
  if (!t || t.p !== p) {
    return json({ error: "invalid_token", error_description: "sign in required" }, 401, {
      "www-authenticate": wwwAuthenticate(b, p, m ? "invalid_token" : undefined),
    });
  }

  const target = new URL(cfg.mcpUrl);
  if (rest) target.pathname = target.pathname.replace(/\/?$/, "/") + rest.replace(/^\/+/, "");
  for (const [k, v] of query) target.searchParams.set(k, v);

  const headers = new Headers();
  for (const h of FORWARD_REQ) {
    const v = request.headers.get(h);
    if (v) headers.set(h, v);
  }
  for (const [k, v] of request.headers) if (k.startsWith("x-mcp-")) headers.set(k, v);
  headers.set("authorization", `Bearer ${t.a}`);

  const init = { method: request.method, headers, redirect: "manual" };
  if (!["GET", "HEAD"].includes(request.method)) init.body = await request.arrayBuffer();

  const res = await fetch(target, init);
  if (res.status === 401) {
    return json({ error: "invalid_token", error_description: `${cfg.label} rejected the session; sign in again` }, 401, {
      "www-authenticate": wwwAuthenticate(b, p, "invalid_token"),
    });
  }
  const out = new Headers(CORS);
  for (const h of FORWARD_RES) {
    const v = res.headers.get(h);
    if (v) out.set(h, v);
  }
  return new Response(res.body, { status: res.status, headers: out });
}

function home(b) {
  const list = Object.entries(providers())
    .map(([p, c]) => `<li><strong>${c.label}</strong>: <code>${b}/${p}/mcp</code>${c.clientId ? "" : " (not configured)"}</li>`)
    .join("");
  return new Response(
    `<!doctype html><meta charset="utf-8"><title>Claude connector bridge</title>` +
      `<body style="font-family:system-ui;max-width:40rem;margin:3rem auto;line-height:1.5">` +
      `<h1>Claude connector bridge</h1><p>Second-account connectors for Claude. Add one of these as a connector and sign in with your own account.</p><ul>${list}</ul>` +
      `<p>Source: <a href="https://github.com/menopausechampions/claude-plugins">menopausechampions/claude-plugins</a></p></body>`,
    { headers: { "content-type": "text/html; charset=utf-8" } },
  );
}

// ---------- router ----------

export async function handle(request) {
  try {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const url = new URL(request.url);
    const query = new URLSearchParams(url.search);
    let path = url.pathname;
    if (query.has("__path")) {
      path = "/" + (query.get("__path") || "").replace(/^\/+/, "");
      query.delete("__path");
    }
    path = path.replace(/\/+$/, "") || "/";
    const b = base(request);
    const all = providers();

    if (path === "/") return home(b);

    // RFC 9728 / RFC 8414 discovery, path-inserted and path-appended forms
    let m = path.match(/^\/\.well-known\/oauth-protected-resource\/([a-z]+)(?:\/mcp(?:\/.*)?)?$/) ||
      path.match(/^\/([a-z]+)(?:\/mcp)?\/\.well-known\/oauth-protected-resource$/);
    if (m && all[m[1]]) return json(resourceMetadata(b, m[1]));
    m = path.match(/^\/\.well-known\/(?:oauth-authorization-server|openid-configuration)\/([a-z]+)$/) ||
      path.match(/^\/([a-z]+)\/\.well-known\/(?:oauth-authorization-server|openid-configuration)$/);
    if (m && all[m[1]]) return json(authServerMetadata(b, m[1]));

    m = path.match(/^\/([a-z]+)\/(mcp|register|authorize|callback|token)(\/.*)?$/);
    if (!m || !all[m[1]]) return json({ error: "not_found" }, 404);
    const [, p, action, rest] = m;
    const cfg = all[p];

    if (action === "mcp") return await mcp(request, b, p, cfg, rest || "", query);
    if (rest) return json({ error: "not_found" }, 404);
    if (action === "register" && request.method === "POST") return await register(request, b, p);
    if (action === "authorize" && request.method === "GET") return await authorize(request, b, p, cfg);
    if (action === "callback" && request.method === "GET") return await callback(request, b, p, cfg);
    if (action === "token" && request.method === "POST") return await token(request, b, p, cfg);
    return json({ error: "method_not_allowed" }, 405);
  } catch (e) {
    if (e instanceof HttpError) return oauthError(e.status, e.error, e.message);
    console.error(e);
    return oauthError(500, "server_error", "unexpected error");
  }
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
export const OPTIONS = handle;

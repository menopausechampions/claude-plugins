# Claude connector bridge

Gives each second-account connector its own address and its own OAuth sign-in, so Claude treats it as a separate connection from the native GitHub and Supabase connectors.

| Connector | Address | Forwards to |
| --- | --- | --- |
| GitHub | `https://<bridge>/github/mcp` | `https://api.githubcopilot.com/mcp/` (GitHub's official MCP server) |
| Supabase | `https://<bridge>/supabase/mcp` | `https://mcp.supabase.com/mcp` (Supabase's official MCP server) |

Each person signs in with their own GitHub or Supabase account. The bridge is stateless: client ids, codes and tokens are encrypted with `BRIDGE_SECRET`, and the GitHub or Supabase token only ever exists inside those encrypted values. Nothing is stored.

Optional settings go on the connector address and are passed through, for example `/supabase/mcp?project_ref=abc&read_only=true`, or `/github/mcp/readonly`.

## Deploy (once)

1. Vercel → New Project → import `menopausechampions/claude-plugins`, **Root Directory** `bridge`, no framework, no build command.
2. GitHub OAuth app (organisation settings → Developer settings → OAuth Apps): callback `https://<bridge>/github/callback`.
3. Supabase OAuth app (organisation settings → OAuth Apps): redirect `https://<bridge>/supabase/callback`.
4. Vercel → Settings → Environment Variables: `SUPABASE_CLIENT_ID`, `SUPABASE_CLIENT_SECRET`, `PUBLIC_URL` (`https://<bridge>`), and for GitHub `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `SUPABASE_CLIENT_ID`, `SUPABASE_CLIENT_SECRET`, `PUBLIC_URL` (`https://<bridge>`). Redeploy.

The encryption key is derived from the client secrets unless `BRIDGE_SECRET` (32+ characters) is set. Changing whichever is used signs everyone out.

## Test

`node test/bridge.test.js` runs the full sign-in, token, refresh and proxy flow against a mock provider.

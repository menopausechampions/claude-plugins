# Champions Claude plugins

Shared Claude plugins for Health Champions International / Menopause Champions and Menopause Experts. They let Claude work with a **second** GitHub or Supabase account (the other company's) next to the native connectors, in any Claude account.

| Plugin | What it adds |
| --- | --- |
| `github-second-account` | Identifies each GitHub connection by its login, routes work by repo owner, confirms the account before every write, prefers branch + PR, keeps secrets and customer data from crossing between companies, setup help. |
| `supabase-second-account` | Identifies each Supabase connection by its organisation, routes by project ref, migrations for DDL, confirmed writes with row counts, RLS on new tables, advisors after changes, schema-copy steps, setup help. |

No keys, tokens or customer data live in this repo. Every account is linked by GitHub's or Supabase's own sign-in.

## Set up a Claude account (about 2 minutes, once per account)

1. **Plugins:** Customize → Plugins → **+** → Add marketplace → `menopausechampions/claude-plugins`, then install both plugins. They follow the account into chat, Cowork and Claude Code and update when this repo changes.
2. **Connectors:** Customize → Connectors → Add custom connector, sign-in settings left at their defaults:

| Name | URL | On Connect |
| --- | --- | --- |
| Supabase – <other company> | `https://claude-connectors-sigma.vercel.app/supabase/mcp` | Choose the other company's organisation on "Authorize Claude connector bridge" |
| GitHub – <other company> | `https://api.githubcopilot.com/mcp/` | Be signed in to github.com as the other company's user first |

3. **Check:** in a new chat ask "which GitHub login and which Supabase organisations does each connector reach?"

Verified 10 Dec 2026 in the Health Champions Claude account: official Supabase → menopausechampions; Supabase through the bridge → Menopause Experts, both connected at once; GitHub MCP → maxmenopauseexperts beside the built-in GitHub integration.

Never add a custom connector on `mcp.supabase.com`: Claude attaches the official Supabase plugin to it, and the native and second connections become one sign-in that the two keep taking from each other.

The connectors are custom connectors rather than part of the plugins on purpose: a plugin-declared Supabase connector was merged into the native Supabase connection instead of signing in separately, and GitHub's server only accepts pre-registered sign-in apps.

**Claude Code only:** `/plugin marketplace add menopausechampions/claude-plugins`, then `/plugin install supabase-second-account@champions-claude-plugins` and `/plugin install github-second-account@champions-claude-plugins`. Custom connectors added on claude.ai carry over when Claude Code is signed in with the same Claude account.

## Connector bridge (Supabase)

Claude keeps one sign-in per server address, so a second connector on `mcp.supabase.com` shares the native connector's sign-in and the two knock each other out. The second Supabase account therefore connects through `bridge/`, deployed on Vercel (team Health Champions International, project `claude-connectors`) at `https://claude-connectors-sigma.vercel.app`. It signs in with Supabase's OAuth (app "Claude connector bridge" on the menopausechampions organisation) and forwards to Supabase's official MCP server. GitHub does not need it. See `bridge/README.md`.

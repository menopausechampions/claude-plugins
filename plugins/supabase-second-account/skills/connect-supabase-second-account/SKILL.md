---
name: connect-supabase-second-account
description: Walks the user through linking a second Supabase account or organisation to Claude as a custom connector that signs in with OAuth, alongside the native Supabase connector. Use when the user asks to "connect the other Supabase", "set up Supabase for Menopause Experts", "add a second Supabase account", or when the supabase-accounts skill finds no second-account Supabase tools.
---

# Connect a second Supabase account

The account is linked by Supabase's own sign-in. Never ask for, accept or store a personal access token or service-role key, and never write one into a file, URL, connector header or commit.

## Background for Claude

- The connection is a **custom connector** pointing at the connector bridge, `https://claude-connectors-sigma.vercel.app/supabase/mcp`, which signs in through Supabase's own OAuth (app "Claude connector bridge") and passes requests to Supabase's official MCP server. It must not point at `mcp.supabase.com` directly: Claude keeps one sign-in per server address, so a second connector there shares the native connector's sign-in and each knocks the other out (seen Dec 2026).
- Supabase authorises per organisation: on the consent screen the user picks which organisation the connection may use. If one Supabase login belongs to both companies' organisations, the second connector is simply authorised for the other organisation.
- Optional URL settings, combinable with `&`:
  - `project_ref=<ref>` limits the connector to one project (account-level tools such as `list_projects` disappear).
  - `read_only=true` runs all SQL as a read-only Postgres user and hides write tools.
  - `features=docs,account,database,debugging,development,functions,branching,storage` picks tool groups (storage is off unless listed).
- With no settings, the second connector has the same tools and rights as the native one. Suggest that unless the user wants it narrower.
- A connector added by a Team or Enterprise Owner in Organization settings appears for every member under Customize → Connectors; each member authorises with their own Supabase login. Connectors added on claude.ai are also available in the desktop and mobile apps, and in Claude Code signed in with the same Claude account.

## Steps to give the user

Present these as short numbered steps, filled in with the company name:

1. **Choose the name.** Use "Supabase – <Company>" (for example "Supabase – Menopause Experts"). The name becomes the tool prefix, so keep it stable.
2. **Add the connector.**
   - Team or Enterprise Owner, for everyone: Organization settings → Connectors → Add → Custom → Web.
   - Otherwise, for yourself: Customize → Connectors → Add custom connector.
   - URL: `https://claude-connectors-sigma.vercel.app/supabase/mcp`. Leave the OAuth fields empty. Optional settings go on the end, for example `?project_ref=...&read_only=true`.
3. **Be signed in to the right Supabase user.** If the second organisation belongs to a different Supabase login, sign in to that login at supabase.com/dashboard in the same browser first.
4. **Connect.** Customize → Connectors → the new connector → Connect. On Supabase's screen ("Authorize Claude connector bridge"), choose the **second company's organisation** and approve.
5. **Check it.** In a new chat, ask: "Using Supabase – <Company>, list my organisations and projects." Only the second company's organisation should appear; the native Supabase connector should still show the first.
6. **No approval prompts (optional).** Under Customize → Connectors → the connector, the user can set its tools to "Always allow". Only the user can change this setting; Claude does not change its own permissions.

## Troubleshooting

- **The official Supabase plugin shows "Supabase MCP (Beta)" (or another custom name) inside it, or the native and second connectors keep signing each other out:** there is a custom connector on `mcp.supabase.com`. Claude attaches the official plugin to whichever connector already uses that address, so both become one sign-in. Remove that custom connector, reconnect the official Supabase connector to the first company's organisation, and connect the second account only through the bridge address.

- **Wrong organisation shows up:** Disconnect, connect again, and pick the other organisation on Supabase's consent screen.
- **`list_projects` is missing:** The URL has `project_ref`; that is expected. Remove it to see every project in the organisation.
- **Writes fail with a read-only error:** The URL has `read_only=true`, or the grant only included read scopes. Re-add the connector without it if writes are wanted.
- **Auth settings need changing:** Remove the connector and add it again; auth settings cannot be edited in place.

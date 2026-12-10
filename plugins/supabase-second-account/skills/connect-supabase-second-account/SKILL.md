---
name: connect-supabase-second-account
description: Walks the user through linking a second Supabase account or organisation to Claude as a custom connector that signs in with OAuth, alongside the native Supabase connector. Use when the user asks to "connect the other Supabase", "set up Supabase for Menopause Experts", "add a second Supabase account", or when the supabase-accounts skill finds no second-account Supabase tools.
---

# Connect a second Supabase account

The account is linked by Supabase's own sign-in. Never ask for, accept or store a personal access token or service-role key, and never write one into a file, URL, connector header or commit.

## Background for Claude

- The connection is a **custom connector** pointing at Supabase's official remote MCP server, `https://mcp.supabase.com/mcp`. It supports OAuth with automatic client registration, so no OAuth app is needed.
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
   - URL: `https://mcp.supabase.com/mcp?features=docs,account,database,debugging,development,functions,branching` (the default tool groups written out; tested working beside the native connector, Dec 2026). Leave the OAuth fields empty.
   - Do not rely on a connector declared inside a plugin for this: it was merged into the native Supabase connection instead of signing in separately.
3. **Be signed in to the right Supabase user.** If the second organisation belongs to a different Supabase login, sign in to that login at supabase.com/dashboard in the same browser first.
4. **Connect.** Customize → Connectors → the new connector → Connect. On Supabase's screen, choose the **second company's organisation** and approve.
5. **Check it.** In a new chat, ask: "Using Supabase – <Company>, list my organisations and projects." Only the second company's organisation should appear; the native Supabase connector should still show the first.
6. **Optional limits.** Under Customize → Connectors → the connector, set `execute_sql`, `apply_migration`, `deploy_edge_function`, `merge_branch`, `reset_branch` and `pause_project` to "Needs approval" or "Blocked".

## Troubleshooting

- **Wrong organisation shows up:** Disconnect, connect again, and pick the other organisation on Supabase's consent screen.
- **`list_projects` is missing:** The URL has `project_ref`; that is expected. Remove it to see every project in the organisation.
- **Writes fail with a read-only error:** The URL has `read_only=true`, or the grant only included read scopes. Re-add the connector without it if writes are wanted.
- **Auth settings need changing:** Remove the connector and add it again; auth settings cannot be edited in place.

# supabase-second-account

Use a second Supabase account or organisation next to the native Supabase connector.

- `supabase-accounts` skill: identifies both accounts with `list_organizations` / `list_projects`, routes by project ref, uses migrations for DDL, confirms writes with row counts, enforces RLS on new tables, runs advisors after changes, and copies schema (not data) between companies.
- `connect-supabase-second-account` skill: guided setup of the custom connector (`https://mcp.supabase.com/mcp`, Supabase OAuth with organisation choice, no keys).

Edit `skills/supabase-accounts/references/accounts.md` with your organisations and projects.

## Install

```
/plugin install supabase-second-account --marketplace menopausechampions/claude-plugins
```

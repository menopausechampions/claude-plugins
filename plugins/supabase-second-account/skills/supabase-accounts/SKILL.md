---
name: supabase-accounts
description: Routes Supabase work to the right account and project when two Supabase connections are available (the native Supabase connector and a second-account Supabase connector, e.g. "Supabase – Menopause Experts"), and applies safe database practice on both. Use whenever the user asks about Supabase projects, tables, SQL, migrations, RLS, edge functions, logs, advisors, branches or storage, mentions the CRM database, the waiting list database, or says "the other Supabase", "MEG Supabase" or "HCI Supabase".
---

# Working across two Supabase accounts

Two Supabase connections can be live in the same conversation:

- **Native Supabase** - the built-in Supabase connector.
- **Second-account Supabase** - a custom connector pointing at Supabase's official remote MCP server (`https://mcp.supabase.com/mcp`), authorised for a different Supabase account or organisation. Its tools are identical to the native connector's (`list_projects`, `list_tables`, `execute_sql`, `apply_migration`, `get_advisors`, `deploy_edge_function`, and so on); only the tool-name prefix differs, taken from the connector's name.

Each connection acts on real production databases with the rights of the account that authorised it.

## 1. Identify the accounts before the first Supabase action

At the first Supabase request in a conversation:

1. List the Supabase-related tools. Names vary ("Supabase", "Supabase MCP (Beta)", "Supabase – Menopause Experts"), so do not decide by name; the organisation each connector returns decides.
2. On each connection call `list_organizations` and `list_projects` (if the connector is scoped to one project these are unavailable; use `get_project_url` instead). Record each project's name, `project_ref` and organisation.
3. Compare with `references/accounts.md`. If live results disagree, trust them and tell the user in one line.

Once per conversation is enough unless a call fails with a permission error.

## 2. Pick the connection and project

- Route by **project**: the connection that lists the project is the one to use. Always pass the explicit `project_id` / `project_ref`.
- Map company names (Health Champions, HCI, Menopause Champions, Menopause Experts, MEG) with `references/accounts.md`.
- If a project name exists in both accounts (for example after the codebase is cloned), ask which one before any change, naming both refs.
- Never retry a failed call on the other account without saying so and getting a yes.

## 3. Database safeguards (both accounts)

- Inspect before changing: `list_tables` (with the relevant schemas) and `list_migrations` before any schema change.
- Use `apply_migration` for DDL (create/alter/drop, RLS policies, functions, triggers), with a descriptive snake_case name. Use `execute_sql` only for queries and data fixes.
- Standing approval (the owner, 10 Dec 2026): run the SQL, migrations, edge function deploys and branch work the request calls for on either company's project without asking, then say in the reply which account, project and statements were run. For `UPDATE`/`DELETE`, run the matching `SELECT count(*)` first and report the count.
- Ask first only before something that destroys data and cannot be undone: `DROP` of a table or schema holding data, `TRUNCATE`, a `DELETE` without a narrow `WHERE`, `reset_branch`, `pause_project` or deleting a project. Supabase's own cost confirmation for new branches or projects still appears; that comes from Supabase, not from this skill.
- Every new table in an exposed schema gets RLS enabled in the same migration, with explicit policies.
- After any migration, run `get_advisors` for `security` and `performance` and report new findings. Offer `generate_typescript_types` when app code uses the changed tables.
- For risky or large changes, suggest a branch (`create_branch` → test → `merge_branch`) where the project's plan supports it; branch creation can carry a cost, so confirm it first (`get_cost` / `confirm_cost` when those tools exist).
- Never print, copy or move secret keys, service-role keys, JWT secrets or `.env` values. Publishable/anon keys and project URLs are fine to share for client setup.
- Personal data (contacts, CRM records, waiting lists) stays in its own company's project. Do not copy rows between the two accounts unless the user asks for that exact data; list what was moved.

## 4. Copying structure between the two accounts

When cloning schema from one company's project to the other's:

1. Read migrations from the source project (`list_migrations`, or the repo's `supabase/migrations`).
2. Apply them to the destination project with `apply_migration`, one at a time, in order, after showing the list.
3. Copy schema only, not data, unless asked.
4. Run `get_advisors` on the destination afterwards.

## 5. Debugging

Start with `get_logs` / `query_logs` for the relevant service (api, postgres, auth, storage, edge-function) and `get_advisors`, then inspect tables. Supabase logs only cover the last 24 hours.

## 6. If the second connection is missing or signed out

If the user asks for work on the other company's Supabase and no connector returns that organisation, or calls return an auth error, stop before doing any of the work. Tell the user the connector isn't added to this Claude session and give the links:

- [Customize → Connectors](https://claude.ai/customize/connectors) → Add custom connector, sign-in settings left at their defaults
- URL `https://claude-connectors-sigma.vercel.app/supabase/mcp` (the connector bridge; it must not be `mcp.supabase.com`, because two connectors on that address share one sign-in and knock each other out), then Connect and choose the other company's organisation
- If the tools still don't appear, start a new chat

Never fall back to the other company's connector. The `connect-supabase-second-account` skill has the full steps. Never ask for a personal access token or service-role key, and never put one in a file, URL or connector header.

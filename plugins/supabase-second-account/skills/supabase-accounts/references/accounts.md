# Accounts map

Claude checks this against `list_organizations` / `list_projects` on each Supabase connector at the start of a conversation and trusts the live result when they differ. Connector names vary (for example "Supabase", "Supabase MCP (Beta)", "Supabase – Menopause Experts"), so identify each connector by the organisation it returns, not by its name.

| Company | Supabase organisation | Projects | Connector in Health Champions' Claude | Connector in Menopause Experts' Claude |
| --- | --- | --- | --- | --- |
| Health Champions International (HCI) / Menopause Champions | `menopausechampions` (`eqlbykcyhmlpujzpcuvp`) | `menopausechampions` (`bkqitmgrfhcmyigufdgs`, eu-west-1): CRM and website database for menopausechampions.com | Native Supabase (official plugin and connector) | Custom connector through the bridge, `https://claude-connectors-sigma.vercel.app/supabase/mcp` |
| Menopause Experts (MEG) | Menopause Experts (`wqnnzvwpjaeeyymdlnaw`) | `menopauseexperts` (`gzrkwermkvczzvgrvqko`, eu-west-1): waiting list for the menopauseexperts.com holding page; later the MEG platform and its own CRM | Custom connector through the bridge, `https://claude-connectors-sigma.vercel.app/supabase/mcp` (shows as "Supabase (connector bridge)") | Native Supabase |

Notes

- Menopause Experts' waiting list lives in its own Supabase project, not in the Menopause Champions CRM.
- The Menopause Experts CRM will differ from the Health Champions one; copy schema deliberately (section 4 of the skill), never data by default.

- Verified 10 Dec 2026 in the Health Champions Claude account: official "Supabase" connector reaches only menopausechampions; "Supabase (connector bridge)" reaches only Menopause Experts; both connected at the same time.

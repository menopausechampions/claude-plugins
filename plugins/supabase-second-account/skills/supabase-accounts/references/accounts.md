# Accounts map

Edit this table in each company's copy of the plugin repo. Claude checks it against `list_organizations` / `list_projects` at the start of a conversation and trusts the live result when they differ.

| Company | Supabase organisation | Projects (name → purpose) | Connector in Health Champions' Claude | Connector in Menopause Experts' Claude |
| --- | --- | --- | --- | --- |
| Health Champions International (HCI) / Menopause Champions | fill in | CRM and website database for menopausechampions.com | Native Supabase | Supabase – Health Champions (second account) |
| Menopause Experts (MEG) | fill in | Waiting list for the menopauseexperts.com holding page; later the MEG platform and its own CRM | Supabase – Menopause Experts (second account) | Native Supabase |

Notes

- Menopause Experts' waiting list lives in its own Supabase project, not in the Menopause Champions CRM.
- The Menopause Experts CRM will differ from the Health Champions one; copy schema deliberately (section 4 of the skill), never data by default.

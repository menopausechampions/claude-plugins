# Accounts map

Edit this table in each company's copy of the plugin repo. Claude checks it against `get_me` and the live organisation list at the start of a conversation and trusts the live result when they differ.

| Company | GitHub organisation | Main repos | Connector in Health Champions' Claude | Connector in Menopause Experts' Claude |
| --- | --- | --- | --- | --- |
| Health Champions International (HCI) / Menopause Champions | `menopausechampions` | `menopausechampions/menopausechampions` (website + CRM, deploys on Vercel) | Native GitHub | GitHub – Health Champions (second account) |
| Menopause Experts (MEG) | `menopauseexperts` | to be created (clone of the Health Champions codebase, own CRM) | GitHub – Menopause Experts (second account) | Native GitHub |

Notes

- The Menopause Experts codebase is planned as a copy of the Health Champions one with its own CRM. Changes flow between them by deliberate copy (section 4 of the skill), never by giving one account access to the other's repos.
- `menopauseexpertstraining.com` runs on Kajabi and has no repo here.

# Accounts map

Claude checks this against `get_me` on each GitHub connection at the start of a conversation and trusts the live result when they differ. Connector names vary (for example "GitHub", "GitHub MCP Server", "GitHub – Menopause Experts"), so identify each connection by the login it returns, not by its name.

| Company | GitHub user / organisation | Main repos | Connection in Health Champions' Claude | Connection in Menopause Experts' Claude |
| --- | --- | --- | --- | --- |
| Health Champions International (HCI) / Menopause Champions | user `maxmenopausechampions`, organisation `menopausechampions` | `menopausechampions/menopausechampions` (website + CRM, deploys on Vercel), `menopausechampions/claude-plugins` (these plugins) | Native GitHub integration | Custom connector `https://api.githubcopilot.com/mcp/`, suggested name "GitHub – Health Champions" |
| Menopause Experts (MEG) | user `maxmenopauseexperts` (organisation to be confirmed) | to be created (clone of the Health Champions codebase, own CRM) | Custom connector `https://api.githubcopilot.com/mcp/`, suggested name "GitHub – Menopause Experts" | Native GitHub integration |

Notes

- The Menopause Experts codebase is planned as a copy of the Health Champions one with its own CRM. Changes flow between them by deliberate copy (section 4 of the skill), never by giving one account access to the other's repos.
- `menopauseexpertstraining.com` runs on Kajabi and has no repo here.

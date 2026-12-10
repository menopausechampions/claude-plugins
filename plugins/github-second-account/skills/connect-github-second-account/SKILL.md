---
name: connect-github-second-account
description: Walks the user through linking a second GitHub account to Claude as a custom connector that signs in with OAuth, alongside the native GitHub connector. Use when the user asks to "connect the other GitHub", "set up GitHub for Menopause Experts", "add a second GitHub account", or when the github-accounts skill finds no second-account GitHub tools.
---

# Connect a second GitHub account

The account is linked by GitHub's own sign-in. Never ask for, accept or store a personal access token, and never write one into a file, URL, connector header or commit.

## Background for Claude

- The connection is a **custom connector** pointing at GitHub's official remote MCP server, `https://api.githubcopilot.com/mcp/`. That base URL needs no OAuth app: people sign in to GitHub through a client Anthropic has already registered with GitHub.
- A toolset or read-only URL (for example `https://api.githubcopilot.com/mcp/readonly` or `.../mcp/x/issues`) needs a GitHub App that the organisation registers itself, with callback `https://claude.ai/api/mcp/auth_callback`, entered as client ID **and** client secret under "Use your own OAuth client". Recommend the base URL unless the user wants a read-only connection.
- A connector added by a Team or Enterprise Owner in Organization settings appears for every member under Customize → Connectors, and each member signs in with their own GitHub account. That is how "other instances" get it.
- Connectors added on claude.ai are also available in the desktop and mobile apps, and in Claude Code when it is signed in with the same Claude account.

## Steps to give the user

Present these as short numbered steps, filled in with the company name:

1. **Choose the name.** Use "GitHub – <Company>" (for example "GitHub – Menopause Experts"). The name becomes the tool prefix, so keep it stable.
2. **Add the connector.**
   - Team or Enterprise Owner, for everyone: Organization settings → Connectors → Add → Custom → Web.
   - Otherwise, for yourself: Customize → Connectors → Add custom connector.
   - URL: `https://api.githubcopilot.com/mcp/` (keep the trailing slash). Leave the OAuth fields empty.
3. **Be signed in to the right GitHub user first.** In the same browser, open github.com and make sure the account that belongs to the second organisation is the active one (GitHub's account switcher, or sign out and back in). The OAuth window uses whichever GitHub session is active.
4. **Connect.** Customize → Connectors → the new connector → Connect → approve on GitHub. If the organisation restricts OAuth apps, an org owner must approve the request under the org's Settings → Third-party access.
5. **Check it.** In a new chat, ask: "Using GitHub – <Company>, who am I signed in as?" The answer should be the second account's login, and the native GitHub should still answer as the first.
6. **No approval prompts (optional).** Under Customize → Connectors → the connector, the user can set its tools to "Always allow". Only the user can change this setting; Claude does not change its own permissions.

## Troubleshooting

- **It signed in as the wrong GitHub user:** Disconnect the connector, switch GitHub user in the browser, connect again.
- **Organisation repos are missing:** The org has OAuth app restrictions; an org owner approves Claude under the org's Third-party access settings.
- **"Does not support dynamic client registration":** The URL is wrong (a toolset or read-only path) or it was added as a plugin server rather than a custom connector. Re-add with the base URL as a custom connector.
- **Auth settings need changing:** Remove the connector and add it again; Claude cannot edit auth settings on an existing connector.

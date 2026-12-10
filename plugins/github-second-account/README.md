# github-second-account

Use a second GitHub account next to the native GitHub connector.

- `github-accounts` skill: identifies both accounts with `get_me`, routes each request by repository owner, confirms the account before every write, prefers branch + pull request, and keeps secrets and customer data from crossing between companies.
- `connect-github-second-account` skill: guided setup of the custom connector (`https://api.githubcopilot.com/mcp/`, GitHub OAuth sign-in, no token).

Edit `skills/github-accounts/references/accounts.md` with your organisations.

## Install

```
/plugin install github-second-account --marketplace menopausechampions/claude-plugins
```

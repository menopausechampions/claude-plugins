---
name: github-accounts
description: Routes GitHub work to the right account when two GitHub connections are available (the native GitHub connector and a second-account GitHub connector, e.g. "GitHub – Menopause Experts"). Use whenever the user asks about repos, issues, pull requests, branches, commits, Actions, releases or code search in GitHub, mentions menopausechampions or menopauseexperts on GitHub, or says "the other GitHub account", "second GitHub", "MEG GitHub" or "HCI GitHub".
---

# Working across two GitHub accounts

Two GitHub connections can be live in the same conversation:

- **Native GitHub** - the built-in GitHub connector (or the repo attachment Claude already has).
- **Second-account GitHub** - a custom connector pointing at GitHub's official MCP server (`https://api.githubcopilot.com/mcp/`), signed in as a different GitHub user or organisation. Its tools are identical to the official GitHub MCP server's; only the tool-name prefix differs, taken from the connector's name (for example "GitHub – Menopause Experts").

Both connections act with the full rights of the account that signed in. Treat every write as real and irreversible unless shown otherwise.

## 1. Identify the accounts before the first GitHub action

At the first GitHub request in a conversation:

1. List the GitHub-related tools available. Names vary ("GitHub MCP Server", "GitHub – Menopause Experts"), so do not decide by name.
2. Call `get_me` on each GitHub MCP connection; the login decides which company it is. Record the login and, where relevant, call `get_teams` or search repos to see which organisations it reaches.
3. Compare with `references/accounts.md` (which company owns which org and which connector name). If the live result disagrees with the file, trust the live result and tell the user in one line.

Do not repeat this on every call; once per conversation is enough unless a call fails with a permission error.

## 2. Pick the connection for each request

- Route by the **repository owner**: `owner/repo` → the connection whose account can reach that owner.
- If the user names a company (Health Champions, HCI, Menopause Champions, Menopause Experts, MEG), map it with `references/accounts.md`.
- If both connections can reach the repo, use the one the user named; if they named none, use the account that belongs to the repo's owner org.
- If it is still ambiguous, ask one short question naming both accounts. Do not guess for writes.
- Never "fall back" silently from one account to the other after a 404 or 403. Report which account was refused and ask whether to try the other.

## 3. Writes

Before any write (create or update a file, push, create a branch, open, merge or close a PR, create or close an issue, comment, run or re-run a workflow, create a release, change labels or assignees):

- State in one line which account and which `owner/repo` will be changed.
- Follow the user's request; anything beyond it (an extra file, another repo, a merge they did not ask for) needs a yes first.
- Prefer a branch plus pull request over writing straight to the default branch, unless the user asked for a direct commit.
- Merging to a branch that deploys (for example `main` on a Vercel-connected repo) is a deployment: confirm it.

## 4. Moving work between the two accounts

The two accounts belong to different companies. When the user asks to copy code, issues or files from one to the other:

- Read from the source account and write with the destination account. Never ask the destination account to read the source repo.
- Do not copy secrets, `.env` files, keys, customer data or CRM exports across, even when asked to "copy everything". List what was left out.
- Keep a note in the PR or commit message of what was copied and from where.

## 5. Tool reference

`references/tools.md` lists the GitHub MCP toolsets and the most useful tools, so the same jobs can be done on either account. Read it when the task needs a tool not used yet in the conversation.

## 6. If the second connection is missing or signed out

If the user asks for work on the other company's GitHub and no connection's `get_me` returns that login, or calls return an auth error, stop before doing any of the work. Tell the user the connector isn't added to this Claude session and give the links:

- [Customize → Connectors](https://claude.ai/customize/connectors) → Add custom connector, sign-in settings left at their defaults
- URL `https://api.githubcopilot.com/mcp/`; before Connect, sign in to github.com as the other company's user in the same browser
- If the tools still don't appear, start a new chat

Never fall back to the other company's account. The `connect-github-second-account` skill has the full steps. Do not ask the user for a personal access token, and do not put tokens in files, URLs or commits.

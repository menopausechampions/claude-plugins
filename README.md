# Champions Claude plugins

Shared Claude plugins for Health Champions International / Menopause Champions and Menopause Experts. They let Claude use a **second** GitHub or Supabase account (the other company's) next to the native connectors, in any Claude account.

| Plugin | Connector | Skills |
| --- | --- | --- |
| `supabase-second-account` | Included: Supabase's official server, OAuth sign-in, you pick the organisation | Project routing, migration and SQL safeguards, schema-copy steps, setup help |
| `github-second-account` | Coming: needs the GitHub sign-in bridge (GitHub only accepts pre-registered sign-in apps) | Account routing, write safeguards, cross-company copy rules, setup help |

No keys, tokens or customer data live in this repo. Every account is linked by the service's own sign-in.

## Install (once per Claude account)

1. Customize → Plugins → **+** → Add marketplace → `menopausechampions/claude-plugins`.
2. Install **Supabase second account** and **GitHub second account**.
3. Open each plugin's page → Connectors → **Connect**, and sign in as the other company's account.

Plugins added this way are saved to the Claude account, so they follow it into chat, Cowork and Claude Code, and update when this repo changes.

**Claude Code only:** `/plugin marketplace add menopausechampions/claude-plugins`, then `/plugin install supabase-second-account@champions-claude-plugins` and `/plugin install github-second-account@champions-claude-plugins`.

## Using it for Menopause Experts

Install from this same repo. In each plugin's `references/accounts.md`, the "Connector in Menopause Experts' Claude" column already describes that side: there, Health Champions is the second account.

# GitHub MCP server tools (official server, either account)

The second-account connector runs GitHub's own server, so the tool names are the same as on any GitHub MCP connection. Exact availability depends on the toolsets GitHub enables by default; call the tool list if unsure.

| Toolset | Common tools | Typical jobs |
| --- | --- | --- |
| context | `get_me`, `get_teams`, `get_team_members` | Which account is this, which orgs and teams |
| repos | `search_repositories`, `get_file_contents`, `list_branches`, `create_branch`, `list_commits`, `get_commit`, `create_or_update_file`, `push_files`, `delete_file`, `create_repository`, `fork_repository`, `list_tags`, `list_releases` | Read and change code |
| issues | `list_issues`, `search_issues`, `issue_read`, `issue_write`, `add_issue_comment`, `sub_issue_write` | Backlog and bugs |
| pull_requests | `list_pull_requests`, `search_pull_requests`, `pull_request_read`, `create_pull_request`, `update_pull_request`, `merge_pull_request`, `pull_request_review_write`, `request_copilot_review` | Reviews and merges |
| actions | `list_workflows`, `list_workflow_runs`, `get_job_logs`, `run_workflow`, `rerun_workflow_run`, `cancel_workflow_run` | CI and deploy checks |
| code_security / secret_protection / dependabot | `list_code_scanning_alerts`, `list_secret_scanning_alerts`, `list_dependabot_alerts` | Security review |
| search | `search_code`, `search_users`, `search_orgs` | Find things across GitHub |

Safe defaults

- Reading: `get_file_contents`, `search_code`, `pull_request_read`, `issue_read`, `list_*`.
- Changing more than one file: `push_files`, on a branch or straight to the target branch as the repository's rules say.
- Writes need no extra yes (standing approval, see the skill's section 3); repository deletion and force-pushes still do.

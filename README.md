# @bisibility/mcp

> Part of [bisibility](https://github.com/CorgiCorner/bisibility) - an open-source SEO
> platform for keyword research, backlink analysis, and Google rank tracking. This
> repository contains the MCP server that exposes bisibility tools to AI agents.
>
> [Docs](https://bisibility.com/docs) ·
> [API reference](https://bisibility.com/docs/api/overview) ·
> [Roadmap](https://bisibility.com/roadmap)
>
> **Status:** Developer preview.

## Distribution

[![npm version](https://img.shields.io/npm/v/%40bisibility%2Fmcp?label=npm)](https://www.npmjs.com/package/@bisibility/mcp)
[![Official MCP Registry](https://img.shields.io/badge/Official_MCP_Registry-active-2ea44f)](https://registry.modelcontextprotocol.io/v0.1/servers?search=com.bisibility%2Fmcp)
[![Glama](https://img.shields.io/badge/Glama-listed-2ea44f)](https://glama.ai/mcp/servers/CorgiCorner/bisibility-mcp)
[![smithery badge](https://smithery.ai/badge/bisibility/mcp)](https://smithery.ai/servers/bisibility/mcp)

[Distribution status and release channels](https://github.com/CorgiCorner/bisibility-mcp/blob/main/docs/DISTRIBUTION.md)

Model Context Protocol server for the bisibility REST API. It exposes stdio tools
backed by the published `@bisibility/sdk` package.

## Requirements

- Node.js 18 or newer
- A bisibility API key
- A bisibility API v1 base URL

## Install

Run the published stdio server without a global install:

```sh
npx -y @bisibility/mcp
```

For local development, install and build from this package directory:

From this package directory:

```sh
npm install
npm run build
```

The SDK is consumed from the npm registry:

```json
"@bisibility/sdk": "^0.24.0"
```

### MCPB bundle

Directories and clients that support MCPB can distribute bisibility as a one-click local bundle.
The bundle includes the stdio server and all production dependencies, but never a bisibility
credential. The client collects configuration during installation.

Build the upload artifact with:

```sh
npm ci
npm run build
npm run build:mcpb
```

The versioned file is written to `artifacts/`.

## Environment

```sh
export BISIBILITY_API_KEY="bsb_pat_live_..."
export BISIBILITY_BASE_URL="https://eu.bisibility.com/api/v1"
export BISIBILITY_PROJECT_ID="prj_..."
export BISIBILITY_MCP_READ_ONLY="1"
export BISIBILITY_MCP_TOOLSETS="projects,keywords,checks,rank-history"
```

`BISIBILITY_BASE_URL` is optional and defaults to `https://eu.bisibility.com/api/v1`. For self-hosted
installs, set it to your API v1 root, for example `https://rank.example.com/api/v1`.
`BISIBILITY_API_KEY` accepts a project key (`bsb_key_live_...`) or personal access
token (`bsb_pat_live_...`). Set optional `BISIBILITY_PROJECT_ID` as the default
`X-Bisibility-Project` selector for project-implicit PAT tools; a tool's
optional `project_id` argument overrides it for that call. Every resource ID
accepted by the MCP server, including `BISIBILITY_PROJECT_ID`, must use the
current typed public ID format: a canonical lowercase prefix plus `_` and a
24-character lowercase suffix, for example `prj_a1b2c3d4e5f6g7h8j9k0m2n3`.
Malformed IDs, mixed-case IDs, and wrong resource prefixes are rejected.
Location selection uses the returned `location_key`, never a location ID. A key can end in
`@language` to select a non-default language for the location, for example
`ES/Andalusia/Malaga@en`; an unqualified key uses the country's default language.

The server consumes the public ID contract from the published
`@bisibility/sdk` package. Do not replace it with a local SDK link.

`BISIBILITY_MCP_READ_ONLY` accepts `1`, `true`, `yes`, or `on`, ignoring case. When enabled,
write tools are not registered and do not appear in `tools/list`.

`BISIBILITY_MCP_TOOLSETS` is an optional comma-separated allowlist. Valid toolsets are `account`, `agent-reports`,
`alerts`, `analytics`, `backlinks`, `brand-visibility`, `checks`, `competitors`, `domain-overview`, `keywords`,
`notifications`, `page-indexing`, `project-context`, `projects`, `prompt-explorer`, `prompt-research`, `prompt-tracker`, `providers`, `rank-history`, `saved-keywords`, `saved-views`, `schedules`, `signals`, `site-audits`, `sitemaps`,
`system`, `team`, `tokens`, and `webhooks`. An unknown value prevents the server from starting.
When the variable is unset, all toolsets are registered. The toolset filter and read-only mode
compose. The allowlist is a scope control, not a way to improve tool selection.

## Run

```sh
npm run build
BISIBILITY_API_KEY="bsb_key_live_..." node dist/stdio.js
```

When installed as a package, the bin is:

```sh
bisibility-mcp
```

## Connect

After building the repository, connect Codex to the local stdio server:

```sh
codex mcp add bisibility \
  --env BISIBILITY_API_KEY="bsb_key_live_..." \
  --env BISIBILITY_BASE_URL="https://bisibility.com/api/v1" \
  -- node /absolute/path/to/bisibility-mcp/dist/stdio.js
```

The `codex mcp add` syntax above was verified against the Codex CLI. Replace the
absolute path and credential before running it.

Other MCP clients commonly use a JSON configuration like this:

```json
{
  "mcpServers": {
    "bisibility": {
      "command": "npx",
      "args": ["-y", "@bisibility/mcp"],
      "env": {
        "BISIBILITY_API_KEY": "bsb_key_live_...",
        "BISIBILITY_BASE_URL": "https://eu.bisibility.com/api/v1"
      }
    }
  }
}
```

If `bisibility-mcp` is installed on the client's `PATH`, use the package bin:

```json
{
  "mcpServers": {
    "bisibility": {
      "command": "bisibility-mcp",
      "env": {
        "BISIBILITY_API_KEY": "bsb_key_live_...",
        "BISIBILITY_BASE_URL": "https://eu.bisibility.com/api/v1"
      }
    }
  }
}
```

## Tools

Tools use unprefixed `snake_case` names and can be filtered with
`BISIBILITY_MCP_TOOLSETS`. Tools shared with the built-in `/api/mcp` endpoint use the same names. The two transports
have different tool inventories; check `tools/list` before switching.

Domain Overview tools always require a nonnegative whole-cent `max_cost_cents`
cap. Use `estimate_only: true` together with `max_cost_cents: 0` for the safe
estimate-first step; provider estimates and returned charges may still contain
fractional cents.

For rank results, read execution status and `observation_completeness` together with
`position`. A null position with unknown or legacy coverage does not establish absence
within Top N. Only complete coverage supports that conclusion; a positive position remains
valid with truncated coverage. `latest_successful_check` means the most recent completed
observation, which can itself have unknown coverage.

Backlinks history is optional. `history_unavailable` marks a history failure with confirmed
cost while summary and links remain available. If accounting is unknown, the request stays
failed (`isError`) and may carry the completed summary as current-response evidence:
`cost_cents` is null and rows are not requested. That evidence is not a cached snapshot or a
settled total, cannot be extended with `load_more_backlink_rows`, and does not survive reload.

| Area | Examples |
| --- | --- |
| Discovery | Health, capabilities, provider rates, and cost estimates |
| Rank tracking | Projects, keywords, checks, rank history, and sitemaps |
| Schedules | List, inspect, preview, create, update, and assign schedules |
| Analytics | Traffic snapshots, query statistics, signals, backlinks, and Domain Overview |
| Agent analysis | Project context, saved reports, Brand Visibility, synthetic prompt comparisons, and bounded site audits |
| Collaboration | Alerts, team members, invitations, and notifications |
| Administration | Providers, API keys, personal tokens, webhooks, and migration tokens |

<details>
<summary>View tool names in this source checkout</summary>

This list describes the source checkout and its unreleased changes. See the
[distribution status](docs/DISTRIBUTION.md) for currently published package and directory versions.
The hosted endpoint has its own inventory.

- `get_session_profile`
- `get_health`
- `get_capabilities`
- `get_cloud_import_compatibility`
- `get_provider_rates`
- `get_cost_estimate`
- `get_me`
- `update_me`
- `list_projects`
- `create_project`
- `get_project`
- `search_locations`
- `update_project`
- `delete_project`
- `get_project_defaults`
- `preview_project_defaults`
- `update_project_defaults`
- `list_schedules`
- `get_schedule`
- `preview_schedule_change`
- `create_schedule`
- `update_schedule`
- `set_keyword_schedule`
- `list_keywords`
- `list_ranked_keyword_suggestions`
- `research_keywords`
- `estimate_keyword_research_cost`
- `analyze_backlinks`
- `estimate_backlinks_cost`
- `load_more_backlink_rows`
- `analyze_domain_overview`
- `estimate_domain_overview_cost`
- `load_domain_overview_history`
- `load_domain_overview_keywords`
- `load_domain_overview_pages`
- `get_keyword_metrics`
- `add_keywords`
- `get_keyword`
- `update_keyword`
- `set_keyword_target_url`
- `delete_keyword`
- `bulk_update_keywords`
- `run_rank_check`
- `get_rank_history`
- `export_rank_history`
| `list_rank_check_runs` | Read retained run outcomes and continuation cursors, including blocked and cancelled executions without checks. |
| `get_rank_check_run` | Read one retained execution without launching or retrying a check. |
- `list_local_monitor_runs`
- `get_local_monitor_run_results`
- `list_local_monitor_point_listings`
- `list_local_monitor_point_history`
- `export_local_monitor_run`
- `get_page_indexing_report`
- `list_page_indexing_urls`
- `get_page_indexing_settings`
- `update_page_indexing_settings`
- `list_search_index_sitemaps`
- `get_search_index_sitemap`
- `inspect_search_index_urls`
- `list_sitemap_monitors`
- `enable_sitemap_monitor`
- `disable_sitemap_monitor`
- `get_rank_check_result`
- `create_signal`
- `list_signals`
- `list_traffic_snapshots`
- `list_search_performance_query_stats`
- `get_search_performance_totals`
- `sync_project_traffic`
- `list_api_keys`
- `create_api_key`
- `revoke_api_key`
- `list_project_api_keys`
- `create_project_api_key`
- `list_personal_tokens`
- `create_personal_token`
- `revoke_personal_token`
- `list_webhooks`
- `create_webhook`
- `update_webhook`
- `delete_webhook`
- `list_alert_rules`
- `create_alert_rule`
- `update_alert_rule`
- `delete_alert_rule`
- `list_triggered_alerts`
- `mute_triggered_alert`
- `mark_project_alerts_read`
- `list_team_members`
- `list_team_invites`
- `create_team_invite`
- `revoke_team_invite`
- `resend_team_invite`
- `update_team_member_role`
- `remove_team_member`
- `list_providers`
- `connect_provider` (`primary: true` is a legacy alias for priority `0`)
- `test_provider_connection`
- `update_provider_settings`
- `set_provider_enabled`
- `set_provider_priority`
- `set_primary_provider` (legacy: true promotes priority `0`; false is a no-op)
- `disconnect_provider`
- `list_saved_keywords`
- `create_saved_keywords`
- `delete_saved_keyword`
- `list_saved_views`
- `create_saved_view`
- `delete_saved_view`
- `list_competitors`
- `add_competitor`
- `remove_competitor`
- `get_notification_preferences`
- `update_notification_preferences`
- `list_migration_tokens`
- `mint_migration_token`
- `revoke_migration_token`
- `get_project_context`
- `update_project_context`
- `list_agent_reports`
- `create_agent_report`
- `get_agent_report`
- `analyze_brand_visibility`
- `get_ai_research_catalog`
- `compare_ai_prompts`
- `run_site_audit`
- `list_site_audits`
- `get_site_audit`

- `list_prompt_tracker_topics`
- `create_prompt_tracker_topic`
- `update_prompt_tracker_topic`
- `archive_prompt_tracker_topic`
- `list_prompt_tracker_prompts`
- `create_prompt_tracker_prompt`
- `update_prompt_tracker_prompt`
- `archive_prompt_tracker_prompt`
- `list_prompt_tracker_schedules`
- `create_prompt_tracker_schedule`
- `update_prompt_tracker_schedule`
- `archive_prompt_tracker_schedule`
- `preview_prompt_tracker_run`
- `create_prompt_tracker_run`
- `list_prompt_tracker_runs`
- `get_prompt_tracker_run`
- `list_prompt_tracker_samples`
- `cancel_prompt_tracker_run`
- `retry_prompt_tracker_run`
- `get_prompt_tracker_history`
- `get_prompt_tracker_trends`
- `export_prompt_tracker_evidence`
- `suggest_prompt_research_prompts`
- `accept_prompt_research_suggestions`
- `prompt_research_suggestions_preview`
- `prompt_research_suggestions_generate`

</details>

All protected tools use the configured `BISIBILITY_API_KEY`. Tools that accept an
`idempotency_key` forward it as the API `Idempotency-Key` request option. The key is required
for `create_prompt_tracker_run`, `retry_prompt_tracker_run`, and `prompt_research_suggestions_generate`;
generation requires a UUID. Other tools expose optional keys where supported by their schemas.

The list above is asserted by a test (`test/tools.test.ts`), so it stays in sync with the
registered tool surface.

### Schedules

| Tool | Use |
| --- | --- |
| `list_schedules` | Browse project schedules with kind, state and cursor filters. Omit `state` to list active and paused schedules. |
| `get_schedule` | Read cadence, state and estimated monthly spend by public schedule ID. |
| `preview_schedule_change` | Estimate spend and capacity for a proposed schedule write or scheduled keyword batch. |
| `create_schedule` | Create a rank or AI schedule. |
| `update_schedule` | Change cadence, settings or state. Data syncs support pause and resume. Local monitors support pause and archive using the current version. |
| `set_keyword_schedule` | Assign keywords to a rank schedule or pass `null` for Manual. Inspect each returned keyword status. |
| `add_keywords` | Pass `schedule_id` to enroll new or restored keywords in an existing rank schedule. |

Use `preview_schedule_change` with the target tool name and its proposed arguments, omitting
`project_id`, `review` and `idempotency_key` from the nested arguments. If `requires_review` is true,
obtain approval before submitting the same change with `review` containing the returned
`preview_token`, `expected_revision` and `window_start`. Keep the write body and idempotency key
identical when retrying a lost response. A `schedule_review_stale` error requires a fresh preview.

The Prompt Tracker schedule tools and sitemap enable/disable tools are deprecated. Use
`list_schedules`, `create_schedule` or `update_schedule` for new workflows. Use the app to restore
archived schedules and the local monitor API when you need an explicit monitor version guard.

## Security

The credential's scope is the primary authorization control, and the server accepts two kinds.
A project key (`bsb_key_live_...`) belongs to exactly one project, which bounds the damage from a
leak and makes it a good fit for a single-project or machine setup. A personal access token
(`bsb_pat_live_...`) covers the projects you are a member of, so one token serves them all; its
effective access in each project is the lower of the token's scope and your role there, meaning
a token never grants more than the person behind it. Use `BISIBILITY_PROJECT_ID` to set the
default project for a token that spans several, as described under Environment above.

Whichever kind you use, create it with a `read` scope for assistant use whenever possible, and
do not grant `admin` unless the assistant needs an administrative API operation. Server-side
filtering narrows the tools presented to the model, but it does not expand or replace the
permissions of the configured credential.

An agent that receives a write-scoped or admin credential can create and change project data.
Provider-backed Domain Overview tools can also spend the project's own provider budget on a cache
miss. Every Domain Overview call requires an explicit nonnegative integer `max_cost_cents`. For the
safe estimate-first step, call `analyze_domain_overview` with `estimate_only: true` and
`max_cost_cents: 0`; use the same zero cap for a cache-only attempt. A positive value caps the
permitted provider charge.

Brand Visibility reads a limited provider-observed dataset. Prompt Explorer runs synthetic prompts;
it does not measure all user conversations or observed Brand Visibility. Observed visibility requires an explicit
whole-cent `max_cost_cents` cap. Prompt comparison uses that cap in default hard-cap mode;
explicit provider actual-cost mode uses acknowledged non-guaranteed estimates and an advisory limit. Start with `estimate_only: true`
and a zero cap. Site audits crawl only the project domain within a bounded page count and deadline;
they do not run Lighthouse or paid provider work. Saved reports and project context retain the
project's existing authorization rules.

The destructive surface includes `delete_project`, `delete_keyword`,
`bulk_update_keywords` when its operation is `delete`, `delete_webhook`,
`delete_alert_rule`, `delete_saved_keyword`, `delete_saved_view`,
`remove_team_member`, `remove_competitor`,
`disconnect_provider`, `revoke_api_key`,
`revoke_personal_token`, `revoke_team_invite`, and
`revoke_migration_token`. Revoking the credential used by the server can immediately
lock the server out.

Use read-only mode and a narrow toolset allowlist as defense in depth:

```sh
export BISIBILITY_MCP_READ_ONLY="1"
export BISIBILITY_MCP_TOOLSETS="projects,keywords,checks,rank-history,alerts"
```

Content returned by the API is untrusted input that reaches the model. Project names, keyword
phrases, alert text, and similar tracked data can contain hostile instructions intended to steer
an agent that also has write tools. Keep credentials and registered toolsets as narrow as the
workflow permits, and enable client-side confirmation for tool calls when the MCP client supports
it.

## HTTP Transport

This package ships stdio transport only. The code is split so an HTTP transport can reuse the same
server factory:

```ts
import { createBisibilityClientFromEnv, createBisibilityMcpServer } from "@bisibility/mcp";

const client = createBisibilityClientFromEnv();
const server = createBisibilityMcpServer({ client });
```

An HTTP entry point can wrap that server with the official SDK HTTP transport, such as
`StreamableHTTPServerTransport`, in a Node, Worker, or hosted adapter.

## Development

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

## License

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

### Prompt Tracker

The `prompt-tracker` toolset exposes 22 project-scoped tools for topics, immutable prompt revisions,
disabled schedules, spend-free preview, consented runs, samples, history, trends and exports.
Read-only sessions retain preview and evidence reads.
Launch and retry require reviewed credential/budget/consent revisions, explicit paid consent,
and a stable `idempotency_key`, forwarded through the SDK as `Idempotency-Key`. No operation
starts an automatic paid baseline.

`get_ai_research_catalog` reads free model and locale capabilities. `compare_ai_prompts` accepts
catalog model IDs, optional web search and locale hints, and an explicit actual-cost policy.
Actual-cost consent acknowledges that its estimate is not a guaranteed maximum.

### Prompt Research

The `prompt-research` toolset exposes prompt suggestions. `suggest_prompt_research_prompts` reads
the reviewed project context and returns heuristic templates with no measured popularity.
`accept_prompt_research_suggestions` saves explicitly accepted drafts and starts no provider work.

Model prompt generation uses `prompt_research_suggestions_preview` followed by
`prompt_research_suggestions_generate`. Preview reviews all five context fields, selected competitors,
model and market without paid provider work. Generation requires the complete unexpired frozen
preview, explicit paid consent and a stable UUID `idempotency_key`. Forecasts have no guaranteed
maximum; generated drafts carry no measured popularity. Accepted edits retain the trusted
`generation_reference`; provider datasets use a verified `provider_dataset_reference`.

## Response evidence compatibility

Rank checks expose optional `observation_completeness`, and keywords expose optional
`latest_check` and `latest_successful_check`. Older responses can omit these fields.
Only complete coverage supports absence within the requested depth; a positive position
remains valid with unknown or truncated coverage. A newer failure retains the prior success.

Site backlinks normally have 12 history months. A successful partial snapshot has
`history: []` and `history_unavailable: true`; preserve its summary, rows and confirmed cost.
Page scope does not request history. Missing availability metadata uses the legacy default.
A failed summary remains an HTTP error with current-response evidence in problem `details`:
`cost_cents: null` is an unknown total, while `known_summary_cost_cents` is confirmed.

## Versioned retained history export (Unreleased)

Opt in with version 2 to retain report quality, metric versions, frozen selection
and signed continuation cursors. Keep stream, basis, from/to and keyword selection
unchanged on every page. The default remains legacy v1 rows. Observations include
bounded normalized items; opaque CID strings retain all original digits. The
recorded-at attempts stream also contains actual run/item variants without checks,
including cancelled, deferred and blocked outcomes. Full-project exports retain
explicit project-only runs; selected exports report unresolved membership exclusions.
CSV contains a complete bounded report manifest and accepts no cursor. Oversized
sources fail with 413, and changed signed snapshots fail with 409.

See the [rank-history contract](https://bisibility.com/docs/api/rank-history).

The served MCP tool returns JSON. Complete CSV downloads use the REST API or SDK.

### Retained Local reads

The five read-only `list_local_monitor_runs`, `get_local_monitor_run_results`,
`list_local_monitor_point_listings`, `list_local_monitor_point_history` and
`export_local_monitor_run` tools call the SDK's actual Local API methods. They preserve
original `lmn`/`lmr`/`lmt` scope, null/unknown quality, exact string CID and retained
source metadata. History `as_of`/`from`/`to` use canonical UTC milliseconds and
`occurrence_created_at`; preserve the full selection with a signed cursor (1..8000
characters). The export tool returns existing Local point-report-v1 JSON only. Reads
never start provider work or schedules. These source changes are unreleased; packaged support follows the SDK release.

### Reviewed defaults

Use `preview_project_defaults` to read the current draft and impact; it performs no settings writes or provider work, but the server still requires settings permission. After the caller explicitly approves that draft, call `update_project_defaults` with the same settings and `review` containing the returned `expected_source_hash`, string `expected_revision`, `preview_token`, a stable `idempotency_key`, and `confirmed: true`. Missing confirmation returns 428; stale or expired reviews return 409. For a lost response, reuse the exact body and command key. The tools never confirm automatically.

The SDK requires the server capability `features.reviewed_project_defaults: "v1"` before sending either preview or reviewed-update PATCH. It refuses older servers rather than risking a write disguised as preview. This marker does not grant settings permission.

## Search performance totals

MCP v0.20.0 adds the read-only `get_search_performance_totals` tool in the `analytics` toolset. It reads
complete web search totals across all queries, pages, countries and devices for
inclusive Pacific `start_date` and `end_date` values (at most 366 days). It requires
`project_id` and an existing Search Console connection. Set the string
`compare_previous` to `"true"` to include the preceding equal-length period.

The response preserves clicks, impressions, CTR, impression-weighted position,
actual data dates, source and freshness for each period. Complete finalized
aggregate coverage serves stored data; otherwise one bounded live date series
supplies both periods. Null `finalized_through` means unknown finality. Empty
covered periods return zero metrics and null data dates. Reads never shift the
requested dates or start an import. Hosted API support is required.

## Page indexing

See the [Page indexing tool reference](docs/PAGE_INDEXING.md).

The `page-indexing` toolset reads Search Console sitemaps and explicitly inspects URLs.
Results are Google's indexed state, not a live test, and may be partial or delayed.
`list_search_index_sitemaps` reads the connected property's sitemaps;
`get_search_index_sitemap` accepts the full sitemap URL in `path`.
`inspect_search_index_urls` requires write scope and accepts 1-10 URLs, plus an optional
`idempotency_key` (1-200 characters) for safe retries. Inspect each per-URL result for errors, even on success.
Manual and background inspections share the project's daily allowance; inspect per-URL errors
for rate-limit reset evidence. Read-only mode hides URL inspection.

`get_page_indexing_report`, `list_page_indexing_urls` and `get_page_indexing_settings`
read stored results and settings without calling Google. The URL list supports cursor paging,
group, reason, sitemap, source and substring filters, plus `changed_since` (an RFC 3339 date-time)
and optional history via `history="true"`. `changed_since` includes URLs with a stored tracked
change at or after the timestamp, before pagination.
Check completeness and freshness before interpreting totals. `update_page_indexing_settings`
changes the background budget mode or fixed daily limit and accepts an optional `idempotency_key` (1-200 characters).
Manual and background inspections share an estimated property counter with a Pacific midnight reset.
Available modes are returned in settings; all modes, including `available_quota`, are available on Cloud and self-host.

# Page indexing tools

Select `BISIBILITY_MCP_TOOLSETS=page-indexing` to expose these tools alongside the session profile.
Every tool requires `project_id` for a project with a connected Search Console property.

| Tool | Inputs beyond project_id | Access |
| --- | --- | --- |
| `list_search_index_sitemaps` | None | Read |
| `get_search_index_sitemap` | `path`: full sitemap URL (1-2048 characters) | Read |
| `inspect_search_index_urls` | `urls`: 1-10 strings (1-2048 characters each); optional `idempotency_key` (1-200 characters) | Write |

Results are Google's indexed state, not a live test, and may be partial or delayed.
The server preserves the complete response, including per-URL errors and allowance evidence,
in both text and structured content. Sitemap reads call Google for the connected property.

Inspection validates and normalizes URLs before Google calls. Duplicates after normalization
count once. Calls share the project daily allowance with background inspection. Every URL sent
counts, including failed calls; admitted URLs that are never sent are released. Check each
per-URL error even when the overall request succeeds. A provider rate limit stops further
calls in the batch and reports `reset_at` and `scope` when available. Reuse `idempotency_key`
to replay the response without another inspection. Read-only sessions hide inspection.

## Stored reports, URLs and settings

These operations never call Google. They return stored indexed state, which may be partial.

| Tool | Inputs beyond project_id | Access |
| --- | --- | --- |
| `get_page_indexing_report` | None | Read |
| `list_page_indexing_urls` | Optional `group`, `coverage_state`, `sitemap`, `source`, `search`, `changed_since`, `cursor`, `limit`, `history` | Read |
| `get_page_indexing_settings` | None | Read |
| `update_page_indexing_settings` | Optional `budget_mode`, `inspection_daily_limit`, `idempotency_key` (1-200 characters) | Write |

Reports preserve overall and per-group completeness, freshness and reasons, plus estimated
shared property usage and the next Pacific reset. The inspection tool now stores full latest
fields and changes; manual and background calls share a persistent property counter. Estimates
cannot account for quota consumed by other tools.

URL groups are `indexed`, `not_indexed`, `inspection_failed` and `not_checked`. Synthetic groups
have a null `coverage_state`, so filter them by group alone. Use an exact `coverage_state`
(up to 500 characters); `Unspecified` matches missing state in indexed or not-indexed groups.
`sitemap` and `cursor` accept up to 2048 characters; `search` is a case-insensitive URL substring
(up to 500 characters). Sources are `keyword_target`, `sitemap` and `manual`; manual-only URLs
appear only with `source=manual`. Follow `meta.next_cursor` until null. `limit` is 1-100,
default 50. `history` is the string `"true"` or `"false"`, default `"false"`; history includes up
to 100 recent changes per URL and its own completeness flag. `changed_since` accepts an RFC 3339
date-time and includes URLs with a stored tracked change at or after that timestamp, before pagination.

Settings return `available_modes`. `off` disables background inspection, `fixed` uses
`inspection_daily_limit` (an integer from 0 to 2000), and `available_quota` runs until a daily 429
within its time budget. All modes are available on Cloud and self-host. The daily reset is Pacific midnight.
Reuse an update's `idempotency_key` on retries. Read-only mode hides settings updates.

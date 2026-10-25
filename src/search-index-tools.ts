import { searchIndexSchemas as schemas } from "./search-index-schemas.js";
import { type BisibilityToolClient, registerTool } from "./tools.js";

export function registerSearchIndexTools(
  registration: Parameters<typeof registerTool>[0],
  client: BisibilityToolClient,
) {
  registerTool(
    registration,
    "list_search_index_sitemaps",
    {
      access: "read",
      group: "page-indexing",
      publishClosedSchema: true,
      title: "List Page indexing sitemaps",
      description:
        "List Page indexing sitemaps from the project's connected property. Results are Google's indexed state as already known to Google, not a live test, and may be partial or delayed.",
      inputSchema: schemas.list_search_index_sitemaps,
    },
    ({ project_id }) => client.listSearchIndexSitemaps(project_id),
  );
  registerTool(
    registration,
    "get_search_index_sitemap",
    {
      access: "read",
      group: "page-indexing",
      publishClosedSchema: true,
      title: "Get a Page indexing sitemap",
      description:
        "Get one Page indexing sitemap from the project's connected property. The sitemap URL must belong to that property. Results are Google's indexed state as already known to Google, not a live test, and may be partial or delayed.",
      inputSchema: schemas.get_search_index_sitemap,
    },
    ({ project_id, path }) => client.getSearchIndexSitemap(project_id, path),
  );
  registerTool(
    registration,
    "inspect_search_index_urls",
    {
      access: "write",
      group: "page-indexing",
      publishClosedSchema: true,
      title: "Inspect Page indexing URLs",
      description:
        "Explicitly inspect 1-10 URLs in the project's connected property and store the full latest fields and changes. URLs are normalized and validated before any Google call; duplicates after normalization count once. Write scope is required. Every URL sent to Google counts, even when the call fails; URLs admitted but not sent because the batch stopped are released. Manual and background inspections share one project daily inspection allowance that resets at Pacific midnight; both also share a persistent property counter. This is an estimate because other tools consume quota too. Per-URL failures are returned; provider_rate_limited includes reset_at (ISO timestamp) and scope (daily, minute or unknown), and stops further calls in the batch. Results are Google's indexed state as already known to Google, not a live test, and may be partial or delayed.",
      inputSchema: schemas.inspect_search_index_urls,
    },
    ({ project_id, idempotency_key, ...input }) =>
      client.inspectSearchIndexUrls(
        project_id,
        input,
        idempotency_key === undefined ? {} : { idempotencyKey: idempotency_key },
      ),
  );
}

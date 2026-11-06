import type { PageIndexingSettingsPatch } from "@bisibility/sdk";
import { pageIndexingSchemas as schemas } from "./page-indexing-schemas.js";
import { type BisibilityToolClient, registerTool } from "./tools.js";

export function registerPageIndexingTools(
  registration: Parameters<typeof registerTool>[0],
  client: BisibilityToolClient,
) {
  registerTool(
    registration,
    "get_page_indexing_report",
    {
      access: "read",
      group: "page-indexing",
      publishClosedSchema: true,
      title: "Get Page indexing report",
      description:
        "Read the Page indexing report, reasons, completeness and freshness overall and per group, plus the estimated shared property usage and Pacific reset. Stored results are Google's indexed state, not a live test, and may be partial. This operation never calls Google.",
      inputSchema: schemas.get_page_indexing_report,
    },
    ({ project_id }) => client.getPageIndexingReport(project_id),
  );
  registerTool(
    registration,
    "list_page_indexing_urls",
    {
      access: "read",
      group: "page-indexing",
      publishClosedSchema: true,
      title: "List Page indexing URLs",
      description:
        "List stored Page indexing URLs from current sitemaps and keyword targets; manual-only URLs are included only with source=manual. Synthetic groups have a null coverage_state reason; filter them by group alone. List with filters, cursor pagination and optional history (latest 100 changes per URL, with a completeness flag). Stored results are Google's indexed state, not a live test, and may be partial. This operation never calls Google.",
      inputSchema: schemas.list_page_indexing_urls,
    },
    ({
      project_id,
      coverage_state,
      group,
      sitemap,
      source,
      search,
      changed_since,
      cursor,
      limit,
      history,
    }) =>
      client.listPageIndexingUrls(project_id, {
        limit,
        history,
        ...(group === undefined ? {} : { group }),
        ...(sitemap === undefined ? {} : { sitemap }),
        ...(source === undefined ? {} : { source }),
        ...(search === undefined ? {} : { search }),
        ...(changed_since === undefined ? {} : { changedSince: changed_since }),
        ...(cursor === undefined ? {} : { cursor }),
        ...(coverage_state === undefined ? {} : { coverageState: coverage_state }),
      }),
  );
  registerTool(
    registration,
    "get_page_indexing_settings",
    {
      access: "read",
      group: "page-indexing",
      publishClosedSchema: true,
      title: "Get Page indexing settings",
      description:
        "Read Page indexing budget settings, deployment-supported modes and estimated shared property usage. Stored results are Google's indexed state, not a live test, and may be partial. This operation never calls Google.",
      inputSchema: schemas.get_page_indexing_settings,
    },
    ({ project_id }) => client.getPageIndexingSettings(project_id),
  );
  registerTool(
    registration,
    "update_page_indexing_settings",
    {
      access: "write",
      group: "page-indexing",
      publishClosedSchema: true,
      title: "Update Page indexing settings",
      description:
        "Update Page indexing background inspection settings. off disables background inspection; fixed uses a project daily limit of 0-2000; available_quota runs until a daily 429 within the run time budget on Cloud and self-host. Manual and background calls share the property counter, reset at Pacific midnight. Stored results are Google's indexed state, not a live test, and may be partial. This operation never calls Google.",
      inputSchema: schemas.update_page_indexing_settings,
    },
    ({ project_id, idempotency_key, ...input }) =>
      client.updatePageIndexingSettings(
        project_id,
        input as PageIndexingSettingsPatch,
        idempotency_key === undefined ? {} : { idempotencyKey: idempotency_key },
      ),
  );
}

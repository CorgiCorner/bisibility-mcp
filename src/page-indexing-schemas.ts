import * as z from "zod/v4";
import { publicIdInput } from "./schemas.js";

const dateTime = z.iso.datetime({ offset: true });

// Keep discovery schemas aligned with the API contract document.
export const pageIndexingSchemas = {
  get_page_indexing_report: z
    .strictObject({
      project_id: publicIdInput("prj").describe(
        "Project with a connected Search Console property.",
      ),
    })
    .meta({ $schema: undefined }),
  list_page_indexing_urls: z
    .strictObject({
      project_id: publicIdInput("prj").describe(
        "Project with a connected Search Console property.",
      ),
      group: z
        .enum(["indexed", "not_indexed", "inspection_failed", "not_checked"])
        .optional()
        .describe("Stored result group."),
      coverage_state: z
        .string()
        .max(500)
        .optional()
        .describe(
          "Exact Google coverage state; Unspecified matches a missing state in indexed/not_indexed groups. For inspection_failed and not_checked, filter by group alone.",
        ),
      sitemap: z.string().max(2048).optional().describe("Sitemap that listed the URL."),
      source: z
        .enum(["keyword_target", "sitemap", "manual"])
        .optional()
        .describe(
          "Candidate or inspection source. Manual-only URLs are included only when source=manual is explicitly requested.",
        ),
      search: z.string().max(500).optional().describe("Case-insensitive URL substring."),
      changed_since: z
        .string()
        .refine((value) => dateTime.safeParse(value).success, "Expected an RFC 3339 date-time.")
        .optional()
        .meta({
          description:
            "Include URLs with a stored tracked change at or after this timestamp, before pagination.",
          format: "date-time",
        }),
      cursor: z
        .string()
        .max(2048)
        .optional()
        .describe("Opaque next_cursor from the previous page."),
      limit: z.number().int().min(1).max(100).default(50).describe("Maximum rows returned."),
      history: z
        .enum(["true", "false"])
        .default("false")
        .describe("Include up to 100 recent changes per URL."),
    })
    .meta({ $schema: undefined }),
  get_page_indexing_settings: z
    .strictObject({
      project_id: publicIdInput("prj").describe(
        "Project with a connected Search Console property.",
      ),
    })
    .meta({ $schema: undefined }),
  update_page_indexing_settings: z
    .strictObject({
      project_id: publicIdInput("prj").describe(
        "Project with a connected Search Console property.",
      ),
      budget_mode: z
        .enum(["off", "fixed", "available_quota"])
        .optional()
        .describe("Background budget mode. All modes are available on Cloud and self-host."),
      inspection_daily_limit: z
        .number()
        .int()
        .min(0)
        .max(2000)
        .optional()
        .describe("Fixed project daily allowance, reset at Pacific midnight."),
      idempotency_key: z
        .string()
        .min(1)
        .max(200)
        .optional()
        .describe("Replay an update response with this key."),
    })
    .meta({ $schema: undefined }),
};

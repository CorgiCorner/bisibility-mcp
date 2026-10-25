import * as z from "zod/v4";
import { publicIdInput } from "./schemas.js";

// Keep discovery schemas aligned with the API contract document.
export const searchIndexSchemas = {
  list_search_index_sitemaps: z
    .strictObject({
      project_id: publicIdInput("prj").describe(
        "Project with an existing Search Console connection.",
      ),
    })
    .meta({ $schema: undefined }),
  get_search_index_sitemap: z
    .strictObject({
      project_id: publicIdInput("prj").describe(
        "Project with an existing Search Console connection.",
      ),
      path: z.string().min(1).max(2048).describe("Full sitemap URL within the connected property."),
    })
    .meta({ $schema: undefined }),
  inspect_search_index_urls: z
    .strictObject({
      project_id: publicIdInput("prj").describe(
        "Project with an existing Search Console connection.",
      ),
      urls: z
        .array(z.string().min(1).max(2048))
        .min(1)
        .max(10)
        .describe(
          "1-10 HTTP(S) URLs within the connected property; URLs are normalized and duplicates after normalization count once.",
        ),
      idempotency_key: z
        .string()
        .min(1)
        .max(200)
        .optional()
        .describe("Reuse this key to replay the response without another inspection."),
    })
    .meta({ $schema: undefined }),
};

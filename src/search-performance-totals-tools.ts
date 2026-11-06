import { BisibilityResponseError } from "@bisibility/sdk";
import * as z from "zod/v4";
import { publicIdInput } from "./schemas.js";
import { type BisibilityToolClient, registerTool } from "./tools.js";

const outputContract = {
  type: "object",
  description:
    "Web search totals across all queries, pages, countries and devices. Stored aggregate rows require complete successful finalized request provenance. Otherwise one live date-only series (at most 732 days, row limit 1000) supplies both periods, including provisional days. No imports are started and requested dates are never shifted. Empty covered periods return zero metrics with null data dates.",
  required: ["property", "search_type", "source", "current", "previous"],
  properties: {
    property: {
      type: "string",
    },
    search_type: {
      type: "string",
      enum: ["web"],
      "x-bisibility-enum": "open",
      "x-bisibility-name": "SearchPerformanceSearchType",
    },
    source: {
      type: "string",
      enum: ["stored", "live"],
      "x-bisibility-enum": "open",
      "x-bisibility-name": "SearchPerformanceTotalsSource",
    },
    current: {
      $ref: "#/$defs/SearchPerformancePeriod",
    },
    previous: {
      anyOf: [
        {
          $ref: "#/$defs/SearchPerformancePeriod",
        },
        {
          type: "null",
        },
      ],
      description: "Previous equal-length period when compare_previous=true; otherwise null.",
    },
  },
  $defs: {
    SearchPerformanceFreshness: {
      type: "object",
      required: ["data_state", "fetched_at", "finalized_through", "first_incomplete_date"],
      properties: {
        data_state: {
          type: "string",
          enum: ["all", "final"],
          "x-bisibility-enum": "open",
          "x-bisibility-name": "SearchPerformanceDataState",
          description:
            "final means finalized import coverage or provider metadata proves the whole period finalized. all includes potentially provisional data.",
        },
        fetched_at: {
          type: "string",
          format: "date-time",
          description:
            "Live response time or conservative oldest persistence time of the covering aggregate requests.",
        },
        finalized_through: {
          type: ["string", "null"],
          format: "date",
          description: "Last date proven finalized within this period, or null when unknown.",
        },
        first_incomplete_date: {
          type: ["string", "null"],
          format: "date",
          description:
            "Provider-reported first incomplete date in this period, or null when absent/outside it. Null alone does not prove finalization.",
        },
      },
    },
    SearchPerformancePeriod: {
      type: "object",
      required: [
        "start_date",
        "end_date",
        "data_start_date",
        "data_end_date",
        "clicks",
        "impressions",
        "ctr",
        "position",
        "freshness",
      ],
      properties: {
        start_date: {
          type: "string",
          format: "date",
        },
        end_date: {
          type: "string",
          format: "date",
        },
        data_start_date: {
          type: ["string", "null"],
          format: "date",
          description:
            "First returned aggregate day with impressions, or null when no data was returned.",
        },
        data_end_date: {
          type: ["string", "null"],
          format: "date",
          description:
            "Last returned aggregate day with impressions, or null when no data was returned.",
        },
        clicks: {
          type: "integer",
          minimum: 0,
        },
        impressions: {
          type: "integer",
          minimum: 0,
        },
        ctr: {
          type: "number",
          minimum: 0,
          description: "Total clicks divided by total impressions; zero for no impressions.",
        },
        position: {
          type: "number",
          minimum: 0,
          description: "Impression-weighted average position; zero for no impressions.",
        },
        freshness: {
          $ref: "#/$defs/SearchPerformanceFreshness",
        },
      },
    },
    SearchPerformanceTotalsResponse: {
      type: "object",
      description:
        "Web search totals across all queries, pages, countries and devices. Stored aggregate rows require complete successful finalized request provenance. Otherwise one live date-only series (at most 732 days, row limit 1000) supplies both periods, including provisional days. No imports are started and requested dates are never shifted. Empty covered periods return zero metrics with null data dates.",
      required: ["property", "search_type", "source", "current", "previous"],
      properties: {
        property: {
          type: "string",
        },
        search_type: {
          type: "string",
          enum: ["web"],
          "x-bisibility-enum": "open",
          "x-bisibility-name": "SearchPerformanceSearchType",
        },
        source: {
          type: "string",
          enum: ["stored", "live"],
          "x-bisibility-enum": "open",
          "x-bisibility-name": "SearchPerformanceTotalsSource",
        },
        current: {
          $ref: "#/$defs/SearchPerformancePeriod",
        },
        previous: {
          anyOf: [
            {
              $ref: "#/$defs/SearchPerformancePeriod",
            },
            {
              type: "null",
            },
          ],
          description: "Previous equal-length period when compare_previous=true; otherwise null.",
        },
      },
    },
  },
} satisfies Parameters<typeof z.fromJSONSchema>[0];
const outputValidation = z.fromJSONSchema(outputContract);
const outputSchema = z
  .looseObject({})
  .refine(
    (value) => outputValidation.safeParse(value).success,
    "Invalid search performance totals response.",
  )
  .meta({ ...outputContract, additionalProperties: undefined, $schema: undefined });

const inputSchema = z
  .strictObject({
    project_id: publicIdInput("prj").describe("Project with a connected Search Console property."),
    start_date: z
      .string()
      .regex(/^[1-9]\d{3}-\d{2}-\d{2}$/)
      .describe("Inclusive Pacific start date; must be a real calendar date."),
    end_date: z
      .string()
      .regex(/^[1-9]\d{3}-\d{2}-\d{2}$/)
      .describe("Inclusive Pacific end date, at most 365 days after start_date."),
    compare_previous: z
      .enum(["true", "false"])
      .default("false")
      .describe("Include the immediately preceding equal-length inclusive period."),
  })
  .meta({ $schema: undefined });

async function readTotals(client: BisibilityToolClient, input: z.output<typeof inputSchema>) {
  // SDK 0.22 has no public totals method yet. Keep this compatibility bridge
  // local and use its existing transport for credentials, version preflight,
  // headers, retries, timeouts and API error shaping. Never copy credentials.
  const request: unknown = Reflect.get(client, "requestOrUndefined");
  const buildUrl: unknown = Reflect.get(client, "buildUrl");
  if (typeof request !== "function" || typeof buildUrl !== "function") {
    throw new Error("The configured client does not support search performance totals requests.");
  }
  const { project_id, ...query } = input;
  const path = `/projects/${project_id}/analytics/totals`;
  const statusRef = { status: 0 };
  // The published SDK's JSON success registry predates this endpoint. Read text
  // through the same transport, then validate against the totals schema here.
  // This SDK transport entry point exposes the real response status as well.
  const text: string = await request.call(
    client,
    "GET",
    path,
    { query, parseAs: "text" },
    statusRef,
  );
  const responseError = (message: string, cause?: unknown) =>
    new BisibilityResponseError(message, {
      // Arbitrary invalid payloads cannot be safely redacted field by field.
      // Withhold them before serialization or bounding, including malformed JSON.
      body: text ? "[Response body omitted]" : "",
      cause,
      method: "GET",
      status: statusRef.status,
      url: buildUrl.call(client, path, query),
    });
  if (!text) throw responseError("Bisibility API returned an empty response body.");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (cause) {
    throw responseError("Bisibility API returned invalid JSON.", cause);
  }
  try {
    outputValidation.parse(data);
  } catch (cause) {
    throw responseError("Bisibility API returned an invalid response contract.", cause);
  }
  return data;
}

export function registerSearchPerformanceTotalsTool(
  registration: Parameters<typeof registerTool>[0],
  client: BisibilityToolClient,
) {
  registerTool(
    registration,
    "get_search_performance_totals",
    {
      access: "read",
      group: "analytics",
      publishClosedSchema: true,
      title: "Get search performance totals",
      description:
        "Read complete web search totals (clicks, impressions, CTR and impression-weighted position) for inclusive Pacific dates, across all queries, pages, countries and devices. Unlike a capped query list, totals include aggregate search data. compare_previous=true includes the immediately preceding equal-length period. A window contains at most 366 days. Successful finalized aggregate import coverage serves stored data; otherwise one bounded live date-only series supplies both windows. Requested dates are never shifted. Returns actual data dates, source and per-period freshness; absent finalized_through is unknown, not proof of finality. This read never starts an import.",
      inputSchema,
      outputSchema,
    },
    (input) => readTotals(client, input),
  );
}

import {
  BisibilityClient,
  type CostEstimate,
  type FlatCostEstimate,
  type PlanCostEstimate,
} from "@bisibility/sdk";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";
import { getCostEstimateInputSchema } from "../src/schemas.js";
import { registerBisibilityTools } from "../src/tools.js";

const baseEstimate: PlanCostEstimate = {
  billing_units_per_check: 10,
  checks_per_run: 12,
  depth: 100,
  effective_cost_per_check_cents: null,
  exceeds_largest_plan: false,
  exceeds_selected_plan: false,
  monthly_billing_units: null,
  monthly_checks: null,
  monthly_cost_cents: null,
  monthly_cost_usd: null,
  pricing_model: "plan",
  provider_id: "serpapi",
  rate_checked_at: "2026-10-07",
  rate_source_url: "https://pricing.example.com/plans",
  result_pages_per_run: 120,
  runs_per_month: null,
};

function harness(data: CostEstimate = baseEstimate) {
  const requests: URL[] = [];
  const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/capabilities")) {
      return Response.json({ apiVersions: ["v1"], data: [] });
    }
    requests.push(url);
    return Response.json({ data });
  });
  type Handler = (input: unknown) => Promise<{
    isError?: boolean;
    structuredContent?: unknown;
  }>;
  const tools = new Map<string, Handler>();
  const server = {
    registerTool: (name: string, _config: unknown, handler: Handler) => tools.set(name, handler),
  };
  registerBisibilityTools(server as unknown as McpServer, {
    client: new BisibilityClient({ baseUrl: "https://api.example.com/api/v1", fetch }),
    readOnly: true,
    toolsets: ["providers"],
  });
  const call = tools.get("get_cost_estimate");
  if (!call) throw new Error("Expected the cost estimate tool");
  const request = () => {
    const first = requests[0];
    if (!first) throw new Error("Expected a cost estimate request");
    return first;
  };
  return { call, request, requests };
}

describe("cost estimate transport", () => {
  it.each([10, 20, 50, 100])(
    "passes depth %s and custom cadence through the real SDK",
    async (depth) => {
      const data = { ...baseEstimate, monthly_cost_cents: 120, result_pages_per_run: 12 };
      const { call, request } = harness(data);
      const result = await call({
        cron_expression: "0 7 * * 1",
        depth,
        frequency: "custom_cron",
        keywords: 12,
      });
      expect(result.isError).not.toBe(true);
      expect(result.structuredContent).toEqual({ data });
      expect(Object.fromEntries(request().searchParams)).toEqual({
        cron_expression: "0 7 * * 1",
        depth: String(depth),
        frequency: "custom_cron",
        keywords: "12",
      });
    },
  );

  it.each(["manual", "paused"])(
    "accepts %s without inventing a monthly cost",
    async (frequency) => {
      const data = { ...baseEstimate, monthly_cost_cents: 0, runs_per_month: 0 };
      const { call, request } = harness(data);
      expect((await call({ frequency, keywords: 12 })).structuredContent).toEqual({ data });
      expect(request().searchParams.get("frequency")).toBe(frequency);
    },
  );

  it.each([undefined, "", "invalid cron"])(
    "preserves unknown estimates for cron %s",
    async (cron) => {
      const data = { ...baseEstimate, monthly_cost_cents: null, runs_per_month: null };
      const { call, request } = harness(data);
      expect(
        (await call({ cron_expression: cron, frequency: "custom_cron", keywords: 12 }))
          .structuredContent,
      ).toEqual({ data });
      expect(request().searchParams.get("cron_expression")).toBe(cron ?? null);
    },
  );

  it.each([0, 11, 101, 10.5, "20"])(
    "rejects unsupported depth %s before requesting",
    async (depth) => {
      const { call, requests } = harness();
      expect((await call({ depth, keywords: 12 })).isError).toBe(true);
      expect(requests).toHaveLength(0);
    },
  );

  it("keeps defaults server-owned and bounds custom cadence text", () => {
    expect(getCostEstimateInputSchema.parse({ keywords: 12 })).toEqual({ keywords: 12 });
    expect(() =>
      getCostEstimateInputSchema.parse({ cron_expression: "x".repeat(121), keywords: 12 }),
    ).toThrow();
    expect(
      getCostEstimateInputSchema.parse({ cron_expression: "  0 7 * * 1  ", keywords: 12 }),
    ).toMatchObject({ cron_expression: "0 7 * * 1" });
  });
});

const twoReadEstimate: FlatCostEstimate = {
  billing_units_per_check: 1,
  checks_per_run: 1,
  depth: 10,
  effective_cost_per_check_cents: 0.12,
  exceeds_largest_plan: false,
  exceeds_selected_plan: false,
  monthly_billing_units: 30,
  monthly_checks: 30,
  monthly_cost_cents: 3.5999999999999996,
  monthly_cost_usd: 0.036,
  pricing_model: "flat",
  provider_id: "dataforseo",
  rate_checked_at: "2026-09-25",
  rate_source_url: "https://pricing.example.com/serp",
  result_pages_per_run: 1,
  runs_per_month: 30,
  selected_option: {
    additional_page_cost_cents: 0.06,
    additional_page_cost_usd: 0.0006,
    fixed_surcharge_cents: 0.06,
    fixed_surcharge_usd: 0.0006,
    key: "standard",
    label: "Standard queue",
    max_reads: 2,
    max_top_100_check_cost_cents: 1.32,
    max_top_100_check_cost_usd: 0.0132,
    short_label: "Standard",
    top_100_check_cost_cents: 0.66,
    top_100_check_cost_usd: 0.0066,
    turnaround: "~5 min",
    unit_cost_cents: 0.06,
    unit_cost_usd: 0.0006,
  },
};

describe("cost estimates with a second read", () => {
  it("adds the reads per check and a from/maximum monthly range", async () => {
    const { call } = harness(twoReadEstimate);
    expect((await call({ keywords: 1 })).structuredContent).toEqual({
      data: twoReadEstimate,
      max_reads_per_check: 2,
      monthly_cost_range_usd: { from: 0.036, max: 0.072 },
    });
  });

  it("keeps the range unknown when the cadence cannot be estimated", async () => {
    const data = { ...twoReadEstimate, monthly_cost_cents: null, monthly_cost_usd: null };
    const { call } = harness(data);
    expect((await call({ frequency: "custom_cron", keywords: 1 })).structuredContent).toEqual({
      data,
      max_reads_per_check: 2,
      monthly_cost_range_usd: null,
    });
  });

  it("returns a single-read estimate unchanged, including one from an older server", async () => {
    const {
      fixed_surcharge_cents: _surchargeCents,
      fixed_surcharge_usd: _surchargeUsd,
      max_reads: _maxReads,
      max_top_100_check_cost_cents: _maxCents,
      max_top_100_check_cost_usd: _maxUsd,
      ...legacyOption
    } = twoReadEstimate.selected_option;
    const legacy = { ...twoReadEstimate, selected_option: legacyOption };
    expect((await harness(legacy).call({ keywords: 1 })).structuredContent).toEqual({
      data: legacy,
    });
    const oneRead = {
      ...twoReadEstimate,
      selected_option: { ...twoReadEstimate.selected_option, max_reads: 1 },
    };
    expect((await harness(oneRead).call({ keywords: 1 })).structuredContent).toEqual({
      data: oneRead,
    });
  });
});

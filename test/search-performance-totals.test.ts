import { readFileSync } from "node:fs";
import { BisibilityClient } from "@bisibility/sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { createBisibilityMcpServer } from "../src/index.js";
import { publicId } from "./fixtures.js";

const contract = JSON.parse(
  readFileSync("test/fixtures/search-performance-totals-contract.json", "utf8"),
);
const input = {
  project_id: publicId("prj"),
  start_date: "2026-06-01",
  end_date: "2026-06-30",
};
const period = {
  start_date: input.start_date,
  end_date: input.end_date,
  data_start_date: "2026-06-02",
  data_end_date: "2026-06-29",
  clicks: 12,
  impressions: 100,
  ctr: 0.12,
  position: 3.5,
  freshness: {
    data_state: "all",
    fetched_at: "2026-07-01T12:00:00Z",
    finalized_through: null,
    first_incomplete_date: "2026-06-29",
  },
};
const body = {
  property: "sc-domain:example.com",
  search_type: "web",
  source: "live",
  current: period,
  previous: null,
};

async function harness(
  response: unknown = body,
  status = 200,
  toolsets: ("analytics" | "projects")[] = ["analytics"],
  options: {
    timeout?: number;
    fetchResponse?: (init: RequestInit | undefined) => Promise<Response>;
  } = {},
) {
  const requests: Array<{ url: URL; init: RequestInit | undefined }> = [];
  const sdk = new BisibilityClient({
    apiKey: "bsb_key_test_totals",
    baseUrl: "https://api.example.com/api/v1",
    headers: { "X-Bisibility-Source": "mcp" },
    maxRetries: 0,
    ...(options.timeout === undefined ? {} : { timeout: options.timeout }),
    fetch: async (url, init) => {
      const parsed = new URL(String(url));
      if (parsed.pathname.endsWith("/capabilities")) {
        return Response.json({ data: [], apiVersions: ["v1"] });
      }
      requests.push({ url: parsed, init });
      if (options.fetchResponse) return options.fetchResponse(init);
      return typeof response === "string"
        ? new Response(response, { status })
        : Response.json(response, { status });
    },
  });
  const server = createBisibilityMcpServer({ client: sdk, readOnly: true, toolsets });
  const client = new Client({ name: "totals-test", version: "1" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(a);
  await client.connect(b);
  return {
    client,
    requests,
    close: async () => {
      await client.close();
      await server.close();
    },
  };
}

describe("search performance totals", () => {
  it("lists the exact prepared contract in a read-only analytics session", async () => {
    const h = await harness();
    try {
      const tools = (await h.client.listTools()).tools;
      expect(tools.find(({ name }) => name === contract.name)).toEqual(contract);
      expect(new Set(tools.map(({ name }) => name)).size).toBe(tools.length);
      expect(h.requests).toHaveLength(0);
    } finally {
      await h.close();
    }
  });

  it.each([undefined, "false", "true"])(
    "forwards comparison %s through the SDK transport and preserves response evidence",
    async (compare_previous) => {
      const response = {
        ...body,
        previous:
          compare_previous === "true"
            ? {
                ...period,
                start_date: "2026-05-02",
                end_date: "2026-05-31",
                data_start_date: "2026-05-02",
                data_end_date: "2026-05-31",
                freshness: { ...period.freshness, first_incomplete_date: null },
              }
            : null,
      };
      const h = await harness(response);
      try {
        const result = await h.client.callTool({
          name: contract.name,
          arguments: { ...input, ...(compare_previous ? { compare_previous } : {}) },
        });
        expect(result.isError, JSON.stringify(result)).not.toBe(true);
        expect(result.structuredContent).toEqual(response);
        expect(result.content).toEqual([{ type: "text", text: JSON.stringify(response, null, 2) }]);
        expect(h.requests).toHaveLength(1);
        const request = h.requests[0];
        expect(request?.url.pathname).toBe(`/api/v1/projects/${input.project_id}/analytics/totals`);
        expect(Object.fromEntries(request?.url.searchParams ?? [])).toEqual({
          start_date: input.start_date,
          end_date: input.end_date,
          compare_previous: compare_previous ?? "false",
        });
        expect(request?.init?.method).toBe("GET");
        const headers = new Headers(request?.init?.headers);
        expect(headers.get("Authorization")).toBe("Bearer bsb_key_test_totals");
        expect(headers.get("X-Bisibility-Source")).toBe("mcp");
      } finally {
        await h.close();
      }
    },
  );

  it("preserves an empty stored period and unknown freshness", async () => {
    const response = {
      ...body,
      source: "stored",
      current: {
        ...period,
        data_start_date: null,
        data_end_date: null,
        clicks: 0,
        impressions: 0,
        ctr: 0,
        position: 0,
        freshness: { ...period.freshness, data_state: "final", first_incomplete_date: null },
      },
    };
    const h = await harness(response);
    try {
      expect(
        (await h.client.callTool({ name: contract.name, arguments: input })).structuredContent,
      ).toEqual(response);
    } finally {
      await h.close();
    }
  });

  it.each([422, 503])("preserves HTTP %i problem errors", async (status) => {
    const problem = {
      type: "about:blank",
      title: "Provider unavailable",
      status,
      detail: "Provider authorization must be renewed.",
    };
    const h = await harness(problem, status);
    try {
      const result = await h.client.callTool({ name: contract.name, arguments: input });
      expect(result.isError).toBe(true);
      expect(result.structuredContent).toEqual({
        error: {
          name: "BisibilityApiError",
          message: problem.detail,
          status,
          body: JSON.stringify(problem),
          problem,
        },
      });
      expect(h.requests).toHaveLength(1);
    } finally {
      await h.close();
    }
  });

  it("preserves SDK network error shaping when the request times out", async () => {
    let aborted = false;
    const h = await harness(body, 200, ["analytics"], {
      timeout: 10,
      fetchResponse: (init) =>
        new Promise((_, reject) => {
          init?.signal?.addEventListener("abort", () => {
            aborted = true;
            reject(init.signal?.reason);
          });
        }),
    });
    try {
      const result = await h.client.callTool({ name: contract.name, arguments: input });
      expect(aborted).toBe(true);
      expect(result.isError).toBe(true);
      expect(result.structuredContent).toEqual({
        error: {
          name: "BisibilityNetworkError",
          message: "Network error while calling the Bisibility API.",
        },
      });
      expect(h.requests).toHaveLength(1);
    } finally {
      await h.close();
    }
  });

  it("rejects missing, malformed and additional arguments before HTTP", async () => {
    const h = await harness();
    try {
      for (const args of [
        {},
        { ...input, project_id: publicId("kw") },
        { ...input, start_date: "2026-6-01" },
        { ...input, end_date: "not-a-date" },
        { ...input, compare_previous: true },
        { ...input, compare_previous: "yes" },
        { ...input, extra: true },
      ]) {
        expect((await h.client.callTool({ name: contract.name, arguments: args })).isError).toBe(
          true,
        );
      }
      expect(h.requests).toHaveLength(0);
    } finally {
      await h.close();
    }
  });

  it.each(
    [
      {
        label: "non-JSON",
        response: "not-json",
        message: "Bisibility API returned invalid JSON.",
      },
      {
        label: "empty body",
        response: "",
        message: "Bisibility API returned an empty response body.",
      },
      {
        label: "invalid totals",
        response: { ...body, current: { ...period, clicks: -1 } },
        message: "Bisibility API returned an invalid response contract.",
      },
      {
        label: "missing totals",
        response: { property: "sc-domain:example.com" },
        message: "Bisibility API returned an invalid response contract.",
      },
    ].flatMap((test) => [200, 206].map((status) => ({ ...test, status }))),
  )("wraps $label in a response error with HTTP $status", async ({ response, status, message }) => {
    const h = await harness(response, status);
    try {
      const result = await h.client.callTool({ name: contract.name, arguments: input });
      expect(result.isError).toBe(true);
      const error = {
        name: "BisibilityResponseError",
        message,
        status,
        body: response === "" ? "" : "[Response body omitted]",
      };
      expect(result.structuredContent).toEqual({ error });
      expect(result.content).toEqual([
        { type: "text", text: JSON.stringify(result.structuredContent, null, 2) },
      ]);
      expect(h.requests).toHaveLength(1);
    } finally {
      await h.close();
    }
  });

  it.each(
    [
      { label: "oversized non-JSON", response: `invalid: ${"x".repeat(5000)}` },
      {
        label: "credentials in non-JSON",
        response: "Authorization: Bearer response-test-token\nbsb_key_response_test",
      },
      {
        label: "unterminated access token",
        response: '{"access_token":"response-test-token',
      },
      {
        label: "unterminated password",
        response: '{"password":"response-test-password',
      },
      {
        label: "unterminated refresh token",
        response: '{"refresh_token":"response-test-token',
      },
      { label: "unterminated email", response: '{"email":"reader@example.com' },
      { label: "unterminated API key", response: '{"api_key":"bsb_key_response_test' },
      {
        label: "truncated mixed sensitive payload",
        response:
          '{"email":"reader@example.com","api_key":"bsb_key_response_test","token":"response-test-token',
      },
      {
        label: "credentials in invalid JSON contract",
        response: { access_token: "response-test-token", password: "response-test-password" },
      },
      {
        label: "PII in invalid JSON contract",
        response: { email: "reader@example.com", name: "Private Reader", phone: "+48123456789" },
      },
      {
        label: "unrecognized nested values",
        response: {
          data: [{ note: "reader@example.com response-test-token bsb_key_response_test" }],
        },
      },
      {
        label: "escaped sensitive JSON fields",
        message: "Bisibility API returned an invalid response contract.",
        response: '{"access_\\u0074oken":"response-test-token","email":"reader@example.com"}',
      },
      {
        label: "sensitive value crossing the diagnostic bound",
        response: {
          password: `${"x".repeat(4080)}response-test-password`,
          email: "reader@example.com",
        },
      },
      {
        label: "JSON scalar",
        message: "Bisibility API returned an invalid response contract.",
        response: '"reader@example.com response-test-token"',
      },
    ].flatMap((test) =>
      [200, 206].map((status) => ({
        message:
          typeof test.response === "string"
            ? "Bisibility API returned invalid JSON."
            : "Bisibility API returned an invalid response contract.",
        ...test,
        status,
      })),
    ),
  )("withholds the $label diagnostic at HTTP $status", async ({ response, status, message }) => {
    const h = await harness(response, status);
    try {
      const result = await h.client.callTool({ name: contract.name, arguments: input });
      expect(result.isError).toBe(true);
      expect(result.structuredContent).toEqual({
        error: {
          name: "BisibilityResponseError",
          message,
          status,
          body: "[Response body omitted]",
        },
      });
      expect(result.content).toEqual([
        { type: "text", text: JSON.stringify(result.structuredContent, null, 2) },
      ]);
      for (const sensitive of [
        "response-test-token",
        "response-test-password",
        "bsb_key_response_test",
        "reader@example.com",
        "Private Reader",
        "+48123456789",
      ]) {
        expect(JSON.stringify(result)).not.toContain(sensitive);
        expect(JSON.stringify(result.structuredContent)).not.toContain(sensitive);
      }
      expect(h.requests).toHaveLength(1);
    } finally {
      await h.close();
    }
  });

  it("fails clearly when a custom client has no compatible request transport", async () => {
    const server = createBisibilityMcpServer({
      client: {} as BisibilityClient,
      readOnly: true,
      toolsets: ["analytics"],
    });
    const client = new Client({ name: "totals-custom-client", version: "1" });
    const [a, b] = InMemoryTransport.createLinkedPair();
    try {
      await server.connect(a);
      await client.connect(b);
      const result = await client.callTool({ name: contract.name, arguments: input });
      expect(result.isError).toBe(true);
      expect(result.structuredContent).toMatchObject({
        error: {
          message: "The configured client does not support search performance totals requests.",
        },
      });
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("respects the toolset allowlist", async () => {
    const h = await harness(body, 200, ["projects"]);
    try {
      expect((await h.client.listTools()).tools.some(({ name }) => name === contract.name)).toBe(
        false,
      );
    } finally {
      await h.close();
    }
  });
});

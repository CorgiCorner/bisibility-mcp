import { readFileSync } from "node:fs";
import { BisibilityClient } from "@bisibility/sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { CallToolResult, Tool } from "@modelcontextprotocol/sdk/types.js";
import { describe, expect, it, vi } from "vitest";
import { createBisibilityMcpServer } from "../src/index.js";
import { searchIndexSchemas } from "../src/search-index-schemas.js";
import { type BisibilityToolClient, registerBisibilityTools } from "../src/tools.js";
import { publicId } from "./fixtures.js";

const contract = JSON.parse(
  readFileSync("test/fixtures/search-index-contract.json", "utf8"),
) as Tool[];
const project_id = publicId("prj");
const path = "https://example.com/sitemap.xml?lang=en&kind=pages";
const urls = ["https://example.com/pricing"];
const sitemap = {
  path,
  contents: [{ submitted: 42, type: "web" }],
  errors: 0,
  warnings: 1,
  is_pending: false,
  is_sitemaps_index: false,
  last_downloaded: null,
  last_submitted: null,
  type: "sitemap",
};
const cases = [
  {
    name: "list_search_index_sitemaps",
    method: "listSearchIndexSitemaps",
    input: { project_id },
    args: [project_id],
    response: { property: "sc-domain:example.com", sitemaps: [sitemap], partial: true },
  },
  {
    name: "get_search_index_sitemap",
    method: "getSearchIndexSitemap",
    input: { project_id, path },
    args: [project_id, path],
    response: { property: "sc-domain:example.com", sitemap, partial: true },
  },
  {
    name: "inspect_search_index_urls",
    method: "inspectSearchIndexUrls",
    input: { project_id, urls },
    args: [project_id, { urls }, {}],
    response: {
      property: "sc-domain:example.com",
      results: [
        {
          url: urls[0],
          inspection: null,
          error: {
            code: "provider_rate_limited",
            message: "Daily limit reached",
            reset_at: "2026-10-25T07:00:00Z",
            scope: "daily",
          },
        },
      ],
      partial: true,
      remaining: 0,
    },
  },
] as const;

function harness(readOnly = false) {
  const handlers = new Map<string, (input: unknown) => Promise<CallToolResult>>();
  const configs = new Map<string, Tool>();
  const client = Object.fromEntries(cases.map(({ method }) => [method, vi.fn()]));
  registerBisibilityTools(
    {
      registerTool(name: string, config: Tool, handler: never) {
        configs.set(name, config);
        handlers.set(name, handler);
      },
    } as never,
    { client: client as unknown as BisibilityToolClient, toolsets: ["page-indexing"], readOnly },
  );
  return {
    client,
    configs,
    call: (name: string, input: unknown) => {
      const handler = handlers.get(name);
      if (!handler) throw new Error(`Missing tool: ${name}`);
      return handler(input);
    },
  };
}

describe("Search Console indexed-state tools", () => {
  for (const entry of cases) {
    it(`${entry.name} maps SDK arguments and preserves partial result evidence`, async () => {
      const h = harness();
      h.client[entry.method]?.mockResolvedValue(entry.response);
      const result = await h.call(entry.name, entry.input);
      expect(h.client[entry.method]).toHaveBeenCalledExactlyOnceWith(...entry.args);
      expect(result.isError).not.toBe(true);
      expect(result.structuredContent).toEqual(entry.response);
      expect(result.content).toEqual([
        { type: "text", text: JSON.stringify(entry.response, null, 2) },
      ]);
    });

    it(`${entry.name} shapes SDK failures`, async () => {
      const h = harness();
      h.client[entry.method]?.mockRejectedValue(
        Object.assign(new Error("Search Console unavailable"), { status: 503 }),
      );
      const result = await h.call(entry.name, entry.input);
      expect(result.isError).toBe(true);
      expect(result.structuredContent).toMatchObject({
        error: { message: "Search Console unavailable", status: 503 },
      });
    });

    it(`${entry.name} rejects missing, malformed and extra inputs before SDK work`, async () => {
      const h = harness();
      for (const input of [
        {},
        { ...entry.input, project_id: "prj_invalid" },
        { ...entry.input, project_id: publicId("kw") },
        { ...entry.input, extra: true },
        { ...entry.input, project_id: null },
      ]) {
        expect((await h.call(entry.name, input)).isError).toBe(true);
      }
      expect(h.client[entry.method]).not.toHaveBeenCalled();
    });
  }

  it("passes the optional inspection idempotency key only in request options", async () => {
    const h = harness();
    for (const idempotency_key of ["retry-1", " retry-1 "]) {
      await h.call("inspect_search_index_urls", { project_id, urls, idempotency_key });
      expect(h.client.inspectSearchIndexUrls).toHaveBeenLastCalledWith(
        project_id,
        { urls },
        { idempotencyKey: idempotency_key },
      );
    }
  });

  it("enforces every sitemap and inspection bound with strict string inputs", () => {
    const sitemap = searchIndexSchemas.get_search_index_sitemap;
    for (const value of [undefined, "", "a".repeat(2049), 12, null]) {
      expect(sitemap.safeParse({ project_id, path: value }).success).toBe(false);
    }
    for (const value of ["a", "a".repeat(2048)]) {
      expect(sitemap.safeParse({ project_id, path: value }).success).toBe(true);
    }
    const inspect = searchIndexSchemas.inspect_search_index_urls;
    for (const value of [undefined, [], Array(11).fill("a"), [""], ["a".repeat(2049)], [1]]) {
      expect(inspect.safeParse({ project_id, urls: value }).success).toBe(false);
    }
    for (const value of [["a"], Array(10).fill("a".repeat(2048))]) {
      expect(inspect.safeParse({ project_id, urls: value }).success).toBe(true);
    }
    expect(inspect.safeParse({ project_id, urls, idempotency_key: 1 }).success).toBe(false);
    for (const idempotency_key of ["", "a".repeat(201)]) {
      expect(inspect.safeParse({ project_id, urls, idempotency_key }).success).toBe(false);
    }
    for (const idempotency_key of ["a", "a".repeat(200)]) {
      expect(inspect.safeParse({ project_id, urls, idempotency_key }).success).toBe(true);
    }
  });

  it("filters writes from read-only sessions and annotates all tools", () => {
    const h = harness(true);
    for (const entry of contract) {
      expect(h.configs.has(entry.name)).toBe(entry.annotations?.readOnlyHint);
      expect(harness().configs.get(entry.name)?.annotations).toEqual(entry.annotations);
    }
    expect([...harness().configs.keys()]).toEqual([
      "get_session_profile",
      ...cases.map(({ name }) => name),
      "get_page_indexing_report",
      "list_page_indexing_urls",
      "get_page_indexing_settings",
      "update_page_indexing_settings",
    ]);
  });

  it("publishes the full closed schema, descriptions and titles through tools/list", async () => {
    const server = createBisibilityMcpServer({
      client: {} as BisibilityClient,
      toolsets: ["page-indexing"],
      readOnly: false,
    });
    const client = new Client({ name: "search-index-contract", version: "1" });
    const [a, b] = InMemoryTransport.createLinkedPair();
    try {
      await server.connect(a);
      await client.connect(b);
      const listed = (await client.listTools()).tools;
      for (const expected of contract) {
        const actual = listed.find(({ name }) => name === expected.name);
        expect(actual).toMatchObject(expected);
        expect(actual?.inputSchema).toEqual(expected.inputSchema);
      }
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("uses encoded sitemap paths and header-only idempotency through the real SDK", async () => {
    const requests: Array<{ url: URL; init?: RequestInit }> = [];
    const sdk = new BisibilityClient({
      apiKey: "bsb_key_test_search_index",
      baseUrl: "https://api.example.com/api/v1",
      maxRetries: 0,
      fetch: async (input, init) => {
        const url = new URL(String(input));
        if (url.pathname.endsWith("/capabilities")) {
          return Response.json({ data: [], apiVersions: ["v1"] });
        }
        requests.push({ url, ...(init ? { init } : {}) });
        return Response.json(cases[requests.length - 1]?.response);
      },
    });
    const server = createBisibilityMcpServer({ client: sdk, toolsets: ["page-indexing"] });
    const client = new Client({ name: "search-index-transport", version: "1" });
    const [a, b] = InMemoryTransport.createLinkedPair();
    try {
      await server.connect(a);
      await client.connect(b);
      for (const entry of cases) {
        const result = await client.callTool({
          name: entry.name,
          arguments: {
            ...entry.input,
            ...(entry.name === "inspect_search_index_urls" ? { idempotency_key: "retry-2" } : {}),
          },
        });
        expect(result.isError, JSON.stringify(result)).not.toBe(true);
        expect(result.structuredContent).toEqual(entry.response);
      }
      expect(requests.map(({ url }) => url.pathname)).toEqual([
        `/api/v1/projects/${project_id}/search-index/sitemaps`,
        `/api/v1/projects/${project_id}/search-index/sitemaps/${encodeURIComponent(path)}`,
        `/api/v1/projects/${project_id}/search-index/inspections`,
      ]);
      const inspection = requests[2]?.init;
      expect(inspection?.method).toBe("POST");
      expect(new Headers(inspection?.headers).get("Idempotency-Key")).toBe("retry-2");
      expect(JSON.parse(String(inspection?.body))).toEqual({ urls });
    } finally {
      await client.close();
      await server.close();
    }
  });
});

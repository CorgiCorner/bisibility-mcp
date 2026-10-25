import { readFileSync } from "node:fs";
import { BisibilityClient } from "@bisibility/sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { CallToolResult, Tool } from "@modelcontextprotocol/sdk/types.js";
import { describe, expect, it, vi } from "vitest";
import { createBisibilityMcpServer } from "../src/index.js";
import { pageIndexingSchemas } from "../src/page-indexing-schemas.js";
import { type BisibilityToolClient, registerBisibilityTools } from "../src/tools.js";
import { publicId } from "./fixtures.js";

const contract = JSON.parse(
  readFileSync("test/fixtures/page-indexing-contract.json", "utf8"),
) as Tool[];
const fixture = JSON.parse(readFileSync("test/fixtures/page-indexing-transport.json", "utf8")) as {
  report: Record<string, unknown>;
  settings: Record<string, unknown>;
  urls: Record<string, unknown>;
};
const project_id = publicId("prj");
const filters = {
  group: "not_indexed",
  coverage_state: "Not found (404)",
  sitemap: "https://example.com/sitemap.xml",
  source: "manual",
  search: "/blog",
  changed_since: "2026-10-24T12:00:00.000Z",
  cursor: "opaque-cursor",
  limit: 100,
  history: "true",
} as const;
const mappedFilters = {
  group: "not_indexed",
  coverageState: "Not found (404)",
  sitemap: filters.sitemap,
  source: "manual",
  search: "/blog",
  changedSince: filters.changed_since,
  cursor: "opaque-cursor",
  limit: 100,
  history: "true",
};
const cases = [
  {
    name: "get_page_indexing_report",
    method: "getPageIndexingReport",
    input: { project_id },
    args: [project_id],
    response: fixture.report,
  },
  {
    name: "list_page_indexing_urls",
    method: "listPageIndexingUrls",
    input: { project_id, ...filters },
    args: [project_id, mappedFilters],
    response: fixture.urls,
  },
  {
    name: "get_page_indexing_settings",
    method: "getPageIndexingSettings",
    input: { project_id },
    args: [project_id],
    response: fixture.settings,
  },
  {
    name: "update_page_indexing_settings",
    method: "updatePageIndexingSettings",
    input: { project_id, budget_mode: "fixed", inspection_daily_limit: 0 },
    args: [project_id, { budget_mode: "fixed", inspection_daily_limit: 0 }, {}],
    response: fixture.settings,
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

describe("stored Page indexing tools", () => {
  for (const entry of cases) {
    it(`${entry.name} maps SDK arguments and preserves the full stored response`, async () => {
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
        Object.assign(new Error("Search Console connection missing"), { status: 404 }),
      );
      const result = await h.call(entry.name, entry.input);
      expect(result.isError).toBe(true);
      expect(result.structuredContent).toMatchObject({
        error: { message: "Search Console connection missing", status: 404 },
      });
    });

    it(`${entry.name} enforces every advertised constraint, required input and strict object`, () => {
      const schema = pageIndexingSchemas[entry.name];
      const advertised = contract.find(({ name }) => name === entry.name)?.inputSchema;
      if (!advertised) throw new Error("Missing schema fixture");
      const parse = (input: unknown) => schema.safeParse(input).success;
      expect(parse({})).toBe(false);
      expect(parse({ project_id })).toBe(true);
      expect(parse({ project_id, extra: true })).toBe(false);
      for (const [name, raw] of Object.entries(advertised.properties ?? {})) {
        const property = raw as {
          type: string;
          enum?: string[];
          maximum?: number;
          minimum?: number;
          maxLength?: number;
          minLength?: number;
          pattern?: string;
          default?: unknown;
        };
        const field = (value: unknown) => ({ project_id, [name]: value });
        expect(parse(field(null)), name).toBe(false);
        expect(parse(field(property.type === "string" ? 1 : "1")), name).toBe(false);
        if (property.enum) {
          for (const value of property.enum) expect(parse(field(value)), name).toBe(true);
          expect(parse(field("unknown")), name).toBe(false);
          expect(parse(field("")), name).toBe(false);
        }
        if (property.pattern) {
          for (const value of [
            "prj_bad",
            publicId("kw"),
            "prj_ABCDEFGHIJKLMNOPQRSTUVWX",
            `${project_id}x`,
          ]) {
            expect(parse(field(value)), name).toBe(false);
          }
          expect(parse(field(project_id)), name).toBe(true);
        }
        if (property.maxLength !== undefined) {
          expect(parse(field("")), name).toBe((property.minLength ?? 0) === 0);
          expect(parse(field("a".repeat(property.maxLength))), name).toBe(true);
          expect(parse(field("a".repeat(property.maxLength + 1))), name).toBe(false);
        }
        if (property.minimum !== undefined && property.maximum !== undefined) {
          for (const value of [property.minimum, property.maximum]) {
            expect(parse(field(value)), name).toBe(true);
          }
          for (const value of [
            property.minimum - 1,
            property.maximum + 1,
            1.5,
            Number.NaN,
            Number.POSITIVE_INFINITY,
          ]) {
            expect(parse(field(value)), name).toBe(false);
          }
        }
        if (property.default !== undefined) {
          expect(schema.parse({ project_id })).toHaveProperty(name, property.default);
        }
      }
    });

    it(`${entry.name} rejects invalid inputs before SDK work`, async () => {
      const h = harness();
      for (const input of [
        {},
        { ...entry.input, extra: true },
        { ...entry.input, project_id: "bad" },
      ]) {
        expect((await h.call(entry.name, input)).isError).toBe(true);
      }
      expect(h.client[entry.method]).not.toHaveBeenCalled();
    });
  }

  it("validates changed_since date-times before SDK work", async () => {
    const h = harness();
    const schema = pageIndexingSchemas.list_page_indexing_urls;
    for (const changed_since of [
      filters.changed_since,
      "2026-10-24T12:00:00Z",
      "2026-10-24T14:00:00+02:00",
      "2026-10-24T07:00:00.123456-05:00",
    ]) {
      expect(schema.safeParse({ project_id, changed_since }).success).toBe(true);
      await h.call("list_page_indexing_urls", { project_id, changed_since });
      expect(h.client.listPageIndexingUrls).toHaveBeenLastCalledWith(project_id, {
        limit: 50,
        history: "false",
        changedSince: changed_since,
      });
    }
    h.client.listPageIndexingUrls?.mockClear();
    for (const changed_since of [
      "not-a-date",
      "",
      "2026-10-24",
      "2026-02-30T12:00:00Z",
      "2026-10-24T12:00:00",
      "2026-10-24T12:00Z",
      "2026-10-24T25:00:00Z",
    ]) {
      expect(schema.safeParse({ project_id, changed_since }).success).toBe(false);
      expect((await h.call("list_page_indexing_urls", { project_id, changed_since })).isError).toBe(
        true,
      );
    }
    expect(h.client.listPageIndexingUrls).not.toHaveBeenCalled();
  });

  it("maps URL defaults and false history without widening the input type", async () => {
    const h = harness();
    await h.call("list_page_indexing_urls", { project_id });
    expect(h.client.listPageIndexingUrls).toHaveBeenLastCalledWith(project_id, {
      limit: 50,
      history: "false",
    });
    await h.call("list_page_indexing_urls", { project_id, history: "false", limit: 1 });
    expect(h.client.listPageIndexingUrls).toHaveBeenLastCalledWith(project_id, {
      limit: 1,
      history: "false",
    });
    expect((await h.call("list_page_indexing_urls", { project_id, history: true })).isError).toBe(
      true,
    );
  });

  it("passes settings-only patches, zero allowance and header-only idempotency", async () => {
    const h = harness();
    for (const input of [{ budget_mode: "off" }, { inspection_daily_limit: 0 }, {}]) {
      await h.call("update_page_indexing_settings", {
        project_id,
        ...input,
        idempotency_key: "settings-1",
      });
      expect(h.client.updatePageIndexingSettings).toHaveBeenLastCalledWith(project_id, input, {
        idempotencyKey: "settings-1",
      });
    }
    const settings = pageIndexingSchemas.update_page_indexing_settings;
    for (const idempotency_key of ["", "a".repeat(201)]) {
      expect(settings.safeParse({ project_id, idempotency_key }).success).toBe(false);
    }
    for (const idempotency_key of ["a", "a".repeat(200)]) {
      expect(settings.safeParse({ project_id, idempotency_key }).success).toBe(true);
    }
    await h.call("update_page_indexing_settings", { project_id, idempotency_key: " settings-1 " });
    expect(h.client.updatePageIndexingSettings).toHaveBeenLastCalledWith(
      project_id,
      {},
      {
        idempotencyKey: " settings-1 ",
      },
    );
  });

  it("keeps stored reads visible and excludes settings writes in read-only sessions", () => {
    for (const entry of contract) {
      expect(harness(true).configs.has(entry.name)).toBe(entry.annotations?.readOnlyHint);
      expect(harness().configs.get(entry.name)?.annotations).toEqual(entry.annotations);
    }
  });

  it("advertises exact closed schemas and human titles through tools/list", async () => {
    const server = createBisibilityMcpServer({
      client: {} as BisibilityClient,
      toolsets: ["page-indexing"],
    });
    const client = new Client({ name: "page-indexing-contract", version: "1" });
    const [a, b] = InMemoryTransport.createLinkedPair();
    try {
      await server.connect(a);
      await client.connect(b);
      const listed = (await client.listTools()).tools;
      expect(listed).toHaveLength(8);
      for (const expected of contract) {
        const actual = listed.find(({ name }) => name === expected.name);
        expect(actual).toMatchObject(expected);
        expect(actual?.inputSchema).toEqual(expected.inputSchema);
        expect(Object.keys(actual?.inputSchema.properties ?? {})).toEqual(
          Object.keys(expected.inputSchema.properties ?? {}),
        );
      }
      // Contract snapshots compare serialized schemas, so key order matters here.
      type Listed = {
        name: string;
        inputSchema: { properties?: Record<string, unknown> | undefined };
      };
      const changedSince = (tools: Listed[]) =>
        JSON.stringify(
          tools.find(({ name }) => name === "list_page_indexing_urls")?.inputSchema.properties
            ?.changed_since,
        );
      expect(changedSince(listed)).toBe(changedSince(contract));
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("serializes stored filters, defaults and PATCH idempotency through the real SDK", async () => {
    const requests: Array<{ url: URL; init?: RequestInit }> = [];
    const sdk = new BisibilityClient({
      apiKey: "bsb_key_test_page_indexing",
      baseUrl: "https://api.example.com/api/v1",
      maxRetries: 0,
      fetch: async (input, init) => {
        const url = new URL(String(input));
        if (url.pathname.endsWith("/capabilities"))
          return Response.json({ data: [], apiVersions: ["v1"] });
        requests.push({ url, ...(init ? { init } : {}) });
        const response = url.pathname.endsWith("/report")
          ? fixture.report
          : url.pathname.endsWith("/urls")
            ? fixture.urls
            : fixture.settings;
        return Response.json(response);
      },
    });
    const server = createBisibilityMcpServer({ client: sdk, toolsets: ["page-indexing"] });
    const client = new Client({ name: "page-indexing-transport", version: "1" });
    const [a, b] = InMemoryTransport.createLinkedPair();
    try {
      await server.connect(a);
      await client.connect(b);
      for (const entry of cases) {
        const result = await client.callTool({
          name: entry.name,
          arguments: {
            ...entry.input,
            ...(entry.name === "update_page_indexing_settings"
              ? { idempotency_key: "settings-2" }
              : {}),
          },
        });
        expect(result.isError, JSON.stringify(result)).not.toBe(true);
        expect(result.structuredContent).toEqual(entry.response);
      }
      expect(requests.map(({ url }) => url.pathname)).toEqual([
        `/api/v1/projects/${project_id}/search-index/report`,
        `/api/v1/projects/${project_id}/search-index/urls`,
        `/api/v1/projects/${project_id}/search-index/settings`,
        `/api/v1/projects/${project_id}/search-index/settings`,
      ]);
      expect(Object.fromEntries(requests[1]?.url.searchParams ?? [])).toEqual({
        ...filters,
        limit: "100",
      });
      expect(requests[3]?.init?.method).toBe("PATCH");
      expect(new Headers(requests[3]?.init?.headers).get("Idempotency-Key")).toBe("settings-2");
      expect(JSON.parse(String(requests[3]?.init?.body))).toEqual({
        budget_mode: "fixed",
        inspection_daily_limit: 0,
      });
      const beforeInvalid = requests.length;
      const invalid = await client.callTool({
        name: "list_page_indexing_urls",
        arguments: { project_id, changed_since: "not-a-date" },
      });
      expect(invalid.isError).toBe(true);
      expect(requests).toHaveLength(beforeInvalid);
      const minimal = await client.callTool({
        name: "list_page_indexing_urls",
        arguments: { project_id },
      });
      expect(minimal.isError).not.toBe(true);
      expect(Object.fromEntries(requests[4]?.url.searchParams ?? [])).toEqual({
        limit: "50",
        history: "false",
      });
    } finally {
      await client.close();
      await server.close();
    }
  });
});

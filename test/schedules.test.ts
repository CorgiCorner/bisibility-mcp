import { BisibilityClient } from "@bisibility/sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it } from "vitest";
import { createBisibilityMcpServer } from "../src/index.js";
import { keyword as keywordResource, listResponse, publicId } from "./fixtures.js";

const project_id = publicId("prj");
const rank = publicId("sch");
const ai = "ais_abcdefghijklmnopqrstuvwx";
const local = "lmn_abcdefghijklmnopqrstuvwx";
const sync = "dsy_abcdefghijklmnopqrstuvwx";
const keyword = publicId("kw");
const projectPath = `/api/v1/projects/${project_id}`;
const schedulesPath = `${projectPath}/schedules`;
const review = {
  preview_token: "review-token",
  expected_revision: "123",
  window_start: "2026-11-01T00:00:00Z",
};
const forecast = {
  ...review,
  requires_review: true,
  cost_before_cents: 100,
  cost_after_cents: 200,
  review_reasons: ["cost_increase"],
  capacity: null,
};
const configuration = {
  prompt_ids: ["aip_abcdefghijklmnopqrstuvwx"],
  configurations: [
    {
      provider: "dataforseo",
      endpoint: "consumer_scrape",
      source: "consumer_scrape",
      engine: "chat_gpt",
      model: null,
      parameters: { language: "en" },
    },
  ],
  credential_connection_id: publicId("conn"),
  credential_version: "v1",
  budget_revision: "b1",
  consent_revision: "c1",
  deadline: "2026-11-18T10:00:00Z",
  payment_scope: "recurring",
  payment_recurrence: { cron: "0 8 * * 1", timezone: "Etc/UTC" },
  accepted_payment: { quote_token: "quote" },
};
const rankCreate = {
  kind: "rank",
  name: "Weekly",
  cadence: { frequency: "weekly", timezone: "Etc/UTC" },
  settings: { provider_policy: null, serp_depth: 20 },
  state: "active",
};
const aiCreate = {
  kind: "ai",
  name: "AI cadence",
  cadence: { cron_expression: "0 8 * * 1", timezone: "Etc/UTC" },
  settings: { configuration, consent: true },
  state: "paused",
};
function scheduleResource(id: string, kind = "rank") {
  return {
    id,
    kind,
    group: "tracking",
    actions: ["read"],
    name: "Weekly ranks",
    state: "active",
    state_reason: null,
    last_run_at: null,
    last_run_status: null,
    cadence: {
      frequency: "weekly",
      cron_expression: null,
      time_of_day: null,
      timezone: "UTC",
      jitter_minutes: null,
    },
    target: { type: "project", domain: "example.org" },
    settings: {},
    limits: {},
    next_run_at: null,
    monthly_cost_estimate_cents: 100,
    target_summary: {},
  };
}
const legacyPromptSchedule = {
  id: ai,
  name: "Weekly prompts",
  cron: "0 8 * * 1",
  timezone: "UTC",
  enabled: false,
  configuration: { prompt_ids: configuration.prompt_ids, configurations: [] },
  archived_at: null,
  created_at: review.window_start,
  updated_at: review.window_start,
};
const cleanup: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const close of cleanup.splice(0)) await close();
});

async function harness(
  respond: (url: URL, body: unknown) => Response = () => Response.json({ data: {} }),
  readOnly = false,
) {
  const requests: Array<{
    path: string;
    query: string;
    body: unknown;
    method: string | undefined;
    headers: Headers;
  }> = [];
  const sdk = new BisibilityClient({
    apiKey: "bsb_key_test_schedules",
    baseUrl: "https://api.example.com/api/v1",
    maxRetries: 0,
    fetch: async (url, init) => {
      const parsed = new URL(String(url));
      if (parsed.pathname.endsWith("/capabilities"))
        return Response.json({ data: [], apiVersions: ["v1"] });
      const body: unknown = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({
        path: parsed.pathname,
        query: parsed.search,
        method: init?.method,
        body,
        headers: new Headers(init?.headers),
      });
      return respond(parsed, body);
    },
  });
  const server = createBisibilityMcpServer({ client: sdk, readOnly });
  const client = new Client({ name: "schedules-test", version: "1" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(a);
  await client.connect(b);
  cleanup.push(async () => {
    await client.close();
    await server.close();
  });
  const call = (name: string, args: Record<string, unknown> = {}) =>
    client.callTool({ name, arguments: { project_id, ...args } });
  const preview = (operation: string, args: Record<string, unknown>) =>
    call("preview_schedule_change", { operation, arguments: args });
  return { client, requests, call, preview };
}

function problem(status: number, code: string, details?: Record<string, unknown>) {
  return Response.json(
    { status, code, title: "Schedule error", detail: `API detail for ${code}`, details },
    {
      status,
      headers: { "content-type": "application/problem+json" },
    },
  );
}

describe("unified schedule tools", () => {
  it("advertises exact names, read and destructive hints, closed schemas and deprecated replacements", async () => {
    const { client } = await harness();
    const { tools } = await client.listTools();
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    const readNames = ["list_schedules", "get_schedule", "preview_schedule_change"];
    const writeNames = ["create_schedule", "update_schedule", "set_keyword_schedule"];
    for (const name of [...readNames, ...writeNames]) {
      expect(byName.get(name)).toMatchObject({
        annotations: {
          readOnlyHint: readNames.includes(name),
          destructiveHint: name === "update_schedule",
          openWorldHint: false,
        },
        inputSchema: { type: "object", additionalProperties: false },
      });
    }
    expect(byName.get("list_schedules")?.inputSchema).toMatchObject({
      required: ["project_id"],
      properties: {
        limit: { minimum: 1, maximum: 200 },
        kind: {
          enum: [
            "rank",
            "local_monitor",
            "ai",
            "domain_rating",
            "search_console_import",
            "page_indexing",
            "sitemap_fetch",
          ],
        },
      },
    });
    expect(byName.get("get_schedule")?.inputSchema).toMatchObject({
      required: ["project_id", "schedule_id"],
      properties: { schedule_id: { pattern: "^(sch|ais|lmn|dsy)_[a-z][a-z0-9]{23}$" } },
    });
    expect(byName.get("preview_schedule_change")?.inputSchema).toMatchObject({
      required: ["project_id", "operation", "arguments"],
      properties: { arguments: { type: "object" } },
    });
    expect(byName.get("create_schedule")?.inputSchema).toMatchObject({
      required: ["project_id", "kind", "name", "cadence"],
      properties: {
        review: {
          required: ["preview_token", "expected_revision", "window_start"],
          additionalProperties: false,
        },
      },
    });
    expect(byName.get("update_schedule")?.inputSchema.properties).not.toHaveProperty(
      "expected_version",
    );
    expect(byName.get("add_keywords")?.inputSchema.properties).toHaveProperty("schedule_id");
    const aliases = {
      list_prompt_tracker_schedules: "list_schedules",
      create_prompt_tracker_schedule: "create_schedule",
      update_prompt_tracker_schedule: "update_schedule",
      archive_prompt_tracker_schedule: "update_schedule",
      enable_sitemap_monitor: "update_schedule",
      disable_sitemap_monitor: "update_schedule",
    };
    for (const [alias, replacement] of Object.entries(aliases)) {
      expect(byName.get(alias)).toMatchObject({
        _meta: { deprecated: true, replacement },
        description: expect.stringContaining(`Deprecated. Use ${replacement}`),
      });
    }
    const readOnly = await harness(undefined, true);
    const readOnlyNames = (await readOnly.client.listTools()).tools.map(({ name }) => name);
    expect(readOnlyNames).toEqual(expect.arrayContaining(readNames));
    for (const name of writeNames) expect(readOnlyNames).not.toContain(name);
  });

  it("preserves list pages and reads every public schedule ID", async () => {
    const { call, requests } = await harness((url) =>
      url.pathname === schedulesPath
        ? Response.json(listResponse([scheduleResource(rank)], "opaque+/="))
        : Response.json(scheduleResource(url.pathname.split("/").at(-1) ?? "")),
    );
    const page = await call("list_schedules", {
      cursor: "first+page",
      kind: "rank",
      state: "paused",
      limit: 2,
    });
    expect(page.structuredContent).toEqual(listResponse([scheduleResource(rank)], "opaque+/="));
    expect(Object.fromEntries(new URLSearchParams(requests[0]?.query))).toEqual({
      cursor: "first+page",
      kind: "rank",
      state: "paused",
      limit: "2",
    });
    for (const id of [rank, ai, local, sync]) {
      expect((await call("get_schedule", { schedule_id: id })).structuredContent).toEqual(
        scheduleResource(id),
      );
      expect(requests.at(-1)).toMatchObject({ path: `${schedulesPath}/${id}`, method: "GET" });
    }
  });

  const scheduleChanges = [
    [
      "create_schedule",
      rankCreate,
      {
        kind: "rank",
        name: rankCreate.name,
        cadence: rankCreate.cadence,
        settings: rankCreate.settings,
      },
      undefined,
    ],
    [
      "create_schedule",
      aiCreate,
      {
        kind: "ai",
        name: aiCreate.name,
        cron: "0 8 * * 1",
        timezone: "Etc/UTC",
        enabled: false,
        configuration,
        consent: true,
      },
      undefined,
    ],
    [
      "create_schedule",
      { kind: "rank", name: "Daily", cadence: { frequency: "daily" } },
      { kind: "rank", name: "Daily", cadence: { frequency: "daily" } },
      undefined,
    ],
    [
      "create_schedule",
      { ...aiCreate, state: undefined },
      {
        kind: "ai",
        name: aiCreate.name,
        cron: "0 8 * * 1",
        timezone: "Etc/UTC",
        configuration,
        consent: true,
      },
      undefined,
    ],
    [
      "update_schedule",
      { schedule_id: rank, cadence: { timezone: null }, name: "New", state: "paused" },
      { kind: "rank", cadence: { timezone: null }, name: "New", state: "paused" },
      rank,
    ],
    [
      "update_schedule",
      { schedule_id: ai, state: "active", settings: { configuration, consent: true } },
      { kind: "ai", state: "active", configuration, consent: true },
      ai,
    ],
    ["update_schedule", { schedule_id: ai, name: "New" }, { kind: "ai", name: "New" }, ai],
    ["update_schedule", { schedule_id: local, state: "archived" }, { state: "archived" }, local],
    ["update_schedule", { schedule_id: sync, state: "paused" }, { state: "paused" }, sync],
  ] as const;

  it.each(scheduleChanges)(
    "maps %s preview and write to the same change (%j)",
    async (operation, fields, body, id) => {
      const { call, preview, requests } = await harness((url) =>
        Response.json(url.pathname.endsWith("/preview") ? forecast : scheduleResource(id ?? rank)),
      );
      const draft = await preview(operation, fields);
      expect(draft.structuredContent).toEqual(forecast);
      expect(requests).toHaveLength(1);
      expect(requests[0]).toMatchObject({
        path: `${schedulesPath}/preview`,
        method: "POST",
        body: id
          ? { operation: "update", schedule_id: id, schedule: body }
          : { operation: "create", schedule: body },
      });
      expect(requests[0]?.headers.get("Idempotency-Key")).toBeNull();
      const written = await call(operation, {
        ...fields,
        review,
        idempotency_key: "schedule-write",
      });
      expect(written.structuredContent).toEqual(scheduleResource(id ?? rank));
      expect(requests).toHaveLength(2);
      expect(requests[1]).toMatchObject({
        path: id ? `${schedulesPath}/${id}` : schedulesPath,
        method: id ? "PATCH" : "POST",
        body: { ...body, review },
      });
      expect(requests[1]?.headers.get("Idempotency-Key")).toBe("schedule-write");
    },
  );

  it.each([rank, null])("previews and assigns keyword membership with %s", async (schedule_id) => {
    const fields = { schedule_id, keyword_ids: [keyword] };
    const data = {
      operation: "set_schedule",
      results: [{ keyword_id: keyword, status: "updated" }],
    };
    const { call, preview, requests } = await harness((url) =>
      Response.json(url.pathname.endsWith("/preview") ? forecast : data),
    );
    await preview("set_keyword_schedule", fields);
    expect(requests[0]?.body).toEqual({ operation: "set_schedule", ...fields });
    const result = await call("set_keyword_schedule", {
      ...fields,
      idempotency_key: "assignment",
      review,
    });
    expect(result.structuredContent).toEqual(data);
    expect(requests[1]).toMatchObject({
      path: "/api/v1/keywords/bulk",
      body: { operation: "set_schedule", ...fields, review },
    });
    expect(requests[1]?.headers.get("X-Bisibility-Project")).toBe(project_id);
    expect(requests[1]?.headers.get("Idempotency-Key")).toBe("assignment");
  });

  it("uses the same scheduled keyword batch and defaults for preview and add", async () => {
    const created = {
      created: 1,
      skipped: 0,
      results: [{ keyword: keywordResource(), status: "created" }],
    };
    const { call, preview, requests } = await harness((url) =>
      Response.json(url.pathname.endsWith("/preview") ? forecast : created),
    );
    const fields = {
      schedule_id: rank,
      tags: ["default"],
      keywords: ["seo", { keyword: "rank", tags: ["override"] }],
    };
    const body = {
      schedule_id: rank,
      keywords: [
        { keyword: "seo", tags: ["default"] },
        { keyword: "rank", tags: ["override"] },
      ],
    };
    expect((await preview("add_keywords", fields)).structuredContent).toEqual(forecast);
    expect(
      (await call("add_keywords", { ...fields, review, idempotency_key: "add" })).structuredContent,
    ).toEqual(created);
    expect(requests[0]?.body).toEqual({ operation: "create_keywords", keywords: body });
    expect(requests[1]).toMatchObject({
      path: `${projectPath}/keywords`,
      body: { ...body, review },
    });
    expect(requests[1]?.headers.get("Idempotency-Key")).toBe("add");
  });

  it.each([
    [428, "schedule_review_required", undefined, "BisibilityScheduleReviewRequiredError"],
    [
      409,
      "schedule_review_stale",
      { reason: "revision_changed" },
      "BisibilityScheduleConflictError",
    ],
    [409, "data_sync_connection_required", undefined, "BisibilityScheduleConflictError"],
    [409, "schedule_local_conflict", undefined, "BisibilityScheduleConflictError"],
  ])(
    "preserves %s %s as a readable typed error without confirming or retrying",
    async (status, code, details, name) => {
      const { call, requests } = await harness(() => problem(status, code, details));
      const response = await call("update_schedule", { schedule_id: rank, state: "active" });
      expect(response.isError).toBe(true);
      expect(response.structuredContent).toMatchObject({
        error: {
          status,
          code,
          name,
          message: `API detail for ${code}`,
          ...(details && { details }),
        },
      });
      expect(response.content).toEqual([
        expect.objectContaining({ text: expect.stringContaining(code) }),
      ]);
      expect(requests).toHaveLength(1);
      expect(requests[0]?.body).toEqual({ state: "active" });
    },
  );

  it.each([
    ["get_schedule", { schedule_id: "sync:project:sitemap" }],
    ["update_schedule", { schedule_id: rank }],
    ["update_schedule", { schedule_id: rank, state: "archived", name: "Unexpected edit" }],
    ["update_schedule", { schedule_id: rank, settings: { consent: false } }],
    ["update_schedule", { schedule_id: rank, settings: { serp_depth: 42 } }],
    ["update_schedule", { schedule_id: ai, cadence: { frequency: "weekly" } }],
    ["update_schedule", { schedule_id: ai, cadence: { timezone: null } }],
    ["update_schedule", { schedule_id: local, state: "active" }],
    ["update_schedule", { schedule_id: local, state: "paused", expected_version: 1 }],
    ["update_schedule", { schedule_id: local, name: "New" }],
    ["update_schedule", { schedule_id: sync, state: "archived" }],
    ["update_schedule", { schedule_id: sync, name: "New" }],
    ["create_schedule", { ...aiCreate, kind: "page_indexing" }],
    ["create_schedule", { ...rankCreate, state: "archived" }],
    ["create_schedule", { ...rankCreate, state: "paused" }],
    ["create_schedule", { ...rankCreate, cadence: {} }],
    ["create_schedule", { ...aiCreate, settings: {} }],
    ["set_keyword_schedule", { schedule_id: ai, keyword_ids: [keyword] }],
    [
      "set_keyword_schedule",
      { schedule_id: rank, keyword_ids: [keyword], review: { preview_token: "partial" } },
    ],
    [
      "set_keyword_schedule",
      { schedule_id: rank, keyword_ids: [keyword], review: { ...review, consent_summary: {} } },
    ],
    [
      "add_keywords",
      {
        schedule_id: rank,
        keywords: ["seo"],
        schedule: { frequency: "weekly", cron_expression: null },
      },
    ],
    [
      "add_keywords",
      {
        schedule_id: rank,
        keywords: [{ keyword: "seo", schedule: { frequency: "weekly", cron_expression: null } }],
      },
    ],
    [
      "preview_schedule_change",
      { operation: "add_keywords", arguments: { keywords: ["missing schedule"] } },
    ],
    [
      "preview_schedule_change",
      {
        operation: "update_schedule",
        arguments: { schedule_id: rank, state: "active", idempotency_key: "write-only" },
      },
    ],
    [
      "preview_schedule_change",
      { operation: "create_schedule", arguments: { ...rankCreate, review } },
    ],
    ["preview_schedule_change", { operation: "create_schedule", arguments: [] }],
  ] as const)("rejects an invalid %s before transport (%j)", async (name, args) => {
    const { call, requests } = await harness();
    expect((await call(name, args)).isError).toBe(true);
    expect(requests).toEqual([]);
  });

  it("keeps the Prompt Tracker alias list and archive routes working", async () => {
    const { call, requests } = await harness((url) =>
      url.pathname.endsWith("/schedules")
        ? Response.json(listResponse([legacyPromptSchedule], "next"))
        : Response.json({ data: { ...legacyPromptSchedule, archived_at: review.window_start } }),
    );
    expect((await call("list_prompt_tracker_schedules", { limit: 3 })).structuredContent).toEqual(
      listResponse([legacyPromptSchedule], "next"),
    );
    expect(
      (await call("archive_prompt_tracker_schedule", { schedule_id: ai })).structuredContent,
    ).toEqual({ data: { ...legacyPromptSchedule, archived_at: review.window_start } });
    expect(requests).toMatchObject([
      { method: "GET", path: `${projectPath}/prompt-tracker/schedules`, query: "?limit=3" },
      { method: "DELETE", path: `${projectPath}/prompt-tracker/schedules/${ai}` },
    ]);
  });

  it("guards the sitemap alias project and the resolved sitemap schedule", async () => {
    const { call, requests } = await harness(() =>
      Response.json(listResponse([scheduleResource(rank)])),
    );
    expect(
      (await call("enable_sitemap_monitor", { monitor_id: publicId("prj", "b") })).isError,
    ).toBe(true);
    expect(requests).toEqual([]);
    expect((await call("disable_sitemap_monitor")).isError).toBe(true);
    expect(requests).toMatchObject([
      { method: "GET", path: schedulesPath, query: "?kind=sitemap_fetch" },
    ]);
  });

  it("passes user-supplied sitemap review through and retains the legacy response", async () => {
    const monitor = {
      id: project_id,
      project_id,
      latest_snapshot: null,
      enabled: true,
      status: "active",
      sitemap_url: "https://example.org/sitemap.xml",
    };
    const { call, requests } = await harness((url) => {
      if (url.pathname === schedulesPath)
        return Response.json(listResponse([scheduleResource(sync, "sitemap_fetch")]));
      if (url.pathname.endsWith("/sitemap-monitors")) return Response.json(listResponse([monitor]));
      return Response.json(scheduleResource(sync, "sitemap_fetch"));
    });
    expect(
      (await call("enable_sitemap_monitor", { review, idempotency_key: "sitemap" }))
        .structuredContent,
    ).toEqual(monitor);
    expect(requests[1]).toMatchObject({
      path: `${schedulesPath}/${sync}`,
      method: "PATCH",
      body: { state: "active", review },
    });
    expect(requests[1]?.headers.get("Idempotency-Key")).toBe("sitemap");
  });
});

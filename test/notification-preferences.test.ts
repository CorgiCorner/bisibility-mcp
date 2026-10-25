import { BisibilityClient } from "@bisibility/sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createBisibilityMcpServer } from "../src/index.js";
import { notificationPreferences, publicId } from "./fixtures.js";

const name = "update_notification_preferences";
const projectId = publicId("prj");
const warning = {
  code: "deprecated_field",
  field: "check_in_app",
  message:
    "check_in_app is read-only and ignored on writes. Use check_notification_setting instead.",
};

describe("notification preference contract", () => {
  let client: Client;
  let server: ReturnType<typeof createBisibilityMcpServer>;
  let requests: Array<{ url: URL; method: string | undefined; body: unknown }>;

  beforeEach(async () => {
    requests = [];
    const sdk = new BisibilityClient({
      apiKey: "bsb_key_test_notification_preferences",
      baseUrl: "https://api.example.com/api/v1",
      maxRetries: 0,
      fetch: async (input, init) => {
        const url = new URL(String(input));
        if (url.pathname.endsWith("/capabilities")) {
          return new Response(JSON.stringify({ data: [], apiVersions: ["v1"] }));
        }
        const body = JSON.parse(String(init?.body));
        requests.push({ url, method: init?.method, body });
        return new Response(
          JSON.stringify({
            ...notificationPreferences(),
            check_in_app: false,
            check_notification_setting: "none",
            check_notification_top_n: 10,
            check_notification_position_move: 5,
            provider_incident_in_app: body.provider_incident_in_app ?? true,
            ...(body.check_in_app !== undefined ? { warnings: [warning] } : {}),
          }),
        );
      },
    });
    server = createBisibilityMcpServer({ client: sdk, toolsets: ["notifications"] });
    client = new Client({ name: "notification-preferences-test", version: "1" });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    await client.connect(b);
  });

  afterEach(async () => {
    await client.close();
    await server.close();
  });

  it("discovers the summary inputs and read-only legacy compatibility field", async () => {
    const tool = (await client.listTools()).tools.find((tool) => tool.name === name);
    expect(tool?.description).toBe(
      "Update notification channels and check summary settings (all, important, none). check_in_app is deprecated and ignored on writes; the response includes warnings when it is sent. Does not create or change webhook endpoints.",
    );
    expect(tool?.inputSchema.properties).toMatchObject({
      check_in_app: {
        type: "boolean",
        deprecated: true,
        description:
          "Read-only compatibility value, ignored on writes. Use check_notification_setting; ignored writes return a warning.",
      },
      check_notification_setting: { type: "string", enum: ["all", "important", "none"] },
      check_notification_top_n: { type: "integer", minimum: 1, maximum: 100 },
      check_notification_position_move: { type: "integer", minimum: 1, maximum: 100 },
      provider_incident_in_app: { type: "boolean" },
    });
  });

  it("forwards all summary fields through the real SDK to the REST endpoint", async () => {
    const preferences = {
      check_notification_setting: "important",
      check_notification_top_n: 25,
      check_notification_position_move: 7,
      check_email: false,
    };
    const result = await client.callTool({
      name,
      arguments: { project_id: projectId, ...preferences },
    });
    expect(result.isError, JSON.stringify(result)).not.toBe(true);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.url.pathname).toBe(
      `/api/v1/projects/${projectId}/notification-preferences`,
    );
    expect(requests[0]?.method).toBe("PATCH");
    expect(requests[0]?.body).toEqual(preferences);
  });

  it.each([
    ["check_notification_setting", "all"],
    ["check_notification_setting", "important"],
    ["check_notification_setting", "none"],
    ["check_notification_top_n", 1],
    ["check_notification_top_n", 100],
    ["check_notification_position_move", 1],
    ["check_notification_position_move", 100],
    ["provider_incident_in_app", true],
    ["provider_incident_in_app", false],
  ])("accepts %s = %s as the only preference", async (field, value) => {
    const result = await client.callTool({
      name,
      arguments: { project_id: projectId, [field]: value },
    });
    expect(result.isError, JSON.stringify(result)).not.toBe(true);
    expect(requests.map((request) => request.body)).toEqual([{ [field]: value }]);
  });

  it.each([
    {},
    { check_notification_setting: "everything" },
    { check_notification_top_n: 0 },
    { check_notification_top_n: 101 },
    { check_notification_top_n: 1.5 },
    { check_notification_position_move: 0 },
    { check_notification_position_move: 101 },
    { check_notification_position_move: 1.5 },
  ])("rejects invalid preferences %j before REST dispatch", async (preferences) => {
    const result = await client.callTool({
      name,
      arguments: { project_id: projectId, ...preferences },
    });
    expect(result.isError).toBe(true);
    expect(requests).toHaveLength(0);
  });

  it.each([true, false])(
    "forwards legacy check_in_app = %s and surfaces warnings",
    async (value) => {
      const result = await client.callTool({
        name,
        arguments: { project_id: projectId, check_in_app: value },
      });
      expect(result.isError).not.toBe(true);
      expect(requests.map((request) => request.body)).toEqual([{ check_in_app: value }]);
      expect(result.structuredContent).toMatchObject({
        check_in_app: false,
        check_notification_setting: "none",
        warnings: [warning],
      });
      expect(result.content).toEqual([
        { type: "text", text: JSON.stringify(result.structuredContent, null, 2) },
      ]);
    },
  );
});

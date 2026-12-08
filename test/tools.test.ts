import { readFileSync } from "node:fs";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it, vi } from "vitest";
import * as z from "zod/v4";

import type {
  BisibilityMcpToolset,
  BisibilityToolClient,
  RegisterBisibilityToolsOptions,
} from "../src/index.js";
import {
  BISIBILITY_MCP_TOOLSETS,
  createBisibilityMcpServer,
  registerBisibilityTools,
} from "../src/index.js";
import {
  activeMigrationToken,
  alertRule,
  apiKey,
  backlinksEstimate,
  backlinksSnapshot,
  competitor,
  competitorListResponse,
  competitorSavedViewConfig,
  costEstimate,
  createdApiKey,
  dataResponse,
  issuedMigrationToken,
  keyword,
  keywordResearchEstimate,
  listResponse,
  migrationTokenListResponse,
  notificationPreferences,
  project,
  projectDefaults,
  provider,
  providerConnection,
  providerRate,
  publicId,
  rankCheck,
  savedView,
  savedViewConfig,
  signal,
  teamInvite,
  teamMember,
  triggeredAlert,
} from "./fixtures.js";

type ToolResult = {
  content: Array<{ text: string; type: "text" }>;
  isError?: boolean;
  structuredContent?: Record<string, unknown>;
};

type ToolHandler = (input?: unknown) => Promise<ToolResult>;

const expectedToolNames = [
  "get_session_profile",
  "get_health",
  "get_capabilities",
  "get_cloud_import_compatibility",
  "get_provider_rates",
  "get_cost_estimate",
  "get_me",
  "update_me",
  "list_projects",
  "create_project",
  "get_project",
  "search_locations",
  "update_project",
  "delete_project",
  "get_project_defaults",
  "preview_project_defaults",
  "update_project_defaults",
  "list_schedules",
  "get_schedule",
  "preview_schedule_change",
  "create_schedule",
  "update_schedule",
  "set_keyword_schedule",
  "list_keywords",
  "list_ranked_keyword_suggestions",
  "research_keywords",
  "estimate_keyword_research_cost",
  "analyze_backlinks",
  "estimate_backlinks_cost",
  "load_more_backlink_rows",
  "analyze_domain_overview",
  "estimate_domain_overview_cost",
  "load_domain_overview_history",
  "load_domain_overview_keywords",
  "load_domain_overview_pages",
  "get_keyword_metrics",
  "add_keywords",
  "get_keyword",
  "update_keyword",
  "set_keyword_target_url",
  "delete_keyword",
  "bulk_update_keywords",
  "run_rank_check",
  "get_rank_history",
  "export_rank_history",
  "list_local_monitor_runs",
  "get_local_monitor_run_results",
  "list_local_monitor_point_listings",
  "list_local_monitor_point_history",
  "export_local_monitor_run",
  "list_rank_check_runs",
  "get_rank_check_run",

  "list_sitemap_monitors",
  "enable_sitemap_monitor",
  "disable_sitemap_monitor",
  "get_rank_check_result",
  "create_signal",
  "list_signals",
  "list_traffic_snapshots",
  "list_search_performance_query_stats",
  "sync_project_traffic",
  "list_api_keys",
  "create_api_key",
  "revoke_api_key",
  "list_project_api_keys",
  "create_project_api_key",
  "list_personal_tokens",
  "create_personal_token",
  "revoke_personal_token",
  "list_webhooks",
  "create_webhook",
  "update_webhook",
  "delete_webhook",
  "list_alert_rules",
  "create_alert_rule",
  "update_alert_rule",
  "delete_alert_rule",
  "list_triggered_alerts",
  "mute_triggered_alert",
  "mark_project_alerts_read",
  "list_team_members",
  "list_team_invites",
  "create_team_invite",
  "revoke_team_invite",
  "resend_team_invite",
  "update_team_member_role",
  "remove_team_member",
  "list_providers",
  "connect_provider",
  "test_provider_connection",
  "update_provider_settings",
  "set_provider_enabled",
  "set_provider_priority",
  "set_primary_provider",
  "disconnect_provider",
  "list_saved_keywords",
  "create_saved_keywords",
  "delete_saved_keyword",
  "list_saved_views",
  "create_saved_view",
  "delete_saved_view",
  "list_competitors",
  "add_competitor",
  "remove_competitor",
  "get_notification_preferences",
  "update_notification_preferences",
  "list_migration_tokens",
  "mint_migration_token",
  "revoke_migration_token",
  "get_project_context",
  "update_project_context",
  "list_agent_reports",
  "create_agent_report",
  "get_agent_report",
  "analyze_brand_visibility",
  "get_ai_research_catalog",
  "compare_ai_prompts",
  "run_site_audit",
  "list_site_audits",
  "get_site_audit",
  "list_prompt_tracker_topics",
  "create_prompt_tracker_topic",
  "update_prompt_tracker_topic",
  "archive_prompt_tracker_topic",
  "list_prompt_tracker_prompts",
  "create_prompt_tracker_prompt",
  "update_prompt_tracker_prompt",
  "archive_prompt_tracker_prompt",
  "list_prompt_tracker_schedules",
  "create_prompt_tracker_schedule",
  "update_prompt_tracker_schedule",
  "archive_prompt_tracker_schedule",
  "preview_prompt_tracker_run",
  "create_prompt_tracker_run",
  "list_prompt_tracker_runs",
  "get_prompt_tracker_run",
  "list_prompt_tracker_samples",
  "cancel_prompt_tracker_run",
  "retry_prompt_tracker_run",
  "get_prompt_tracker_history",
  "get_prompt_tracker_trends",
  "export_prompt_tracker_evidence",
  "suggest_prompt_research_prompts",
  "accept_prompt_research_suggestions",
  "prompt_research_suggestions_preview",
  "prompt_research_suggestions_generate",
  "list_search_index_sitemaps",
  "get_search_index_sitemap",
  "inspect_search_index_urls",
  "get_page_indexing_report",
  "list_page_indexing_urls",
  "get_page_indexing_settings",
  "update_page_indexing_settings",
  "get_search_performance_totals",
];

function createClientMock() {
  const addKeywords = vi.fn();
  return {
    getPageIndexingReport: vi.fn(),
    listPageIndexingUrls: vi.fn(),
    getPageIndexingSettings: vi.fn(),
    updatePageIndexingSettings: vi.fn(),
    listSearchIndexSitemaps: vi.fn(),
    getSearchIndexSitemap: vi.fn(),
    inspectSearchIndexUrls: vi.fn(),
    listRankCheckRuns: vi.fn(),
    getRankCheckRun: vi.fn(),
    getProjectContext: vi.fn(),
    updateProjectContext: vi.fn(),
    listAgentReports: vi.fn(),
    createAgentReport: vi.fn(),
    getAgentReport: vi.fn(),
    analyzeBrandVisibility: vi.fn(),
    listPromptTrackerTopics: vi.fn(),
    createPromptTrackerTopic: vi.fn(),
    updatePromptTrackerTopic: vi.fn(),
    archivePromptTrackerTopic: vi.fn(),
    listPromptTrackerPrompts: vi.fn(),
    createPromptTrackerPrompt: vi.fn(),
    updatePromptTrackerPrompt: vi.fn(),
    archivePromptTrackerPrompt: vi.fn(),
    listPromptTrackerSchedules: vi.fn(),
    createPromptTrackerSchedule: vi.fn(),
    updatePromptTrackerSchedule: vi.fn(),
    archivePromptTrackerSchedule: vi.fn(),
    previewPromptTrackerRun: vi.fn(),
    createPromptTrackerRun: vi.fn(),
    listPromptTrackerRuns: vi.fn(),
    getPromptTrackerRun: vi.fn(),
    listPromptTrackerSamples: vi.fn(),
    cancelPromptTrackerRun: vi.fn(),
    retryPromptTrackerRun: vi.fn(),
    getPromptTrackerHistory: vi.fn(),
    getPromptTrackerTrends: vi.fn(),
    exportPromptTrackerEvidence: vi.fn(),
    suggestPromptResearchPrompts: vi.fn(),
    acceptPromptResearchSuggestions: vi.fn(),
    getAiResearchCatalog: vi.fn(),
    promptResearchSuggestionsPreview: vi.fn(),
    promptResearchSuggestionsGenerate: vi.fn(),
    compareAiPrompts: vi.fn(),
    runSiteAudit: vi.fn(),
    listSiteAudits: vi.fn(),
    getSiteAudit: vi.fn(),
    addCompetitor: vi.fn(),
    addKeywords,
    keywords: { add: addKeywords, setSchedule: vi.fn() },
    schedules: { list: vi.fn(), get: vi.fn(), preview: vi.fn(), create: vi.fn(), update: vi.fn() },
    analyzeBacklinks: vi.fn(),
    analyzeDomainOverview: vi.fn(),
    bulkUpdateKeywords: vi.fn(),
    connectProvider: vi.fn(),
    createAlertRule: vi.fn(),
    createApiKey: vi.fn(),
    createMyToken: vi.fn(),
    createProject: vi.fn(),
    createProjectApiKey: vi.fn(),
    createSavedKeywords: vi.fn(),
    createSavedView: vi.fn(),
    createSignal: vi.fn(),
    createTeamInvite: vi.fn(),
    createWebhook: vi.fn(),
    deleteAlertRule: vi.fn(),
    deleteKeyword: vi.fn(),
    deleteProject: vi.fn(),
    deleteSavedKeyword: vi.fn(),
    deleteSavedView: vi.fn(),
    deleteWebhook: vi.fn(),
    disconnectProvider: vi.fn(),
    exportRankHistory: vi.fn(),
    listLocalMonitorRuns: vi.fn(),
    getLocalMonitorRunResults: vi.fn(),
    listLocalMonitorPointListings: vi.fn(),
    listLocalMonitorPointHistory: vi.fn(),
    exportLocalMonitorRun: vi.fn(),

    getCapabilities: vi.fn(),
    getCloudImportCompatibility: vi.fn(),
    getCostEstimate: vi.fn(),
    getHealth: vi.fn(),
    getKeyword: vi.fn(),
    getKeywordMetrics: vi.fn(),
    getMe: vi.fn(),
    getNotificationPreferences: vi.fn(),
    getProject: vi.fn(),
    getProjectDefaults: vi.fn(),
    previewProjectDefaults: vi.fn(),
    getProviderRates: vi.fn(),
    getRankCheckResult: vi.fn(),
    listAlertRules: vi.fn(),
    listApiKeys: vi.fn(),
    listCompetitors: vi.fn(),
    listKeywords: vi.fn(),
    listMigrationTokens: vi.fn(),
    listMyTokens: vi.fn(),
    listProjectApiKeys: vi.fn(),
    listProjects: vi.fn(),
    listProviders: vi.fn(),
    listRankChecks: vi.fn(),
    listRankedKeywordSuggestions: vi.fn(),
    listSavedKeywords: vi.fn(),
    listSavedViews: vi.fn(),
    listSearchPerformanceQueryStats: vi.fn(),
    listSignals: vi.fn(),
    listSitemapMonitors: vi.fn(),
    listTeamInvites: vi.fn(),
    listTeamMembers: vi.fn(),
    listTrafficSnapshots: vi.fn(),
    listTriggeredAlerts: vi.fn(),
    listWebhooks: vi.fn(),
    loadDomainOverviewHistory: vi.fn(),
    loadDomainOverviewKeywords: vi.fn(),
    loadDomainOverviewPages: vi.fn(),
    loadMoreBacklinkRows: vi.fn(),
    markProjectAlertsRead: vi.fn(),
    mintMigrationToken: vi.fn(),
    muteTriggeredAlert: vi.fn(),
    removeCompetitor: vi.fn(),
    removeTeamMember: vi.fn(),
    researchKeywords: vi.fn(),
    resendTeamInvite: vi.fn(),
    revokeApiKey: vi.fn(),
    revokeMigrationToken: vi.fn(),
    revokeMyToken: vi.fn(),
    revokeTeamInvite: vi.fn(),
    runRankCheck: vi.fn(),
    searchLocations: vi.fn(),
    setKeywordTargetUrl: vi.fn(),
    setPrimaryProvider: vi.fn(),
    setProviderEnabled: vi.fn(),
    setProviderPriority: vi.fn(),
    syncProjectTraffic: vi.fn(),
    testProviderConnection: vi.fn(),
    updateAlertRule: vi.fn(),
    updateKeyword: vi.fn(),
    updateMe: vi.fn(),
    updateNotificationPreferences: vi.fn(),
    updateProject: vi.fn(),
    updateProjectDefaults: vi.fn(),
    updateProviderSettings: vi.fn(),
    updateSitemapMonitor: vi.fn(),
    updateTeamMemberRole: vi.fn(),
    updateWebhook: vi.fn(),
  };
}

function createToolHarness(
  options: Pick<RegisterBisibilityToolsOptions, "readOnly" | "toolsets"> = {},
) {
  const tools = new Map<string, ToolHandler>();
  const configs = new Map<
    string,
    {
      annotations: { destructiveHint: boolean; openWorldHint: boolean; readOnlyHint: boolean };
      description: string;
      inputSchema: object;
      title: string;
    }
  >();
  const server = {
    registerTool: vi.fn((name: string, config: never, handler: ToolHandler) => {
      configs.set(name, config);
      tools.set(name, handler);
    }),
  };
  const client = createClientMock();

  registerBisibilityTools(server as never, {
    client: client as unknown as BisibilityToolClient,
    ...options,
  });

  const callTool = async (name: string, input: unknown = {}) => {
    const handler = tools.get(name);
    if (!handler) {
      throw new Error(`Tool not registered: ${name}`);
    }

    return handler(input);
  };

  return { callTool, client, configs, server, tools };
}

function parsedContent(result: ToolResult) {
  return JSON.parse(result.content[0]?.text ?? "null") as unknown;
}

function readOnlyHintCount(configs: Map<string, { annotations: { readOnlyHint: boolean } }>) {
  return [...configs.values()].filter((config) => config.annotations.readOnlyHint).length;
}

function sessionClientNote(readOnlyCount: number, totalCount: number) {
  return `Clients that hide tools without readOnlyHint (for example connectors without a developer or write mode) show ${readOnlyCount} of ${totalCount} tools; a missing write tool is a client setting, not a token limit.`;
}

function missingRequiredDescriptions(schema: Record<string, unknown>, path: string): string[] {
  const properties =
    schema.properties && typeof schema.properties === "object"
      ? (schema.properties as Record<string, Record<string, unknown>>)
      : {};
  const missing = (Array.isArray(schema.required) ? schema.required : [])
    .filter((name): name is string => typeof name === "string")
    .filter((name) => typeof properties[name]?.description !== "string")
    .map((name) => `${path}.${name}`);

  for (const [name, property] of Object.entries(properties)) {
    missing.push(...missingRequiredDescriptions(property, `${path}.${name}`));
  }
  if (schema.items && typeof schema.items === "object") {
    missing.push(
      ...missingRequiredDescriptions(schema.items as Record<string, unknown>, `${path}[]`),
    );
  }
  for (const keyword of ["allOf", "anyOf", "oneOf"] as const) {
    const branches = schema[keyword];
    if (!Array.isArray(branches)) continue;
    for (const [index, branch] of branches.entries()) {
      if (branch && typeof branch === "object") {
        missing.push(
          ...missingRequiredDescriptions(
            branch as Record<string, unknown>,
            `${path}.${keyword}[${index}]`,
          ),
        );
      }
    }
  }
  return missing;
}

function advertisedJsonSchema(inputSchema: object) {
  const schema =
    inputSchema instanceof z.ZodObject ? inputSchema : z.object(inputSchema as z.ZodRawShape);
  return z.toJSONSchema(schema, { io: "input" }) as Record<string, unknown>;
}

describe("registerBisibilityTools", () => {
  it("registers the bisibility MCP tool surface", () => {
    const { configs, server, tools } = createToolHarness();

    expect([...tools.keys()]).toEqual(expectedToolNames);
    expect(server.registerTool).toHaveBeenCalledTimes(expectedToolNames.length);
    expect(configs.get("add_keywords")).toMatchObject({
      title: "Add keywords",
    });
    expect(configs.get("list_keywords")?.inputSchema).toHaveProperty("project_id");
    expect(configs.get("run_rank_check")?.description).toContain("may incur provider cost");
    expect(configs.get("run_rank_check")?.description).toContain("explicit user approval");
    expect(configs.get("run_rank_check")?.description).toContain(
      "queued response contains an rcr_ run ID",
    );
    expect(configs.get("run_rank_check")?.description).not.toContain("runs synchronously");
  });

  it("publishes closed Domain Overview schemas through tools/list", async () => {
    const server = createBisibilityMcpServer({
      client: createClientMock() as never,
      readOnly: false,
      toolsets: ["domain-overview"],
    });
    const client = new Client({ name: "schema-test", version: "0.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    try {
      await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
      const listed = await client.listTools();
      const tools = new Map(listed.tools.map((tool) => [tool.name, tool.inputSchema]));
      const analyze = tools.get("analyze_domain_overview");
      const keywords = tools.get("load_domain_overview_keywords");
      const pages = tools.get("load_domain_overview_pages");

      expect(analyze).toMatchObject({
        additionalProperties: false,
        required: expect.arrayContaining(["max_cost_cents"]),
      });
      expect(keywords).toMatchObject({
        additionalProperties: false,
        properties: { limit: { maximum: 100 } },
      });
      expect(pages).toMatchObject({
        additionalProperties: false,
        properties: { limit: { maximum: 1000 } },
      });
    } finally {
      await client.close().catch(() => undefined);
      await server.close().catch(() => undefined);
    }
  });

  it("uses the same unprefixed snake_case names as the built-in HTTP server", () => {
    const { tools } = createToolHarness();

    expect([...tools]).toHaveLength(154);
    expect([...tools.keys()].every((name) => /^[a-z][a-z0-9_]*$/.test(name))).toBe(true);
    expect([...tools.keys()].some((name) => name.startsWith("bisibility_"))).toBe(false);
  });

  it("describes every required input in the advertised JSON schema", () => {
    const { configs } = createToolHarness();
    const missing = [...configs].flatMap(([name, config]) => {
      return missingRequiredDescriptions(advertisedJsonSchema(config.inputSchema), name);
    });

    expect(missing).toEqual([]);
  });

  it("describes primary aliases as legacy priority promotion", () => {
    const { configs } = createToolHarness();
    const primaryDescription =
      "Deprecated compatibility alias: true promotes priority 0; false is a no-op.";

    for (const name of ["connect_provider", "update_provider_settings", "set_primary_provider"]) {
      const config = configs.get(name);
      const schema = advertisedJsonSchema(config?.inputSchema as object);
      const primary = (schema.properties as Record<string, Record<string, unknown>>).primary;

      expect(primary).toMatchObject({ description: primaryDescription });
    }

    expect(configs.get("connect_provider")?.description).toContain("primary=true alias");
    expect(configs.get("connect_provider")?.description).toContain(
      "0 promotes the provider to primary and renumbers the rest; omitted keeps a reconnected " +
        "provider's place",
    );
    expect(configs.get("update_provider_settings")?.description).toContain(
      "primary is a deprecated compatibility alias",
    );
    expect(configs.get("set_primary_provider")?.description).toContain(
      "Deprecated compatibility tool",
    );
  });

  it("describes independent SERP switches and disabled-by-default new connections", () => {
    const { configs } = createToolHarness();
    expect(configs.get("connect_provider")?.description).toContain(
      "A new SERP connection starts disabled unless no other SERP connection is enabled, " +
        "and is placed after existing SERP connections.",
    );
    expect(configs.get("connect_provider")?.description).toContain(
      "Each provider has its own on/off switch; use set_provider_enabled to change it.",
    );
    expect(configs.get("connect_provider")?.description).toContain(
      "For existing connections, use priority for ordering",
    );
  });

  it("registers only read tools in read-only mode", () => {
    const { tools } = createToolHarness({ readOnly: true });
    const mutatingPrefixes = [
      "create_",
      "update_",
      "delete_",
      "remove_",
      "revoke_",
      "set_",
      "add_",
      "bulk_",
      "run_",
      "sync_",
      "enable_",
      "disable_",
      "connect_",
      "disconnect_",
      "mint_",
      "mark_",
      "mute_",
      "resend_",
    ];

    expect(tools.size).toBe(72);
    expect(tools.has("estimate_backlinks_cost")).toBe(true);
    expect(tools.has("estimate_domain_overview_cost")).toBe(true);
    expect(tools.has("estimate_keyword_research_cost")).toBe(true);
    expect(
      [...tools.keys()].filter((name) =>
        mutatingPrefixes.some((prefix) => name.startsWith(prefix)),
      ),
    ).toEqual([]);
    expect(tools.has("research_keywords")).toBe(false);
    expect(tools.has("get_keyword_metrics")).toBe(false);
    expect(tools.has("analyze_domain_overview")).toBe(false);
    expect(tools.has("load_domain_overview_history")).toBe(false);
    expect(tools.has("load_domain_overview_keywords")).toBe(false);
    expect(tools.has("load_domain_overview_pages")).toBe(false);
  });

  it("registers only tools from selected API-domain toolsets", () => {
    const { tools } = createToolHarness({ toolsets: ["rank-history"] });

    expect([...tools.keys()]).toEqual([
      "get_session_profile",
      "get_rank_history",
      "export_rank_history",
      "list_local_monitor_runs",
      "get_local_monitor_run_results",
      "list_local_monitor_point_listings",
      "list_local_monitor_point_history",
      "export_local_monitor_run",
      "list_rank_check_runs",
      "get_rank_check_run",
    ]);
  });

  it("registers the Domain Overview toolset independently", () => {
    const { tools } = createToolHarness({ toolsets: ["domain-overview"] });

    expect([...tools.keys()]).toEqual([
      "get_session_profile",
      "analyze_domain_overview",
      "estimate_domain_overview_cost",
      "load_domain_overview_history",
      "load_domain_overview_keywords",
      "load_domain_overview_pages",
    ]);
  });

  it("composes read-only mode with toolset filtering", () => {
    const selectedToolsets = ["keywords", "rank-history"] satisfies BisibilityMcpToolset[];
    const { tools } = createToolHarness({
      readOnly: true,
      toolsets: selectedToolsets,
    });

    expect([...tools.keys()]).toEqual([
      "get_session_profile",
      "search_locations",
      "list_keywords",
      "estimate_keyword_research_cost",
      "get_keyword",
      "get_rank_history",
      "export_rank_history",
      "list_local_monitor_runs",
      "get_local_monitor_run_results",
      "list_local_monitor_point_listings",
      "list_local_monitor_point_history",
      "export_local_monitor_run",
      "list_rank_check_runs",
      "get_rank_check_run",
    ]);
  });

  it("reports the effective session profile in read-only mode", async () => {
    const { callTool, configs, tools } = createToolHarness({ readOnly: true });

    const profile = parsedContent(await callTool("get_session_profile"));

    expect(profile).toEqual({
      canonical_names: [...tools.keys()],
      client_note: sessionClientNote(readOnlyHintCount(configs), tools.size),
      read_only: true,
      tool_count: tools.size,
      tool_names: [...tools.keys()],
      toolsets: [...BISIBILITY_MCP_TOOLSETS],
    });
  });

  it("lists exactly the filtered toolsets under a toolset filter", async () => {
    const selectedToolsets = ["keywords", "checks"] satisfies BisibilityMcpToolset[];
    const { callTool, configs, tools } = createToolHarness({ toolsets: selectedToolsets });

    const profile = parsedContent(await callTool("get_session_profile"));

    expect(profile).toEqual({
      canonical_names: [...tools.keys()],
      client_note: sessionClientNote(readOnlyHintCount(configs), tools.size),
      read_only: false,
      tool_count: tools.size,
      tool_names: [...tools.keys()],
      toolsets: selectedToolsets,
    });
  });

  it("computes client_note counts from the registered read-only and total counts", async () => {
    const { callTool, configs, tools } = createToolHarness();

    const profile = parsedContent(await callTool("get_session_profile")) as {
      client_note: string;
      tool_count: number;
    };

    expect(readOnlyHintCount(configs)).toBeLessThan(tools.size);
    expect(profile.tool_count).toBe(tools.size);
    expect(profile.client_note).toBe(sessionClientNote(readOnlyHintCount(configs), tools.size));
    expect(profile.client_note).toContain("not a token limit.");
  });

  it("annotates read, write, and destructive tools from their classifications", () => {
    const { configs } = createToolHarness();

    expect(configs.get("list_keywords")?.annotations).toEqual({
      destructiveHint: false,
      openWorldHint: false,
      readOnlyHint: true,
    });
    expect(configs.get("create_project")?.annotations).toEqual({
      destructiveHint: false,
      openWorldHint: false,
      readOnlyHint: false,
    });
    expect(configs.get("delete_project")?.annotations).toEqual({
      destructiveHint: true,
      openWorldHint: false,
      readOnlyHint: false,
    });
    expect(configs.get("bulk_update_keywords")?.annotations).toEqual({
      destructiveHint: true,
      openWorldHint: false,
      readOnlyHint: false,
    });
    expect(configs.get("estimate_backlinks_cost")?.annotations).toEqual({
      destructiveHint: false,
      openWorldHint: false,
      readOnlyHint: true,
    });
    expect(configs.get("estimate_domain_overview_cost")?.annotations).toEqual({
      destructiveHint: false,
      openWorldHint: false,
      readOnlyHint: true,
    });
    expect(configs.get("estimate_keyword_research_cost")?.annotations).toEqual({
      destructiveHint: false,
      openWorldHint: false,
      readOnlyHint: true,
    });
    expect(configs.get("list_ranked_keyword_suggestions")?.annotations).toEqual({
      destructiveHint: false,
      openWorldHint: true,
      readOnlyHint: false,
    });
    expect(configs.get("test_provider_connection")?.annotations).toEqual({
      destructiveHint: false,
      openWorldHint: true,
      readOnlyHint: false,
    });
    expect(configs.get("analyze_domain_overview")?.annotations).toEqual({
      destructiveHint: false,
      openWorldHint: true,
      readOnlyHint: false,
    });
    expect(configs.get("load_domain_overview_history")?.annotations).toEqual({
      destructiveHint: false,
      openWorldHint: true,
      readOnlyHint: false,
    });
  });

  it("documents every registered tool in the README", () => {
    const { tools } = createToolHarness();
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");

    for (const name of tools.keys()) {
      expect(readme, `README.md is missing tool ${name}`).toContain(`\`${name}\``);
    }
  });

  it("documents the mandatory Domain Overview cap consistently", () => {
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");

    expect(readme).toContain(
      "Every Domain Overview call requires an explicit nonnegative integer `max_cost_cents`.",
    );
    expect(readme).toContain(
      "`analyze_domain_overview` with `estimate_only: true` and\n`max_cost_cents: 0`",
    );
    expect(readme).not.toContain("Every non-estimate Domain Overview call requires");
  });

  it("documents field truthfulness sentences in tool descriptions", () => {
    const { configs } = createToolHarness();
    const latestPositionSentence =
      "latest_position can be null after a failed check, with unknown observation coverage, " +
      "or for absence within the requested depth.";
    const errorCodeSentence =
      "error_code is a stable reason (provider_billing, provider_auth, provider_rate_limited, " +
      "provider_transient); retry only for provider_rate_limited or provider_transient.";

    expect(configs.get("list_keywords")?.description).toContain(latestPositionSentence);
    expect(configs.get("get_keyword")?.description).toContain(latestPositionSentence);
    expect(configs.get("get_rank_check_result")?.description).toContain(errorCodeSentence);
    expect(configs.get("get_rank_history")?.description).toContain(errorCodeSentence);
    expect(configs.get("list_providers")?.description).toContain(
      "status is the catalog state; connection_status says whether the project can use the provider.",
    );
    expect(configs.get("list_providers")?.description).toContain(
      "Use it for integrations, data sources, and provider credentials status.",
    );
    expect(configs.get("list_keywords")?.description).toContain(
      "Use it for rank positions, rank tracking, keyword rankings, and SERP position lookups.",
    );
    expect(configs.get("list_competitors")?.description).toContain(
      "Use it for competitor analysis, competing sites, and rival rankings.",
    );
    expect(configs.get("list_search_performance_query_stats")?.description).toContain(
      "Rows aggregate every country and device only when no country or device filter or dimension is requested.",
    );
    expect(configs.get("get_capabilities")?.description).toContain(
      "public catalog; for what this session can do call get_session_profile and get_project (readiness)",
    );
  });

  it("advertises coverage and failed-response evidence through the real tools/list transport", async () => {
    const server = createBisibilityMcpServer({
      client: createClientMock() as never,
      readOnly: false,
      toolsets: ["keywords", "checks", "rank-history", "backlinks"],
    });
    const client = new Client({ name: "evidence-contract-test", version: "0.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    try {
      await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
      const listed = await client.listTools();
      const tools = new Map(listed.tools.map((tool) => [tool.name, tool]));
      for (const name of [
        "list_keywords",
        "get_keyword",
        "get_rank_history",
        "get_rank_check_result",
      ]) {
        const description = tools.get(name)?.description;
        expect(description).toContain("observation_completeness");
        expect(description).toContain("Only complete coverage supports absence");
        expect(description).toContain("positive position remains valid");
      }
      const backlinks = tools.get("analyze_backlinks")?.description;
      expect(backlinks).toContain("history_unavailable");
      expect(backlinks).toContain("isError");
      expect(backlinks).toContain("current-response evidence");
      expect(backlinks).toContain("not a cached snapshot or a settled total");
      expect(backlinks).toContain("does not survive reload");
      expect(tools.get("load_more_backlink_rows")?.description).toContain(
        "cannot extend failed current-response summary evidence",
      );
    } finally {
      await client.close().catch(() => undefined);
      await server.close().catch(() => undefined);
    }
  });

  it.each([
    [null, "unknown"],
    [null, "complete"],
    [4, "truncated_by_stop_on_match"],
  ])(
    "preserves rank position %s and coverage %s without inferring absence",
    async (position, coverage) => {
      const { callTool, client } = createToolHarness();
      const observation = {
        ...keyword(),
        latest_position: position,
        latest_check: { status: "completed", position, observation_completeness: coverage },
      };
      client.getKeyword.mockResolvedValueOnce(observation);
      const result = await callTool("get_keyword", { keyword_id: publicId("kw") });
      expect(result.isError).toBeUndefined();
      expect(result.structuredContent).toEqual(observation);
      expect(parsedContent(result)).toEqual(observation);
    },
  );

  it("keeps failed backlinks summary evidence in only the current error response", async () => {
    const { callTool, client } = createToolHarness();
    const details = {
      status: "failed",
      cost_cents: null,
      known_summary_cost_cents: 1.2,
      history_status: "failed",
      rows_status: "not_requested",
      summary: { backlinks_total: 42, referring_domains_total: 7 },
    };
    client.analyzeBacklinks
      .mockRejectedValueOnce({
        name: "BisibilityHttpError",
        message: "The history request failed. Total cost is unknown.",
        status: 500,
        problem: { type: "internal_server_error", details },
      })
      .mockRejectedValueOnce(new Error("A separate request failed."));
    const result = await callTool("analyze_backlinks", {
      project_id: publicId("prj"),
      target: "example.com",
    });
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      error: { status: 500, problem: { details } },
    });
    expect(parsedContent(result)).toMatchObject({ error: { problem: { details } } });
    const next = await callTool("analyze_backlinks", {
      project_id: publicId("prj"),
      target: "example.com",
    });
    expect(next.isError).toBe(true);
    expect(JSON.stringify(next.structuredContent)).not.toContain("backlinks_total");
    expect(client.analyzeBacklinks).toHaveBeenCalledTimes(2);
    expect(client.loadMoreBacklinkRows).not.toHaveBeenCalled();
  });

  it("preserves a successful backlinks snapshot with explicitly unavailable optional history", async () => {
    const { callTool, client } = createToolHarness();
    const snapshot = { ...backlinksSnapshot(), history: [], history_unavailable: true };
    client.analyzeBacklinks.mockResolvedValueOnce(snapshot);
    const result = await callTool("analyze_backlinks", {
      project_id: publicId("prj"),
      target: "example.com",
    });
    expect(result.isError).toBeUndefined();
    expect(result.structuredContent).toEqual(snapshot);
    expect(parsedContent(result)).toEqual(snapshot);
    expect(client.analyzeBacklinks).toHaveBeenCalledTimes(1);
    expect(client.loadMoreBacklinkRows).not.toHaveBeenCalled();
  });

  it("returns JSON text content and structured content", async () => {
    const { callTool, client } = createToolHarness();
    client.listProjects.mockResolvedValueOnce(listResponse([project()]));

    const result = await callTool("list_projects");

    expect(result.isError).toBeUndefined();
    expect(parsedContent(result)).toEqual(listResponse([project()]));
    expect(result.structuredContent).toEqual(listResponse([project()]));
    expect(client.listProjects).toHaveBeenCalledWith();
  });

  it("exposes PAT account, project, API-key, and webhook automation", async () => {
    const { callTool, client } = createToolHarness();
    const me = {
      email: "owner@example.com",
      id: publicId("usr"),
      name: "Owner",
      projects: [{ domain: "example.com", id: publicId("prj"), name: "Example", role: "owner" }],
    };
    const token = {
      created_at: "2026-07-12T00:00:00.000Z",
      expires_at: null,
      id: publicId("pat"),
      last_used_at: null,
      name: "Agent",
      prefix: "bsb_pat_live_example",
      revoked_at: null,
      scope: "admin",
    };
    const webhook = {
      created_at: "2026-07-12T00:00:00.000Z",
      description: null,
      enabled: true,
      id: publicId("we"),
      last_delivery_at: null,
      updated_at: "2026-07-12T00:00:00.000Z",
      url: "https://example.com/hook",
    };
    client.getMe.mockResolvedValueOnce(me);
    client.updateMe.mockResolvedValueOnce({ ...me, name: "Renamed" });
    client.createProject.mockResolvedValueOnce(project({ id: publicId("prj", "c") }));
    client.listProjectApiKeys.mockResolvedValueOnce(listResponse([createdApiKey()]));
    client.createProjectApiKey.mockResolvedValueOnce(createdApiKey());
    client.listMyTokens.mockResolvedValueOnce(listResponse([token]));
    client.createMyToken.mockResolvedValueOnce({
      ...token,
      masked_value: "masked",
      token: "bsb_pat_live_raw",
    });
    client.revokeMyToken.mockResolvedValueOnce({
      ...token,
      revoked_at: "2026-07-12T01:00:00.000Z",
    });
    client.listWebhooks.mockResolvedValueOnce(listResponse([webhook]));
    client.createWebhook.mockResolvedValueOnce(webhook);
    client.updateWebhook.mockResolvedValueOnce({ ...webhook, enabled: false });
    client.deleteWebhook.mockResolvedValueOnce(webhook);

    await callTool("get_me");
    await callTool("update_me", { name: "Renamed" });
    await callTool("create_project", {
      domain: "example.com",
      name: "Example",
      tracking_scope: "city",
    });
    await callTool("list_project_api_keys", { limit: 10, project_id: publicId("prj") });
    await callTool("create_project_api_key", {
      name: "CI",
      project_id: publicId("prj"),
    });
    await callTool("list_personal_tokens");
    const created = await callTool("create_personal_token", {
      expires_in_days: 90,
      name: "Agent",
      scope: "admin",
    });
    await callTool("revoke_personal_token", { token_id: publicId("pat") });
    await callTool("list_webhooks", { limit: 10, project_id: publicId("prj") });
    await callTool("create_webhook", {
      hmac_secret: "1234567890123456",
      project_id: publicId("prj"),
      url: webhook.url,
    });
    await callTool("update_webhook", {
      enabled: false,
      project_id: publicId("prj"),
      webhook_id: publicId("we"),
    });
    await callTool("delete_webhook", {
      project_id: publicId("prj"),
      webhook_id: publicId("we"),
    });

    expect(client.updateMe).toHaveBeenCalledWith({ name: "Renamed" }, undefined);
    expect(client.createProject).toHaveBeenCalledWith(
      { domain: "example.com", name: "Example", trackingScope: "city" },
      undefined,
    );
    expect(client.listProjectApiKeys).toHaveBeenCalledWith(publicId("prj"), { limit: 10 });
    expect(client.createProjectApiKey).toHaveBeenCalledWith(
      publicId("prj"),
      { name: "CI" },
      undefined,
    );
    expect(client.createMyToken).toHaveBeenCalledWith(
      { expiresInDays: 90, name: "Agent", scope: "admin" },
      undefined,
    );
    expect(client.listWebhooks).toHaveBeenCalledWith(publicId("prj"), { limit: 10 });
    expect(client.createWebhook).toHaveBeenCalledWith(
      publicId("prj"),
      { hmac_secret: "1234567890123456", url: webhook.url },
      undefined,
    );
    expect(parsedContent(created)).toMatchObject({ token: "bsb_pat_live_raw" });
  });

  it("maps optional project_id to the SDK request header on implicit tools", async () => {
    const { callTool, client } = createToolHarness();
    client.getKeyword.mockResolvedValueOnce(keyword());

    await callTool("get_keyword", {
      keyword_id: publicId("kw"),
      project_id: publicId("prj", "b"),
    });

    expect(client.getKeyword).toHaveBeenCalledWith(publicId("kw"), {
      headers: { "X-Bisibility-Project": publicId("prj", "b") },
    });
  });

  it("passes unknown strict public IDs to the SDK and rejects malformed IDs before a call", async () => {
    const { callTool, client } = createToolHarness();
    const keywordId = publicId("kw", "y");
    const projectId = publicId("prj", "z");
    client.getKeyword.mockResolvedValueOnce(keyword({ id: keywordId, project_id: projectId }));

    await expect(
      callTool("get_keyword", { keyword_id: keywordId, project_id: projectId }),
    ).resolves.toMatchObject({ structuredContent: { id: keywordId } });

    expect(client.getKeyword).toHaveBeenCalledWith(keywordId, {
      headers: { "X-Bisibility-Project": projectId },
    });

    const invalid = await callTool("get_keyword", {
      keyword_id: "kw_1",
      project_id: projectId,
    });
    expect(invalid.isError).toBe(true);
    expect(client.getKeyword).toHaveBeenCalledTimes(1);
  });

  it("calls project and discovery SDK methods", async () => {
    const { callTool, client } = createToolHarness();
    client.getHealth.mockResolvedValueOnce({ status: "ok" });
    client.getCapabilities.mockResolvedValueOnce({ data: [{ name: "listProjects" }] });
    client.getProject.mockResolvedValueOnce(project());

    await expect(callTool("get_health")).resolves.toMatchObject({
      structuredContent: { status: "ok" },
    });
    await expect(callTool("get_capabilities")).resolves.toMatchObject({
      structuredContent: { data: [{ name: "listProjects" }] },
    });
    await callTool("get_project", { project_id: publicId("prj") });

    expect(client.getProject).toHaveBeenCalledWith(publicId("prj"));
  });

  it("reads every project default field for the resolved project id", async () => {
    const { callTool, client } = createToolHarness();
    const defaults = projectDefaults();
    client.getProjectDefaults.mockResolvedValueOnce(defaults);

    const result = await callTool("get_project_defaults", {
      project_id: publicId("prj"),
    });

    expect(client.getProjectDefaults).toHaveBeenCalledWith(publicId("prj"));
    expect(parsedContent(result)).toEqual(defaults);
    expect(result.structuredContent).toEqual(defaults);
    expect(parsedContent(result)).toMatchObject({
      serp_depth: 100,
      serp_stop_on_match: false,
      source: "explicit",
    });
  });

  it("maps project defaults SDK errors", async () => {
    const { callTool, client } = createToolHarness();
    const error = Object.assign(new Error("Project defaults are unavailable."), {
      name: "BisibilityApiError",
      problem: { detail: "Not found" },
      status: 404,
    });
    client.getProjectDefaults.mockRejectedValueOnce(error);

    const result = await callTool("get_project_defaults", {
      project_id: publicId("prj", "d"),
    });

    expect(result.isError).toBe(true);
    expect(parsedContent(result)).toEqual({
      error: {
        message: "Project defaults are unavailable.",
        name: "BisibilityApiError",
        problem: { detail: "Not found" },
        status: 404,
      },
    });
  });

  it("searches canonical locations and documents location_key reuse", async () => {
    const { callTool, client, configs } = createToolHarness();
    const response = {
      data: [
        {
          city_name: "Austin",
          country_code: "US",
          display_name: "Austin, Texas, United States",
          hl: "en",
          kind: "city",
          language_code: "en",
          language_label: "English",
          location_key: "US/Texas/Austin",
          region_code: "TX",
          region_name: "Texas",
        },
      ],
      meta: { next_cursor: null },
    };
    client.searchLocations.mockResolvedValueOnce(response);

    await expect(
      callTool("search_locations", { country: "US", limit: 20, q: "Austin" }),
    ).resolves.toMatchObject({ structuredContent: response });

    expect(client.searchLocations).toHaveBeenCalledWith({ country: "US", limit: 20, q: "Austin" });
    expect(configs.get("search_locations")?.description).toContain("location_key verbatim");
    expect(configs.get("search_locations")?.description).toContain("@language");
    expect(configs.get("add_keywords")?.description).toContain("search_locations");
    expect(configs.get("add_keywords")?.description).toContain("@language");
    expect(configs.get("update_keyword")?.description).toContain("search_locations");
    expect(configs.get("update_keyword")?.description).toContain("@language");
    expect(configs.get("list_keywords")?.description).toContain("language_code");
    expect(configs.get("get_keyword")?.description).toContain("language_label");
  });

  it("rejects pagination inputs on list projects", async () => {
    const { callTool, client } = createToolHarness();

    const result = await callTool("list_projects", { cursor: "cursor_1", limit: 10 });

    expect(result.isError).toBe(true);
    expect(client.listProjects).not.toHaveBeenCalled();
  });

  it("updates and deletes projects", async () => {
    const { callTool, client } = createToolHarness();
    client.updateProject.mockResolvedValueOnce(project({ name: "Renamed" }));
    client.deleteProject.mockResolvedValueOnce(project());

    await callTool("update_project", {
      domain: "renamed.example",
      idempotency_key: "idem_project",
      name: "Renamed",
      project_id: publicId("prj"),
    });
    await callTool("update_project", {
      name: "Renamed only",
      project_id: publicId("prj"),
    });
    await callTool("delete_project", {
      idempotency_key: "idem_delete_project",
      project_id: publicId("prj"),
    });

    expect(client.updateProject).toHaveBeenNthCalledWith(
      1,
      publicId("prj"),
      { domain: "renamed.example", name: "Renamed" },
      { idempotencyKey: "idem_project" },
    );
    expect(client.updateProject).toHaveBeenNthCalledWith(
      2,
      publicId("prj"),
      { name: "Renamed only" },
      undefined,
    );
    expect(client.deleteProject).toHaveBeenCalledWith(publicId("prj"), {
      idempotencyKey: "idem_delete_project",
    });
  });

  it("requires name or domain when updating a project", async () => {
    const { callTool, client } = createToolHarness();

    const result = await callTool("update_project", { project_id: publicId("prj") });

    expect(result.isError).toBe(true);
    expect(JSON.stringify(parsedContent(result))).toContain("domain or name is required.");
    expect(client.updateProject).not.toHaveBeenCalled();
  });

  it("updates project defaults with schedule, depth, and market fields", async () => {
    const { callTool, client, configs } = createToolHarness();
    client.updateProjectDefaults.mockResolvedValue(projectDefaults());

    await callTool("update_project_defaults", {
      country: "United States",
      cron_expression: null,
      device: "desktop",
      frequency: "daily",
      idempotency_key: "idem_defaults",
      jitter_minutes: 30,
      project_id: publicId("prj"),
      serp_depth: 50,
      serp_stop_on_match: false,
      timezone: "Europe/Warsaw",
    });
    await callTool("update_project_defaults", {
      frequency: "weekly",
      location_key: "US/California/Los Angeles",
      project_id: publicId("prj"),
    });

    expect(client.updateProjectDefaults).toHaveBeenNthCalledWith(
      1,
      publicId("prj"),
      {
        country: "United States",
        cron_expression: null,
        device: "desktop",
        frequency: "daily",
        jitter_minutes: 30,
        serp_depth: 50,
        serp_stop_on_match: false,
        timezone: "Europe/Warsaw",
      },
      { idempotencyKey: "idem_defaults" },
    );
    expect(client.updateProjectDefaults).toHaveBeenNthCalledWith(
      2,
      publicId("prj"),
      { frequency: "weekly", location_key: "US/California/Los Angeles" },
      undefined,
    );
    expect(configs.get("update_project_defaults")?.description).toContain(
      "serp_depth and serp_stop_on_match are independent of the schedule and keep their stored " +
        "values when omitted",
    );
  });

  it("requires country and device together on project defaults updates", async () => {
    const { callTool, client } = createToolHarness();

    const result = await callTool("update_project_defaults", {
      country: "United States",
      frequency: "daily",
      project_id: publicId("prj"),
    });

    expect(result.isError).toBe(true);
    expect(JSON.stringify(parsedContent(result))).toContain(
      "country and device must be provided together.",
    );
    expect(client.updateProjectDefaults).not.toHaveBeenCalled();
  });

  it("lists, creates, and revokes API keys", async () => {
    const { callTool, client } = createToolHarness();
    client.listApiKeys.mockResolvedValueOnce(listResponse([apiKey()], "keys_next"));
    client.createApiKey.mockResolvedValueOnce(createdApiKey());
    client.revokeApiKey.mockResolvedValueOnce(apiKey({ revoked_at: "2026-01-09T00:00:00.000Z" }));

    await callTool("list_api_keys", { cursor: "key_cursor", limit: 10 });
    await callTool("create_api_key", {
      expires_in_days: 90,
      idempotency_key: "idem_key",
      name: "CI key",
      scope: "write",
    });
    await callTool("revoke_api_key", {
      idempotency_key: "idem_revoke_key",
      key_id: publicId("key"),
    });

    expect(client.listApiKeys).toHaveBeenCalledWith({ cursor: "key_cursor", limit: 10 });
    expect(client.createApiKey).toHaveBeenCalledWith(
      { expires_in_days: 90, name: "CI key", scope: "write" },
      { idempotencyKey: "idem_key" },
    );
    expect(client.revokeApiKey).toHaveBeenCalledWith(publicId("key"), {
      idempotencyKey: "idem_revoke_key",
    });
  });

  it("lists keywords with API filter names converted to SDK options", async () => {
    const { callTool, client } = createToolHarness();
    client.listKeywords.mockResolvedValueOnce(listResponse([keyword()], "next"));

    await callTool("list_keywords", {
      country: "United States",
      cursor: "cursor_1",
      device: "mobile",
      intent: "commercial",
      limit: 25,
      position_gt: 3,
      position_lt: 20,
      project_id: publicId("prj"),
      search: "rank",
      sort: "-updated_at",
      tag: "Product",
      topic: "tools",
    });

    expect(client.listKeywords).toHaveBeenCalledWith(publicId("prj"), {
      country: "United States",
      cursor: "cursor_1",
      device: "mobile",
      intent: "commercial",
      limit: 25,
      positionGt: 3,
      positionLt: 20,
      search: "rank",
      sort: "-updated_at",
      tag: "Product",
      topic: "tools",
    });
  });

  it("lists paid ranked keyword suggestions with cache metadata", async () => {
    const { callTool, client, configs } = createToolHarness();
    const response = {
      cached: false,
      connections: [{ id: publicId("conn"), label: "DataForSEO", provider: "dataforseo" }],
      cost_cents: 2,
      fetched_at: "2026-07-22T10:00:00.000Z",
      offset: 100,
      rows: [
        {
          already_tracked: true,
          estimated_traffic: 61.2,
          keyword: "rank tracker api",
          position: 4,
          search_volume: 720,
        },
      ],
      total_count: 184,
    };
    client.listRankedKeywordSuggestions.mockResolvedValueOnce(response);

    await expect(
      callTool("list_ranked_keyword_suggestions", {
        connection_id: publicId("conn"),
        fresh: true,
        limit: 100,
        max_cost_cents: 5,
        offset: 100,
        project_id: publicId("prj"),
      }),
    ).resolves.toMatchObject({ structuredContent: response });

    expect(client.listRankedKeywordSuggestions).toHaveBeenCalledWith(publicId("prj"), {
      connectionId: publicId("conn"),
      fresh: true,
      limit: 100,
      maxCostCents: 5,
      offset: 100,
    });
    expect(configs.get("list_ranked_keyword_suggestions")?.description).toContain("$0.02");
    expect(configs.get("list_ranked_keyword_suggestions")?.description).toContain(
      "cached for 12 hours",
    );
  });

  it("researches one seed with paid lookup and cache guidance", async () => {
    const { callTool, client, configs } = createToolHarness();
    const response = {
      cached: false,
      connections: [{ id: publicId("conn"), label: "DataForSEO", provider: "dataforseo" }],
      cost_cents: 2,
      fetched_at: "2026-07-22T10:00:00.000Z",
      provider: "DataForSEO",
      rows: [
        {
          already_tracked: true,
          competition: 0.61,
          cpc_cents: 243,
          difficulty: 42,
          intent: "commercial",
          keyword: "rank tracker api",
          monthly_trend: [{ month: 6, search_volume: 720, year: 2026 }],
          search_volume: 720,
          source: "related",
        },
      ],
      sources: [
        {
          cached: false,
          cost_cents: 2,
          returned: 1,
          source: "related",
          status: "ok",
        },
        {
          cached: false,
          cost_cents: 0,
          reason: "budget_exhausted",
          returned: 0,
          source: "suggestion",
          status: "failed",
        },
        {
          cached: false,
          cost_cents: 0,
          reason: "previous_source_failed",
          returned: 0,
          source: "idea",
          status: "skipped",
        },
      ],
      total_count: 1,
    };
    client.researchKeywords.mockResolvedValueOnce(response);

    await expect(
      callTool("research_keywords", {
        connection_id: publicId("conn"),
        fresh: true,
        include_clickstream: true,
        max_cost_cents: 6,
        mode: "auto",
        project_id: publicId("prj"),
        result_limit: 300,
        seed: "rank tracker",
      }),
    ).resolves.toMatchObject({ structuredContent: response });

    expect(client.researchKeywords).toHaveBeenCalledWith(publicId("prj"), {
      connectionId: publicId("conn"),
      fresh: true,
      includeClickstream: true,
      maxCostCents: 6,
      mode: "auto",
      resultLimit: 300,
      seed: "rank tracker",
    });
    expect(configs.get("research_keywords")?.description).toContain("one seed per call");
    expect(configs.get("research_keywords")?.description).toContain("get_provider_rates");
    expect(configs.get("research_keywords")?.description).toContain("double provider cost");
    expect(configs.get("research_keywords")?.description).toContain("Requires API write scope");
    expect(configs.get("research_keywords")?.description).toContain("estimate_only first");
  });

  it("analyzes backlinks and loads more rows with mapped defined options", async () => {
    const { callTool, client, configs } = createToolHarness();
    const analyzed = dataResponse(backlinksSnapshot());
    const estimated = dataResponse(backlinksEstimate({ include_subdomains: false }));
    const loaded = dataResponse(
      backlinksSnapshot({
        cost_cents: 3,
        fetched_row_count: 200,
        history: [],
        rows: [],
        summary: backlinksSnapshot().summary,
      }),
    );
    client.analyzeBacklinks.mockResolvedValueOnce(estimated).mockResolvedValue(analyzed);
    client.loadMoreBacklinkRows.mockResolvedValue(loaded);

    await expect(
      callTool("analyze_backlinks", {
        estimate_only: true,
        fresh: true,
        include_subdomains: false,
        max_cost_cents: 7,
        mode: "one_per_domain",
        project_id: publicId("prj"),
        result_limit: 300,
        target: "https://example.com/pricing",
        target_scope: "page",
      }),
    ).resolves.toMatchObject({ structuredContent: estimated });
    await expect(
      callTool("analyze_backlinks", {
        project_id: publicId("prj"),
        target: "example.com",
      }),
    ).resolves.toMatchObject({ structuredContent: analyzed });
    await expect(
      callTool("load_more_backlink_rows", {
        snapshot_ref: "opaque-reference",
        include_subdomains: false,
        limit: 300,
        project_id: publicId("prj"),
        target: "https://example.com/pricing",
        target_scope: "page",
      }),
    ).resolves.toMatchObject({ structuredContent: loaded });
    await expect(
      callTool("load_more_backlink_rows", {
        snapshot_ref: "opaque-reference",
        project_id: publicId("prj"),
        target: "example.com",
      }),
    ).resolves.toMatchObject({ structuredContent: loaded });

    expect(client.analyzeBacklinks).toHaveBeenNthCalledWith(1, publicId("prj"), {
      estimateOnly: true,
      fresh: true,
      includeSubdomains: false,
      maxCostCents: 7,
      mode: "one_per_domain",
      resultLimit: 300,
      target: "https://example.com/pricing",
      targetScope: "page",
    });
    expect(client.analyzeBacklinks).toHaveBeenNthCalledWith(2, publicId("prj"), {
      target: "example.com",
    });
    expect(client.loadMoreBacklinkRows).toHaveBeenNthCalledWith(1, publicId("prj"), {
      snapshotRef: "opaque-reference",
      includeSubdomains: false,
      limit: 300,
      target: "https://example.com/pricing",
      targetScope: "page",
    });
    expect(client.loadMoreBacklinkRows).toHaveBeenNthCalledWith(2, publicId("prj"), {
      snapshotRef: "opaque-reference",
      target: "example.com",
    });
    expect(configs.get("analyze_backlinks")?.description).toContain("Requires API write scope");
    expect(configs.get("analyze_backlinks")?.description).toContain("estimate_only first");
    expect(configs.get("analyze_backlinks")?.description).toContain("within fetched rows");
    expect(configs.get("load_more_backlink_rows")?.description).toContain("snapshot_expired");
  });

  it("chains snapshot_ref from analysis and each append in text and structured results", async () => {
    const { callTool, client } = createToolHarness();
    client.analyzeBacklinks.mockResolvedValueOnce(
      dataResponse(backlinksSnapshot({ snapshot_ref: "analysis-ref" })),
    );
    client.loadMoreBacklinkRows
      .mockResolvedValueOnce(dataResponse(backlinksSnapshot({ snapshot_ref: "append-ref" })))
      .mockResolvedValueOnce(dataResponse(backlinksSnapshot({ snapshot_ref: "next-ref" })));
    const input = { project_id: publicId("prj"), target: "example.com" };
    let result = await callTool("analyze_backlinks", input);
    for (const snapshot_ref of ["analysis-ref", "append-ref"]) {
      expect(result.structuredContent).toMatchObject({ data: { snapshot_ref } });
      expect(parsedContent(result)).toMatchObject({ data: { snapshot_ref } });
      result = await callTool("load_more_backlink_rows", { ...input, snapshot_ref });
      expect(client.loadMoreBacklinkRows).toHaveBeenLastCalledWith(input.project_id, {
        target: input.target,
        snapshotRef: snapshot_ref,
      });
    }
    expect(result.structuredContent).toMatchObject({ data: { snapshot_ref: "next-ref" } });
    expect(parsedContent(result)).toMatchObject({ data: { snapshot_ref: "next-ref" } });
    const missing = await callTool("load_more_backlink_rows", input);
    expect(missing.isError).toBe(true);
    expect(client.loadMoreBacklinkRows).toHaveBeenCalledTimes(2);
  });

  it("returns zod issues for invalid backlinks inputs without calling the SDK", async () => {
    const { callTool, client } = createToolHarness();

    const analyzeResult = await callTool("analyze_backlinks", {
      project_id: publicId("prj"),
      result_limit: 200,
      target: "example.com",
    });
    const loadMoreResult = await callTool("load_more_backlink_rows", {
      snapshot_ref: "opaque-reference",
      limit: 150,
      project_id: publicId("prj"),
      target: "example.com",
    });

    expect(analyzeResult.isError).toBe(true);
    expect(parsedContent(analyzeResult)).toMatchObject({
      error: { issues: expect.any(Array), name: "ZodError" },
    });
    expect(loadMoreResult.isError).toBe(true);
    expect(parsedContent(loadMoreResult)).toMatchObject({
      error: { issues: expect.any(Array), name: "ZodError" },
    });
    expect(client.analyzeBacklinks).not.toHaveBeenCalled();
    expect(client.loadMoreBacklinkRows).not.toHaveBeenCalled();
  });

  it("forces estimateOnly on the free estimate tools even when the caller passes nothing", async () => {
    const { callTool, client, configs } = createToolHarness();
    const backlinksCostEstimate = dataResponse(backlinksEstimate());
    const researchEstimate = keywordResearchEstimate();
    const overviewEstimate = dataResponse({
      cached: false,
      estimate: true,
      estimated_cost_cents: 6,
      fresh_estimated_cost_cents: 6,
      history_estimated_cost_cents: 12,
      history_mode: "lazy",
      keyword_page_estimated_cost_cents: 2,
      language_code: "en",
      location_code: 2840,
      page_page_estimated_cost_cents: 2,
      scope: "root",
      target: "example.com",
    });
    client.analyzeBacklinks.mockResolvedValueOnce(backlinksCostEstimate);
    client.researchKeywords.mockResolvedValueOnce(researchEstimate);
    client.analyzeDomainOverview.mockResolvedValueOnce(overviewEstimate);

    await expect(
      callTool("estimate_backlinks_cost", {
        project_id: publicId("prj"),
        target: "example.com",
      }),
    ).resolves.toMatchObject({ structuredContent: backlinksCostEstimate });
    await expect(
      callTool("estimate_keyword_research_cost", {
        project_id: publicId("prj"),
        seed: "rank tracker",
      }),
    ).resolves.toMatchObject({ structuredContent: researchEstimate });
    await expect(
      callTool("estimate_domain_overview_cost", {
        language_code: "en",
        location_code: 2840,
        max_cost_cents: 0,
        project_id: publicId("prj"),
        target: "example.com",
      }),
    ).resolves.toMatchObject({ structuredContent: overviewEstimate });

    expect(client.analyzeBacklinks).toHaveBeenCalledWith(publicId("prj"), {
      estimateOnly: true,
      target: "example.com",
    });
    expect(client.researchKeywords).toHaveBeenCalledWith(publicId("prj"), {
      estimateOnly: true,
      seed: "rank tracker",
    });
    expect(client.analyzeDomainOverview).toHaveBeenCalledWith(publicId("prj"), {
      estimateOnly: true,
      languageCode: "en",
      locationCode: 2840,
      maxCostCents: 0,
      target: "example.com",
    });
    for (const name of [
      "estimate_backlinks_cost",
      "estimate_domain_overview_cost",
      "estimate_keyword_research_cost",
    ]) {
      expect(configs.get(name)?.description).toContain("Free.");
      expect(configs.get(name)?.description).toContain("the paid operation is");
    }
  });

  it("passes cost-only estimate payloads through without report fields", async () => {
    const { callTool, client } = createToolHarness();
    client.analyzeBacklinks.mockResolvedValueOnce(dataResponse(backlinksEstimate()));
    client.researchKeywords.mockResolvedValueOnce(keywordResearchEstimate());

    const backlinksResult = await callTool("estimate_backlinks_cost", {
      project_id: publicId("prj"),
      target: "example.com",
    });
    const researchResult = await callTool("estimate_keyword_research_cost", {
      project_id: publicId("prj"),
      seed: "rank tracker",
    });

    const backlinks = (parsedContent(backlinksResult) as { data: Record<string, unknown> }).data;
    expect(backlinks).toMatchObject({
      cached: false,
      cached_until: null,
      cost_cents: 7,
      estimate: true,
      estimated_cost_cents: 7,
      provider: "dataforseo",
      target_scope: "site",
    });
    for (const field of [
      "summary",
      "history",
      "rows",
      "fetched_at",
      "fetched_row_count",
      "total_rows_available",
    ]) {
      expect(backlinks).not.toHaveProperty(field);
    }

    const research = parsedContent(researchResult) as Record<string, unknown>;
    expect(research).toMatchObject({
      cost_cents: 2,
      estimate: true,
      sources: [
        { cached: false, cost_cents: 2, source: "related" },
        { cached: false, cost_cents: 0, source: "suggestion" },
      ],
    });
    for (const field of ["rows", "fetched_at", "total_count"]) {
      expect(research).not.toHaveProperty(field);
    }
    for (const source of research.sources as Array<Record<string, unknown>>) {
      for (const field of ["status", "returned", "reason"]) {
        expect(source).not.toHaveProperty(field);
      }
    }
  });

  it("rejects estimate_only on the estimate tools as a schema error", async () => {
    const { callTool, client } = createToolHarness();

    const result = await callTool("estimate_backlinks_cost", {
      estimate_only: false,
      project_id: publicId("prj"),
      target: "example.com",
    });

    expect(result.isError).toBe(true);
    expect(parsedContent(result)).toMatchObject({
      error: { issues: expect.any(Array), name: "ZodError" },
    });
    expect(client.analyzeBacklinks).not.toHaveBeenCalled();
  });

  it("delegates Domain Overview tools with only defined camel-case SDK options", async () => {
    const { callTool, client, configs } = createToolHarness();
    const estimate = dataResponse({
      cached: false,
      estimate: true,
      estimated_cost_cents: 6,
      fresh_estimated_cost_cents: 6,
      history_estimated_cost_cents: 12,
      history_mode: "lazy",
      keyword_page_estimated_cost_cents: 2,
      language_code: "en",
      location_code: 2840,
      page_page_estimated_cost_cents: 2,
      provider: "dataforseo",
      scope: "root",
      target: "example.com",
    });
    const history = dataResponse({
      cached: true,
      cost_cents: 0,
      data: [],
      fetched_at: "2026-08-13T00:00:00.000Z",
    });
    const keywords = dataResponse({
      cached: false,
      cost_cents: 2,
      data: { cost_cents: 2, rows: [], total_count: 0 },
      fetched_at: "2026-08-13T00:00:00.000Z",
    });
    const pages = dataResponse({
      cached: false,
      cost_cents: 2,
      data: { cost_cents: 2, rows: [], total_count: 0 },
      fetched_at: "2026-08-13T00:00:00.000Z",
    });
    client.analyzeDomainOverview.mockResolvedValue(estimate);
    client.loadDomainOverviewHistory.mockResolvedValue(history);
    client.loadDomainOverviewKeywords.mockResolvedValue(keywords);
    client.loadDomainOverviewPages.mockResolvedValue(pages);

    const common = {
      fresh: true,
      language_code: "en",
      location_code: 2840,
      project_id: publicId("prj"),
      scope_override: "subdomain",
      target: "blog.example.com",
    };
    await expect(
      callTool("analyze_domain_overview", {
        ...common,
        estimate_only: true,
        keyword_limit: 50,
        max_cost_cents: 0,
        page_limit: 75,
      }),
    ).resolves.toMatchObject({ structuredContent: estimate });
    await expect(
      callTool("analyze_domain_overview", {
        language_code: "en",
        location_code: 2840,
        max_cost_cents: 6,
        project_id: publicId("prj"),
        target: "example.com",
      }),
    ).resolves.toMatchObject({ structuredContent: estimate });
    await expect(
      callTool("load_domain_overview_history", { ...common, max_cost_cents: 0 }),
    ).resolves.toMatchObject({ structuredContent: history });
    await expect(
      callTool("load_domain_overview_keywords", {
        ...common,
        limit: 100,
        max_cost_cents: 3,
        offset: 200,
      }),
    ).resolves.toMatchObject({ structuredContent: keywords });
    await expect(
      callTool("load_domain_overview_pages", {
        ...common,
        limit: 50,
        max_cost_cents: 4,
        offset: 100,
      }),
    ).resolves.toMatchObject({ structuredContent: pages });

    expect(client.analyzeDomainOverview).toHaveBeenNthCalledWith(1, publicId("prj"), {
      estimateOnly: true,
      fresh: true,
      keywordLimit: 50,
      languageCode: "en",
      locationCode: 2840,
      maxCostCents: 0,
      pageLimit: 75,
      scopeOverride: "subdomain",
      target: "blog.example.com",
    });
    expect(client.analyzeDomainOverview).toHaveBeenNthCalledWith(2, publicId("prj"), {
      estimateOnly: false,
      languageCode: "en",
      locationCode: 2840,
      maxCostCents: 6,
      target: "example.com",
    });
    expect(client.loadDomainOverviewHistory).toHaveBeenCalledWith(publicId("prj"), {
      fresh: true,
      languageCode: "en",
      locationCode: 2840,
      maxCostCents: 0,
      scopeOverride: "subdomain",
      target: "blog.example.com",
    });
    expect(client.loadDomainOverviewKeywords).toHaveBeenCalledWith(publicId("prj"), {
      fresh: true,
      languageCode: "en",
      limit: 100,
      locationCode: 2840,
      maxCostCents: 3,
      offset: 200,
      scopeOverride: "subdomain",
      target: "blog.example.com",
    });
    expect(client.loadDomainOverviewPages).toHaveBeenCalledWith(publicId("prj"), {
      fresh: true,
      languageCode: "en",
      limit: 50,
      locationCode: 2840,
      maxCostCents: 4,
      offset: 100,
      scopeOverride: "subdomain",
      target: "blog.example.com",
    });
    expect(configs.get("analyze_domain_overview")?.description).toContain("estimate_only=true");
    expect(configs.get("analyze_domain_overview")?.description).toContain("max_cost_cents");
    expect(configs.get("load_domain_overview_history")?.description).toContain("snapshot_expired");
  });

  it.each([undefined, true])(
    "rejects uncapped Domain Overview analysis before calling the SDK (estimate_only=%s)",
    async (estimateOnly) => {
      const { callTool, client } = createToolHarness();

      const result = await callTool("analyze_domain_overview", {
        ...(estimateOnly === undefined ? {} : { estimate_only: estimateOnly }),
        language_code: "en",
        location_code: 2840,
        project_id: publicId("prj"),
        target: "example.com",
      });

      expect(result.isError).toBe(true);
      expect(parsedContent(result)).toMatchObject({
        error: { issues: expect.any(Array), name: "ZodError" },
      });
      expect(client.analyzeDomainOverview).not.toHaveBeenCalled();
    },
  );

  it("preserves Domain Overview problem cost details in MCP error results", async () => {
    const { callTool, client } = createToolHarness();
    const problem = {
      detail: "The provider budget was exhausted.",
      errors: { cost_cents: 4, reason: "budget_exhausted", reset_at: 1_786_579_200 },
      status: 429,
      title: "Budget exhausted",
      type: "https://bisibility.com/problems/budget-exhausted",
    };
    const error = Object.assign(new Error(problem.detail), { problem, status: problem.status });
    client.loadDomainOverviewPages.mockRejectedValueOnce(error);

    const result = await callTool("load_domain_overview_pages", {
      language_code: "en",
      limit: 100,
      location_code: 2840,
      max_cost_cents: 4,
      offset: 0,
      project_id: publicId("prj"),
      target: "example.com",
    });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      error: {
        problem: {
          errors: { cost_cents: 4, reason: "budget_exhausted", reset_at: 1_786_579_200 },
        },
        status: 429,
      },
    });
    expect(parsedContent(result)).toMatchObject({
      error: {
        problem: {
          errors: { cost_cents: 4, reason: "budget_exhausted", reset_at: 1_786_579_200 },
        },
        status: 429,
      },
    });
  });

  it("hydrates nullable metrics with per-keyword cache guidance", async () => {
    const { callTool, client, configs } = createToolHarness();
    const response = {
      cached_count: 1,
      connections: [{ id: publicId("conn"), label: "DataForSEO", provider: "dataforseo" }],
      cost_cents: 2,
      fetched_at: "2026-07-22T10:00:00.000Z",
      fetched_count: 1,
      provider: "DataForSEO",
      rows: [
        {
          competition: 0.61,
          cpc_cents: 243,
          difficulty: null,
          intent: null,
          keyword: "rank tracker",
          monthly_trend: [{ month: 6, search_volume: 720, year: 2026 }],
          search_volume: 720,
        },
      ],
      total_count: 1,
    };
    client.getKeywordMetrics.mockResolvedValueOnce(response);

    await expect(
      callTool("get_keyword_metrics", {
        connection_id: publicId("conn"),
        fresh: true,
        include_clickstream: false,
        keywords: ["rank tracker", "seo api"],
        project_id: publicId("prj"),
      }),
    ).resolves.toMatchObject({ structuredContent: response });

    expect(client.getKeywordMetrics).toHaveBeenCalledWith(publicId("prj"), {
      connection_id: publicId("conn"),
      fresh: true,
      include_clickstream: false,
      keywords: ["rank tracker", "seo api"],
    });
    expect(configs.get("get_keyword_metrics")?.description).toContain("up to 700 keywords");
    expect(configs.get("get_keyword_metrics")?.description).toContain(
      "cache each keyword for 12 hours",
    );
    expect(configs.get("get_keyword_metrics")?.description).toContain("Requires API write scope");
    expect(configs.get("get_keyword_metrics")?.description).toContain("estimate_only first");
  });

  it("forwards free estimate and maximum cost options for research and metrics", async () => {
    const { callTool, client } = createToolHarness();
    const researchEstimate = {
      cached: false,
      connections: [{ id: publicId("conn"), label: "DataForSEO", provider: "dataforseo" }],
      cost_cents: 2,
      estimate: true,
      fetched_at: "2026-07-22T10:00:00.000Z",
      provider: "DataForSEO",
      rows: [],
      sources: [
        {
          cached: false,
          cost_cents: 2,
          returned: 0,
          source: "related",
          status: "ok",
        },
      ],
      total_count: 0,
    };
    const metricsEstimate = {
      cached_count: 1,
      connections: [{ id: publicId("conn"), label: "DataForSEO", provider: "dataforseo" }],
      cost_cents: 2,
      estimate: true,
      estimated_cost_cents: 2,
      fetched_at: "2026-07-22T10:00:00.000Z",
      fetched_count: 0,
      fetched_count_estimate: 1,
      provider: "DataForSEO",
      rows: [],
      total_count: 0,
    };
    client.researchKeywords.mockResolvedValueOnce(researchEstimate);
    client.getKeywordMetrics.mockResolvedValueOnce(metricsEstimate);

    await expect(
      callTool("research_keywords", {
        estimate_only: true,
        max_cost_cents: 3,
        project_id: publicId("prj"),
        seed: "rank tracker",
      }),
    ).resolves.toMatchObject({ structuredContent: researchEstimate });
    await expect(
      callTool("get_keyword_metrics", {
        estimate_only: true,
        keywords: ["rank tracker", "seo api"],
        max_cost_cents: 3,
        project_id: publicId("prj"),
      }),
    ).resolves.toMatchObject({ structuredContent: metricsEstimate });

    expect(client.researchKeywords).toHaveBeenCalledWith(publicId("prj"), {
      estimateOnly: true,
      maxCostCents: 3,
      seed: "rank tracker",
    });
    expect(client.getKeywordMetrics).toHaveBeenCalledWith(publicId("prj"), {
      estimate_only: true,
      keywords: ["rank tracker", "seo api"],
      max_cost_cents: 3,
    });
  });

  it("exports project rank history as JSON and directs CSV dumps to REST", async () => {
    const { callTool, client, configs } = createToolHarness();
    const response = {
      data: [
        {
          checked_at: "2026-07-21T10:00:00.000Z",
          id: publicId("check"),
          keyword: "rank tracker api",
          keyword_id: publicId("kw"),
          position: 4,
          previous_position: null,
          ranking_url: "https://example.com/rank-tracker",
        },
      ],
      meta: { next_cursor: "cursor_2" },
    };
    client.exportRankHistory.mockResolvedValueOnce(response);

    await expect(
      callTool("export_rank_history", {
        cursor: "cursor_1",
        granularity: "weekly",
        keyword_ids: [publicId("kw"), publicId("kw", "b")],
        limit: 25,
        project_id: publicId("prj"),
        range: "90",
      }),
    ).resolves.toMatchObject({ structuredContent: response });

    expect(client.exportRankHistory).toHaveBeenCalledWith(publicId("prj"), {
      cursor: "cursor_1",
      format: "json",
      granularity: "weekly",
      keywordIds: [publicId("kw"), publicId("kw", "b")],
      limit: 25,
      range: "90",
    });
    expect(configs.get("export_rank_history")?.description).toContain("REST endpoint directly");
  });

  it("lists, enables, and disables sitemap monitors", async () => {
    const { callTool, client, configs } = createToolHarness();
    const monitor = {
      enabled: true,
      id: publicId("prj"),
      latest_snapshot: {
        fetched_at: "2026-07-22T09:00:00.000Z",
        sitemap_url: "https://example.com/sitemap.xml",
        url_count: 42,
      },
      project_id: publicId("prj"),
      sitemap_url: "https://example.com/sitemap.xml",
      status: "active",
    };
    const scheduleId = "dsy_abcdefghijklmnopqrstuvwx";
    const disabledMonitor = { ...monitor, enabled: false, status: "disabled" };
    client.listSitemapMonitors
      .mockResolvedValueOnce(listResponse([monitor]))
      .mockResolvedValueOnce(listResponse([monitor]))
      .mockResolvedValueOnce(listResponse([disabledMonitor]));
    client.schedules.list.mockResolvedValue(
      listResponse([{ id: scheduleId, kind: "sitemap_fetch" }]),
    );

    await callTool("list_sitemap_monitors", { project_id: publicId("prj") });
    const enabled = await callTool("enable_sitemap_monitor", {
      idempotency_key: "idem_enable",
      monitor_id: publicId("prj"),
      project_id: publicId("prj"),
    });
    const disabled = await callTool("disable_sitemap_monitor", { project_id: publicId("prj") });

    expect(parsedContent(enabled)).toEqual(monitor);
    expect(parsedContent(disabled)).toEqual(disabledMonitor);
    expect(client.listSitemapMonitors).toHaveBeenCalledTimes(3);
    expect(client.listSitemapMonitors).toHaveBeenCalledWith(publicId("prj"));
    expect(client.schedules.list).toHaveBeenCalledTimes(2);
    expect(client.schedules.list).toHaveBeenCalledWith(publicId("prj"), { kind: "sitemap_fetch" });
    expect(client.schedules.update).toHaveBeenNthCalledWith(
      1,
      publicId("prj"),
      scheduleId,
      { state: "active" },
      { idempotencyKey: "idem_enable" },
    );
    expect(client.schedules.update).toHaveBeenNthCalledWith(
      2,
      publicId("prj"),
      scheduleId,
      { state: "paused" },
      undefined,
    );
    expect(client.updateSitemapMonitor).not.toHaveBeenCalled();

    for (const name of ["enable_sitemap_monitor", "disable_sitemap_monitor"]) {
      const schema = advertisedJsonSchema(configs.get(name)?.inputSchema as object);
      const monitorId = (schema.properties as Record<string, Record<string, unknown>>).monitor_id;

      expect(schema.required).toEqual(["project_id"]);
      expect(monitorId).toMatchObject({
        description: expect.stringContaining("so it defaults to project_id"),
      });
    }
  });

  it("adds keywords with defaults and forwards idempotency keys", async () => {
    const { callTool, client } = createToolHarness();
    client.addKeywords.mockResolvedValueOnce({
      created: 2,
      results: [
        { keyword: keyword({ id: publicId("kw") }), status: "created" },
        { keyword: keyword({ id: publicId("kw", "b"), text: "brand search" }), status: "created" },
      ],
      skipped: 0,
    });

    await callTool("add_keywords", {
      device: "desktop",
      idempotency_key: "idem_1",
      keywords: [
        "rank tracker",
        {
          keyword: "brand search",
          tags: ["brand"],
          target_url: null,
        },
      ],
      project_id: publicId("prj"),
      tags: ["seo"],
      target_url: "https://example.com/rank",
    });

    expect(client.addKeywords).toHaveBeenCalledWith(
      publicId("prj"),
      {
        keywords: [
          {
            device: "desktop",
            keyword: "rank tracker",
            tags: ["seo"],
            target_url: "https://example.com/rank",
          },
          {
            device: "desktop",
            keyword: "brand search",
            tags: ["brand"],
            target_url: null,
          },
        ],
      },
      { idempotencyKey: "idem_1" },
    );
  });

  it("forwards language-qualified location_key, intent, and topic fields", async () => {
    const { callTool, client } = createToolHarness();
    client.addKeywords.mockResolvedValueOnce({
      created: 1,
      results: [{ keyword: keyword(), status: "created" }],
      skipped: 0,
    });
    client.updateKeyword.mockResolvedValueOnce(keyword({ intent: "commercial" }));

    await callTool("add_keywords", {
      city: "Los Angeles",
      intent: "commercial",
      keywords: [
        {
          city: null,
          keyword: "rank tracker",
          location_key: "US/California/Los Angeles@es",
          topic: "tools",
        },
      ],
      project_id: publicId("prj"),
    });
    await callTool("update_keyword", {
      city: "Warsaw",
      intent: null,
      keyword_id: publicId("kw"),
      location_key: "PL/Masovian Voivodeship/Warsaw@en",
      topic: "tools",
    });

    expect(client.addKeywords).toHaveBeenCalledWith(
      publicId("prj"),
      {
        keywords: [
          {
            city: null,
            intent: "commercial",
            keyword: "rank tracker",
            location_key: "US/California/Los Angeles@es",
            topic: "tools",
          },
        ],
      },
      undefined,
    );
    expect(client.updateKeyword).toHaveBeenCalledWith(
      publicId("kw"),
      {
        city: "Warsaw",
        intent: null,
        location_key: "PL/Masovian Voivodeship/Warsaw@en",
        topic: "tools",
      },
      undefined,
    );
  });

  it("rejects malformed location keys", async () => {
    const { callTool, client } = createToolHarness();

    const result = await callTool("update_keyword", {
      keyword_id: publicId("kw"),
      location_key: "california",
    });

    expect(result.isError).toBe(true);
    expect(JSON.stringify(parsedContent(result))).toContain("location_key must look like");
    expect(client.updateKeyword).not.toHaveBeenCalled();
  });

  it("gets, updates, sets target URLs, and deletes keywords", async () => {
    const { callTool, client } = createToolHarness();
    client.getKeyword.mockResolvedValueOnce(keyword());
    client.updateKeyword.mockResolvedValueOnce(keyword({ target_url: "/pricing" }));
    client.setKeywordTargetUrl.mockResolvedValueOnce(keyword({ target_url: null }));
    client.deleteKeyword.mockResolvedValueOnce(keyword());

    await callTool("get_keyword", { keyword_id: publicId("kw") });
    await callTool("update_keyword", {
      idempotency_key: "idem_update",
      keyword: "rank tracker api",
      keyword_id: publicId("kw"),
      schedule: {
        cron_expression: null,
        frequency: "weekly",
      },
      tags: ["api"],
      target_url: "/pricing",
    });
    await callTool("set_keyword_target_url", {
      idempotency_key: "idem_target",
      keyword_id: publicId("kw"),
      target_url: null,
    });
    await callTool("delete_keyword", {
      idempotency_key: "idem_delete",
      keyword_id: publicId("kw"),
    });

    expect(client.getKeyword).toHaveBeenCalledWith(publicId("kw"));
    expect(client.updateKeyword).toHaveBeenCalledWith(
      publicId("kw"),
      {
        keyword: "rank tracker api",
        schedule: {
          cron_expression: null,
          frequency: "weekly",
        },
        tags: ["api"],
        target_url: "/pricing",
      },
      { idempotencyKey: "idem_update" },
    );
    expect(client.setKeywordTargetUrl).toHaveBeenCalledWith(publicId("kw"), null, {
      idempotencyKey: "idem_target",
    });
    expect(client.deleteKeyword).toHaveBeenCalledWith(publicId("kw"), {
      idempotencyKey: "idem_delete",
    });
  });

  it("runs rank checks and reads rank history", async () => {
    const { callTool, client } = createToolHarness();
    client.runRankCheck.mockResolvedValueOnce(rankCheck());
    client.listRankChecks.mockResolvedValueOnce(listResponse([rankCheck()], "next"));
    client.getRankCheckResult.mockResolvedValueOnce(rankCheck());

    await callTool("run_rank_check", {
      idempotency_key: "idem_check",
      keyword_id: publicId("kw"),
      max_cost_cents: 5,
      provider_id: "dataforseo",
    });
    await callTool("run_rank_check", {
      keyword_id: publicId("kw"),
    });
    await callTool("run_rank_check", {
      async: true,
      keyword_id: publicId("kw"),
    });
    await callTool("run_rank_check", {
      async: true,
      idempotency_key: "idem_async",
      keyword_id: publicId("kw"),
      provider_id: "dataforseo",
    });
    await callTool("get_rank_history", {
      cursor: "cursor_1",
      keyword_id: publicId("kw"),
      limit: 10,
      since: "2026-01-01T00:00:00.000Z",
      status: "completed",
      until: "2026-01-31T00:00:00.000Z",
    });
    await callTool("get_rank_check_result", { check_id: publicId("check") });

    expect(client.runRankCheck).toHaveBeenCalledWith(
      publicId("kw"),
      { max_cost_cents: 5, provider_id: "dataforseo" },
      { idempotencyKey: "idem_check" },
    );
    expect(client.runRankCheck).toHaveBeenCalledWith(publicId("kw"), undefined, undefined);
    expect(client.runRankCheck).toHaveBeenCalledWith(publicId("kw"), undefined, { async: true });
    expect(client.runRankCheck).toHaveBeenCalledWith(
      publicId("kw"),
      { provider_id: "dataforseo" },
      { async: true, idempotencyKey: "idem_async" },
    );
    expect(client.listRankChecks).toHaveBeenCalledWith(publicId("kw"), {
      cursor: "cursor_1",
      limit: 10,
      since: "2026-01-01T00:00:00.000Z",
      status: "completed",
      until: "2026-01-31T00:00:00.000Z",
    });
    expect(client.getRankCheckResult).toHaveBeenCalledWith(publicId("check"));
  });

  it("forwards provider ids for server-side validation", async () => {
    const { callTool, client } = createToolHarness();
    client.runRankCheck.mockResolvedValueOnce(rankCheck());

    const result = await callTool("run_rank_check", {
      keyword_id: publicId("kw"),
      provider_id: "future-serp-provider",
    });

    expect(result.isError).toBeUndefined();
    expect(client.runRankCheck).toHaveBeenCalledWith(
      publicId("kw"),
      { provider_id: "future-serp-provider" },
      undefined,
    );
  });

  it("creates signals with optional metadata and idempotency keys", async () => {
    const { callTool, client } = createToolHarness();
    client.createSignal.mockResolvedValue(signal());

    await callTool("create_signal", {
      happened_at: "2026-01-06T00:00:00.000Z",
      idempotency_key: "idem_signal",
      keyword_id: publicId("kw"),
      payload: { commit: "abc123" },
      severity: "warning",
      source: "deploy",
      type: "deploy.completed",
      url: "https://example.com/releases/42",
    });
    await callTool("create_signal", {
      source: "api",
      type: "content.refreshed",
    });

    expect(client.createSignal).toHaveBeenNthCalledWith(
      1,
      {
        happened_at: "2026-01-06T00:00:00.000Z",
        keyword_id: publicId("kw"),
        payload: { commit: "abc123" },
        severity: "warning",
        source: "deploy",
        type: "deploy.completed",
        url: "https://example.com/releases/42",
      },
      { idempotencyKey: "idem_signal" },
    );
    expect(client.createSignal).toHaveBeenNthCalledWith(
      2,
      { source: "api", type: "content.refreshed" },
      undefined,
    );
  });

  it("rejects invalid signal types, sources, and payloads", async () => {
    const { callTool, client } = createToolHarness();

    const typeResult = await callTool("create_signal", {
      source: "api",
      type: "not-dot-separated",
    });
    const sourceResult = await callTool("create_signal", {
      source: "manual",
      type: "deploy.completed",
    });
    const payloadResult = await callTool("create_signal", {
      payload: { blob: "x".repeat(9 * 1024) },
      source: "api",
      type: "deploy.completed",
    });
    const serializationResult = await callTool("create_signal", {
      payload: { value: 1n },
      source: "api",
      type: "deploy.completed",
    });

    expect(typeResult.isError).toBe(true);
    expect(JSON.stringify(parsedContent(typeResult))).toContain("type must be dot-separated");
    expect(sourceResult.isError).toBe(true);
    expect(payloadResult.isError).toBe(true);
    expect(JSON.stringify(parsedContent(payloadResult))).toContain(
      "payload must serialize to 8KB or less.",
    );
    expect(serializationResult.isError).toBe(true);
    expect(JSON.stringify(parsedContent(serializationResult))).toContain(
      "payload must be JSON serializable.",
    );
    expect(client.createSignal).not.toHaveBeenCalled();
  });

  it("lists signals with source, type, and date range filters", async () => {
    const { callTool, client } = createToolHarness();
    client.listSignals.mockResolvedValue(listResponse([signal()], "signals_next"));

    await callTool("list_signals", {
      cursor: "signal_cursor",
      from: "2026-01-01T00:00:00.000Z",
      limit: 25,
      project_id: publicId("prj"),
      source: "rank_tracker",
      to: "2026-01-31T00:00:00.000Z",
      type: "deploy.completed",
    });
    await callTool("list_signals", { project_id: publicId("prj") });

    expect(client.listSignals).toHaveBeenNthCalledWith(1, publicId("prj"), {
      cursor: "signal_cursor",
      from: "2026-01-01T00:00:00.000Z",
      limit: 25,
      source: "rank_tracker",
      to: "2026-01-31T00:00:00.000Z",
      type: "deploy.completed",
    });
    expect(client.listSignals).toHaveBeenNthCalledWith(2, publicId("prj"), {});
  });

  it("reads analytics and triggers project traffic sync", async () => {
    const { callTool, client, configs } = createToolHarness();
    const snapshots = { offset: 0, rows: [], total_count: 0 };
    const queryStats = {
      connection: { id: publicId("conn", "b"), label: "Search Console", provider: "gsc" },
      rows: [],
    };
    const sync = {
      connections: 1,
      keyword_snapshots: 0,
      page_snapshots: 3,
      project_id: publicId("prj"),
      runs: [],
      skipped: [],
    };
    client.listTrafficSnapshots.mockResolvedValueOnce(snapshots);
    client.listSearchPerformanceQueryStats.mockResolvedValueOnce(queryStats);
    client.syncProjectTraffic.mockResolvedValueOnce(sync);

    await callTool("list_traffic_snapshots", {
      end_date: "2026-06-30",
      limit: 50,
      offset: 0,
      paths: ["/", "/pricing"],
      project_id: publicId("prj"),
      start_date: "2026-06-01",
    });
    await callTool("list_search_performance_query_stats", {
      clicks_min: 0,
      connection_id: publicId("conn", "b"),
      country: "usa",
      device: "mobile",
      dimensions: ["query", "page", "country", "device"],
      end_date: "2026-06-30",
      impressions_min: 10,
      limit: 100,
      offset: 100,
      page_path: "/pricing",
      page_path_match: "prefix",
      position_max: 3.5,
      project_id: publicId("prj"),
      query: "rank tracker",
      query_match: "contains",
      start_date: "2026-06-01",
    });
    const result = await callTool("sync_project_traffic", {
      idempotency_key: "sync_1",
      project_id: publicId("prj"),
    });

    expect(client.listTrafficSnapshots).toHaveBeenCalledWith(publicId("prj"), {
      endDate: "2026-06-30",
      limit: 50,
      offset: 0,
      paths: ["/", "/pricing"],
      startDate: "2026-06-01",
    });
    expect(client.listSearchPerformanceQueryStats).toHaveBeenCalledWith(publicId("prj"), {
      clicksMin: 0,
      connectionId: publicId("conn", "b"),
      country: "usa",
      device: "mobile",
      dimensions: ["query", "page", "country", "device"],
      endDate: "2026-06-30",
      impressionsMin: 10,
      limit: 100,
      offset: 100,
      pagePath: "/pricing",
      pagePathMatch: "prefix",
      positionMax: 3.5,
      query: "rank tracker",
      queryMatch: "contains",
      startDate: "2026-06-01",
    });
    expect(client.syncProjectTraffic).toHaveBeenCalledWith(publicId("prj"), {
      idempotencyKey: "sync_1",
    });
    expect(result.structuredContent).toEqual(sync);
    expect(configs.get("list_traffic_snapshots")?.description).toContain("project's own connected");
    expect(configs.get("list_search_performance_query_stats")?.description).toContain(
      "project's own connected",
    );
    expect(configs.get("sync_project_traffic")?.description).toContain("project's own connected");
  });

  it("lists provider rates and estimates costs", async () => {
    const { callTool, client } = createToolHarness();
    client.getProviderRates.mockResolvedValueOnce(dataResponse([providerRate()]));
    client.getCostEstimate.mockResolvedValue(dataResponse(costEstimate()));

    const ratesResult = await callTool("get_provider_rates");
    await callTool("get_cost_estimate", {
      devices: 2,
      frequency: "weekly",
      keywords: 100,
      locations: 3,
      option: "priority",
      plan: "starter",
      provider: "serpapi",
    });
    await callTool("get_cost_estimate", { keywords: 50 });

    expect(ratesResult.structuredContent).toEqual(dataResponse([providerRate()]));
    expect(client.getProviderRates).toHaveBeenCalledWith();
    expect(client.getCostEstimate).toHaveBeenNthCalledWith(1, {
      devices: 2,
      frequency: "weekly",
      keywords: 100,
      locations: 3,
      option: "priority",
      plan: "starter",
      provider: "serpapi",
    });
    expect(client.getCostEstimate).toHaveBeenNthCalledWith(2, { keywords: 50 });
  });

  it("reports cloud import compatibility from the anonymous preflight", async () => {
    const { callTool, client } = createToolHarness();
    const compatibility = {
      app_version: "1.42.0",
      latest_migration: "2026_07_01_add_cloud_import",
      schema_versions_supported: [5],
    };
    client.getCloudImportCompatibility.mockResolvedValueOnce(compatibility);

    const result = await callTool("get_cloud_import_compatibility");

    expect(result.structuredContent).toEqual(compatibility);
    expect(client.getCloudImportCompatibility).toHaveBeenCalledWith();
  });

  it("requires a keyword count within bounds for cost estimates", async () => {
    const { callTool, client } = createToolHarness();

    const missingResult = await callTool("get_cost_estimate", {});
    const boundsResult = await callTool("get_cost_estimate", { keywords: 100001 });

    expect(missingResult.isError).toBe(true);
    expect(boundsResult.isError).toBe(true);
    expect(client.getCostEstimate).not.toHaveBeenCalled();
  });

  it("bulk updates keywords with operation-specific payloads", async () => {
    const { callTool, client } = createToolHarness();
    client.bulkUpdateKeywords.mockResolvedValue({ operation: "add_tags", results: [] });

    await callTool("bulk_update_keywords", {
      idempotency_key: "idem_bulk",
      keyword_ids: [publicId("kw"), publicId("kw", "b")],
      operation: "add_tags",
      tags: ["seo"],
    });
    await callTool("bulk_update_keywords", {
      keyword_ids: [publicId("kw")],
      operation: "set_frequency",
      schedule: {
        cron_expression: "0 7 * * 1",
        frequency: "custom_cron",
        timezone: "Europe/Warsaw",
      },
    });
    await callTool("bulk_update_keywords", {
      keyword_ids: [publicId("kw")],
      operation: "set_target_url",
      target_url: null,
    });
    await callTool("bulk_update_keywords", {
      keyword_ids: [publicId("kw")],
      operation: "delete",
    });

    expect(client.bulkUpdateKeywords).toHaveBeenNthCalledWith(
      1,
      {
        keyword_ids: [publicId("kw"), publicId("kw", "b")],
        operation: "add_tags",
        tags: ["seo"],
      },
      { idempotencyKey: "idem_bulk" },
    );
    expect(client.bulkUpdateKeywords).toHaveBeenNthCalledWith(
      2,
      {
        keyword_ids: [publicId("kw")],
        operation: "set_frequency",
        schedule: {
          cron_expression: "0 7 * * 1",
          frequency: "custom_cron",
          timezone: "Europe/Warsaw",
        },
      },
      undefined,
    );
    expect(client.bulkUpdateKeywords).toHaveBeenNthCalledWith(
      3,
      {
        keyword_ids: [publicId("kw")],
        operation: "set_target_url",
        target_url: null,
      },
      undefined,
    );
    expect(client.bulkUpdateKeywords).toHaveBeenNthCalledWith(
      4,
      {
        keyword_ids: [publicId("kw")],
        operation: "delete",
      },
      undefined,
    );
  });

  it("manages alert rules and lists triggered alerts", async () => {
    const { callTool, client } = createToolHarness();
    client.listAlertRules.mockResolvedValueOnce(listResponse([alertRule()], "rules_next"));
    client.createAlertRule.mockResolvedValueOnce(alertRule({ id: publicId("alr", "b") }));
    client.updateAlertRule.mockResolvedValueOnce(alertRule({ enabled: false }));
    client.deleteAlertRule.mockResolvedValueOnce({ deleted: true });
    client.listTriggeredAlerts.mockResolvedValueOnce(
      listResponse([triggeredAlert()], "alerts_next"),
    );

    await callTool("list_alert_rules", {
      cursor: "cursor_1",
      limit: 10,
      project_id: publicId("prj"),
    });
    await callTool("create_alert_rule", {
      channels: ["email", "webhook"],
      condition_type: "threshold",
      idempotency_key: "idem_alert",
      name: "Ranking drop",
      project_id: publicId("prj"),
      severity: "warning",
      target_type: "all",
      threshold_position: 10,
    });
    await callTool("update_alert_rule", {
      condition_type: "threshold",
      enabled: false,
      name: "Ranking drop",
      rule_id: publicId("alr"),
      severity: "info",
      target_type: "all",
      threshold_position: 9,
    });
    await callTool("delete_alert_rule", {
      idempotency_key: "idem_delete_rule",
      rule_id: publicId("alr"),
    });
    await callTool("list_triggered_alerts", {
      limit: 5,
      project_id: publicId("prj"),
    });

    expect(client.listAlertRules).toHaveBeenCalledWith(publicId("prj"), {
      cursor: "cursor_1",
      limit: 10,
    });
    expect(client.createAlertRule).toHaveBeenCalledWith(
      publicId("prj"),
      {
        channels: ["email", "webhook"],
        condition_type: "threshold",
        name: "Ranking drop",
        severity: "warning",
        target_type: "all",
        threshold_position: 10,
      },
      { idempotencyKey: "idem_alert" },
    );
    expect(client.updateAlertRule).toHaveBeenCalledWith(
      publicId("alr"),
      {
        condition_type: "threshold",
        enabled: false,
        name: "Ranking drop",
        severity: "info",
        target_type: "all",
        threshold_position: 9,
      },
      undefined,
    );
    expect(client.deleteAlertRule).toHaveBeenCalledWith(publicId("alr"), {
      idempotencyKey: "idem_delete_rule",
    });
    expect(client.listTriggeredAlerts).toHaveBeenCalledWith(publicId("prj"), { limit: 5 });
  });

  it("mutes alerts and marks project alerts read for the whole team", async () => {
    const { callTool, client, configs } = createToolHarness();
    const muteResult = { muted: true, snoozed_until: "2026-07-23T10:00:00.000Z" };
    const readResult = { updated: 3 };
    client.muteTriggeredAlert.mockResolvedValueOnce(muteResult);
    client.markProjectAlertsRead.mockResolvedValueOnce(readResult);

    await expect(
      callTool("mute_triggered_alert", {
        alert_id: publicId("al"),
        idempotency_key: "idem_mute",
        project_id: publicId("prj"),
      }),
    ).resolves.toMatchObject({ structuredContent: muteResult });
    await expect(
      callTool("mark_project_alerts_read", {
        project_id: publicId("prj"),
      }),
    ).resolves.toMatchObject({ structuredContent: readResult });

    expect(client.muteTriggeredAlert).toHaveBeenCalledWith(publicId("prj"), publicId("al"), {
      idempotencyKey: "idem_mute",
    });
    expect(client.markProjectAlertsRead).toHaveBeenCalledWith(publicId("prj"), undefined);
    expect(configs.get("mute_triggered_alert")?.description).toContain("whole project team");
    expect(configs.get("mark_project_alerts_read")?.description).toContain("whole project team");
  });

  it("lists team members and manages team invites", async () => {
    const { callTool, client } = createToolHarness();
    client.listTeamMembers.mockResolvedValueOnce(listResponse([teamMember()], "members_next"));
    client.listTeamInvites.mockResolvedValueOnce(listResponse([teamInvite()], "invites_next"));
    client.createTeamInvite.mockResolvedValueOnce({
      expires_at: "2026-01-14T00:00:00.000Z",
      id: publicId("inv", "b"),
      invite_link: "https://bisibility.test/invite/raw",
    });
    client.revokeTeamInvite.mockResolvedValueOnce({ id: publicId("inv") });

    await callTool("list_team_members", {
      cursor: "member_cursor",
      limit: 25,
      project_id: publicId("prj"),
    });
    await callTool("list_team_invites", {
      limit: 5,
      project_id: publicId("prj"),
    });
    await callTool("create_team_invite", {
      email: "new@example.com",
      idempotency_key: "idem_invite",
      project_id: publicId("prj"),
      role: "viewer",
    });
    await callTool("revoke_team_invite", {
      idempotency_key: "idem_revoke_invite",
      invite_id: publicId("inv"),
      project_id: publicId("prj"),
    });

    expect(client.listTeamMembers).toHaveBeenCalledWith(publicId("prj"), {
      cursor: "member_cursor",
      limit: 25,
    });
    expect(client.listTeamInvites).toHaveBeenCalledWith(publicId("prj"), { limit: 5 });
    expect(client.createTeamInvite).toHaveBeenCalledWith(
      publicId("prj"),
      { email: "new@example.com", role: "viewer" },
      { idempotencyKey: "idem_invite" },
    );
    expect(client.revokeTeamInvite).toHaveBeenCalledWith(publicId("prj"), publicId("inv"), {
      idempotencyKey: "idem_revoke_invite",
    });
  });

  it("updates and removes team members and resends invites", async () => {
    const { callTool, client, configs } = createToolHarness();
    client.resendTeamInvite.mockResolvedValueOnce({
      expires_at: "2026-07-29T10:00:00.000Z",
      id: publicId("inv"),
      invite_link: "https://bisibility.test/invite/new-token",
    });
    client.updateTeamMemberRole.mockResolvedValueOnce({ id: publicId("mbr"), role: "viewer" });
    client.removeTeamMember.mockResolvedValueOnce({ id: publicId("mbr") });

    await callTool("resend_team_invite", {
      idempotency_key: "resend_1",
      invite_id: publicId("inv"),
      project_id: publicId("prj"),
    });
    await callTool("update_team_member_role", {
      idempotency_key: "role_1",
      member_id: publicId("mbr"),
      project_id: publicId("prj"),
      role: "viewer",
    });
    await callTool("remove_team_member", {
      idempotency_key: "remove_1",
      member_id: publicId("mbr"),
      project_id: publicId("prj"),
    });

    expect(client.resendTeamInvite).toHaveBeenCalledWith(publicId("prj"), publicId("inv"), {
      idempotencyKey: "resend_1",
    });
    expect(client.updateTeamMemberRole).toHaveBeenCalledWith(
      publicId("prj"),
      publicId("mbr"),
      { role: "viewer" },
      { idempotencyKey: "role_1" },
    );
    expect(client.removeTeamMember).toHaveBeenCalledWith(publicId("prj"), publicId("mbr"), {
      idempotencyKey: "remove_1",
    });
    expect(configs.get("remove_team_member")?.description).toContain("Confirm the user's intent");
    expect(configs.get("update_team_member_role")?.description).toContain(
      "Ownership transfer remains UI-only",
    );
  });

  it("manages provider connections and settings", async () => {
    const { callTool, client } = createToolHarness();
    const testResult = { balance: 15.25, message: "Connected.", ok: true };
    client.listProviders.mockResolvedValueOnce(listResponse([provider()], "providers_next"));
    client.connectProvider.mockResolvedValue(providerConnection());
    client.testProviderConnection.mockResolvedValue(testResult);
    client.updateProviderSettings.mockResolvedValueOnce(providerConnection({ priority: 25 }));
    client.setProviderEnabled.mockResolvedValueOnce(providerConnection({ enabled: false }));
    client.setProviderPriority.mockResolvedValueOnce(providerConnection({ priority: 20 }));
    client.setPrimaryProvider.mockResolvedValueOnce(providerConnection({ is_primary: false }));
    client.disconnectProvider.mockResolvedValueOnce({ ok: true });

    await callTool("list_providers", {
      cursor: "provider_cursor",
      limit: 20,
      project_id: publicId("prj"),
    });
    await callTool("connect_provider", {
      cost_per_check: 0.01,
      credentials: { api_key: "secret" },
      idempotency_key: "idem_provider",
      primary: true,
      priority: 0,
      project_id: publicId("prj"),
      provider_id: "serpapi",
    });
    await callTool("connect_provider", {
      project_id: publicId("prj"),
      provider_id: "serpapi",
    });
    await callTool("test_provider_connection", {
      credentials: { api_key: "secret" },
      project_id: publicId("prj"),
      provider_id: "serpapi",
    });
    await callTool("test_provider_connection", {
      project_id: publicId("prj"),
      provider_id: "serpapi",
    });
    await callTool("update_provider_settings", {
      enabled: false,
      priority: 25,
      project_id: publicId("prj"),
      provider_id: "serpapi",
    });
    await callTool("set_provider_enabled", {
      enabled: false,
      idempotency_key: "idem_enabled",
      project_id: publicId("prj"),
      provider_id: "serpapi",
    });
    await callTool("set_provider_priority", {
      priority: 20,
      project_id: publicId("prj"),
      provider_id: "serpapi",
    });
    await callTool("set_primary_provider", {
      primary: false,
      project_id: publicId("prj"),
      provider_id: "serpapi",
    });
    await callTool("disconnect_provider", {
      idempotency_key: "idem_disconnect",
      project_id: publicId("prj"),
      provider_id: "serpapi",
    });

    expect(client.listProviders).toHaveBeenCalledWith(publicId("prj"), {
      cursor: "provider_cursor",
      limit: 20,
    });
    expect(client.connectProvider).toHaveBeenNthCalledWith(
      1,
      publicId("prj"),
      "serpapi",
      {
        cost_per_check: 0.01,
        credentials: { api_key: "secret" },
        primary: true,
        priority: 0,
      },
      { idempotencyKey: "idem_provider" },
    );
    expect(client.connectProvider).toHaveBeenNthCalledWith(
      2,
      publicId("prj"),
      "serpapi",
      undefined,
      undefined,
    );
    expect(client.testProviderConnection).toHaveBeenNthCalledWith(1, publicId("prj"), "serpapi", {
      credentials: { api_key: "secret" },
    });
    expect(client.testProviderConnection).toHaveBeenNthCalledWith(
      2,
      publicId("prj"),
      "serpapi",
      undefined,
    );
    expect(client.updateProviderSettings).toHaveBeenCalledWith(
      publicId("prj"),
      "serpapi",
      { enabled: false, priority: 25 },
      undefined,
    );
    expect(client.setProviderEnabled).toHaveBeenCalledWith(publicId("prj"), "serpapi", false, {
      idempotencyKey: "idem_enabled",
    });
    expect(client.setProviderPriority).toHaveBeenCalledWith(
      publicId("prj"),
      "serpapi",
      20,
      undefined,
    );
    expect(client.setPrimaryProvider).toHaveBeenCalledWith(
      publicId("prj"),
      "serpapi",
      false,
      undefined,
    );
    expect(client.disconnectProvider).toHaveBeenCalledWith(publicId("prj"), "serpapi", {
      idempotencyKey: "idem_disconnect",
    });
  });

  it("connects and tests self-hosted analytics providers with an endpoint credential", async () => {
    const { callTool, client, configs } = createToolHarness();
    client.connectProvider.mockResolvedValueOnce(
      providerConnection({ kind: "analytics", provider: "plausible" }),
    );
    client.testProviderConnection.mockResolvedValueOnce({
      message: "Connected \u00b7 example.com.",
      ok: true,
    });

    await callTool("connect_provider", {
      credentials: {
        api_key: "plausible-key",
        endpoint: "https://plausible.example.com/api",
        login: "example.com",
      },
      project_id: publicId("prj"),
      provider_id: "plausible",
    });
    await callTool("test_provider_connection", {
      credentials: { endpoint: "https://plausible.example.com/api" },
      project_id: publicId("prj"),
      provider_id: "plausible",
    });

    expect(client.connectProvider).toHaveBeenCalledWith(
      publicId("prj"),
      "plausible",
      {
        credentials: {
          api_key: "plausible-key",
          endpoint: "https://plausible.example.com/api",
          login: "example.com",
        },
      },
      undefined,
    );
    expect(client.testProviderConnection).toHaveBeenCalledWith(publicId("prj"), "plausible", {
      credentials: { endpoint: "https://plausible.example.com/api" },
    });

    const siteCredentialSentence =
      "credentials.login is the site domain configured in Plausible (site_id";

    expect(configs.get("connect_provider")?.description).toContain(siteCredentialSentence);
    expect(configs.get("connect_provider")?.description).toContain(
      "defaults to the project domain when omitted; credentials.api_key is the Stats API token",
    );
    expect(configs.get("test_provider_connection")?.description).toContain(siteCredentialSentence);
    expect(configs.get("test_provider_connection")?.description).toContain(
      'A successful test returns message "Connected." or "Connected \u00b7 <detail>." for ' +
        "analytics providers.",
    );
  });

  it.each(["pagespeed", "future_provider"])(
    "forwards provider %s for server-side validation",
    async (providerId) => {
      const { callTool, client } = createToolHarness();
      client.connectProvider.mockResolvedValueOnce(providerConnection());

      const result = await callTool("connect_provider", {
        project_id: publicId("prj"),
        provider_id: providerId,
      });

      expect(result.isError).toBeUndefined();
      expect(client.connectProvider).toHaveBeenCalledWith(
        publicId("prj"),
        providerId,
        undefined,
        undefined,
      );
    },
  );

  it("lists, creates, and deletes saved keywords", async () => {
    const { callTool, client } = createToolHarness();
    client.listSavedKeywords.mockResolvedValueOnce(listResponse([], "saved_next"));
    client.createSavedKeywords.mockResolvedValueOnce({
      duplicate_count: 1,
      results: [
        { keyword: "rank tracker", status: "created" },
        { keyword: "already tracked", status: "skipped" },
      ],
      saved_count: 1,
    });
    client.deleteSavedKeyword.mockResolvedValueOnce({ removed_count: 1 });

    await callTool("list_saved_keywords", {
      cursor: "saved_cursor",
      limit: 10,
      project_id: publicId("prj"),
    });
    await callTool("create_saved_keywords", {
      idempotency_key: "idem_saved",
      keywords: ["rank tracker", { keyword: "already tracked", location: "US" }],
      project_id: publicId("prj"),
    });
    await callTool("delete_saved_keyword", {
      idempotency_key: "idem_delete_saved",
      project_id: publicId("prj"),
      saved_keyword_id: publicId("svkw"),
    });

    expect(client.listSavedKeywords).toHaveBeenCalledWith(publicId("prj"), {
      cursor: "saved_cursor",
      limit: 10,
    });
    expect(client.createSavedKeywords).toHaveBeenCalledWith(
      publicId("prj"),
      { keywords: ["rank tracker", { keyword: "already tracked", location: "US" }] },
      { idempotencyKey: "idem_saved" },
    );
    expect(client.deleteSavedKeyword).toHaveBeenCalledWith(publicId("prj"), publicId("svkw"), {
      idempotencyKey: "idem_delete_saved",
    });
  });

  it("manages saved views and competitors", async () => {
    const { callTool, client } = createToolHarness();
    client.listSavedViews.mockResolvedValueOnce(listResponse([savedView()], "views_next"));
    client.createSavedView.mockResolvedValueOnce(savedView({ id: publicId("viw", "b") }));
    client.deleteSavedView.mockResolvedValueOnce({ deleted: true });
    client.listCompetitors.mockResolvedValueOnce(competitorListResponse());
    client.addCompetitor.mockResolvedValueOnce(competitor({ label: null }));
    client.removeCompetitor.mockResolvedValueOnce({ removed: true });

    await callTool("list_saved_views", {
      cursor: "view_cursor",
      limit: 2,
      project_id: publicId("prj"),
      surface: "competitors",
    });
    await callTool("create_saved_view", {
      config: competitorSavedViewConfig,
      idempotency_key: "idem_view",
      name: "Competitor market",
      project_id: publicId("prj"),
      surface: "competitors",
    });
    await callTool("delete_saved_view", {
      idempotency_key: "idem_delete_view",
      project_id: publicId("prj"),
      view_id: publicId("viw"),
    });
    await callTool("list_competitors", {
      cursor: "competitor_cursor",
      limit: 25,
      project_id: publicId("prj"),
    });
    await callTool("add_competitor", {
      domain: "https://competitor.example.com",
      idempotency_key: "idem_competitor",
      project_id: publicId("prj"),
    });
    await callTool("remove_competitor", {
      competitor_id: publicId("cmp"),
      idempotency_key: "idem_remove_competitor",
      project_id: publicId("prj"),
    });

    expect(client.listSavedViews).toHaveBeenCalledWith(publicId("prj"), {
      cursor: "view_cursor",
      limit: 2,
      surface: "competitors",
    });
    expect(client.createSavedView).toHaveBeenCalledWith(
      publicId("prj"),
      { config: competitorSavedViewConfig, name: "Competitor market", surface: "competitors" },
      { idempotencyKey: "idem_view" },
    );
    expect(client.deleteSavedView).toHaveBeenCalledWith(publicId("prj"), publicId("viw"), {
      idempotencyKey: "idem_delete_view",
    });
    expect(client.listCompetitors).toHaveBeenCalledWith(publicId("prj"), {
      cursor: "competitor_cursor",
      limit: 25,
    });
    expect(client.addCompetitor).toHaveBeenCalledWith(
      publicId("prj"),
      { domain: "https://competitor.example.com" },
      { idempotencyKey: "idem_competitor" },
    );
    expect(client.removeCompetitor).toHaveBeenCalledWith(publicId("prj"), publicId("cmp"), {
      idempotencyKey: "idem_remove_competitor",
    });
  });

  it("creates a current keyword saved view without legacy market filters", async () => {
    const { callTool, client } = createToolHarness();
    client.createSavedView.mockResolvedValueOnce(savedView({ name: "France AI" }));

    const config = {
      ...savedViewConfig,
      filters: { ...savedViewConfig.filters, intents: ["commercial"], serp: ["ai", "shopping"] },
      search: "",
    };

    const result = await callTool("create_saved_view", {
      config,
      name: "France AI",
      project_id: publicId("prj"),
    });

    expect(result.isError).toBeUndefined();
    expect(client.createSavedView).toHaveBeenCalledWith(
      publicId("prj"),
      { config, name: "France AI" },
      undefined,
    );
  });

  it.each([true, false])("forwards the AI Overview shown filter set to %s", async (shown) => {
    const { callTool, client } = createToolHarness();
    const config = {
      ...savedViewConfig,
      filters: { ...savedViewConfig.filters, ai_overview_shown: shown },
    };
    client.createSavedView.mockResolvedValueOnce(savedView({ config }));

    const result = await callTool("create_saved_view", {
      config,
      name: "AI Overviews",
      project_id: publicId("prj"),
    });

    expect(result.isError).toBeUndefined();
    expect(result.structuredContent).toMatchObject({ config });
    expect(client.createSavedView).toHaveBeenCalledWith(
      publicId("prj"),
      { config, name: "AI Overviews" },
      undefined,
    );
  });

  it("gets and updates notification preferences", async () => {
    const { callTool, client } = createToolHarness();
    client.getNotificationPreferences.mockResolvedValueOnce(notificationPreferences());
    client.updateNotificationPreferences.mockResolvedValueOnce(
      notificationPreferences({ alert_email: false, alert_slack: true }),
    );

    await callTool("get_notification_preferences", { project_id: publicId("prj") });
    await callTool("update_notification_preferences", {
      alert_email: false,
      alert_slack: true,
      idempotency_key: "idem_prefs",
      project_id: publicId("prj"),
    });

    expect(client.getNotificationPreferences).toHaveBeenCalledWith(publicId("prj"));
    expect(client.updateNotificationPreferences).toHaveBeenCalledWith(
      publicId("prj"),
      { alert_email: false, alert_slack: true },
      { idempotencyKey: "idem_prefs" },
    );
  });

  it("lists, mints, and revokes migration tokens", async () => {
    const { callTool, client } = createToolHarness();
    client.listMigrationTokens.mockResolvedValueOnce(
      migrationTokenListResponse([activeMigrationToken()]),
    );
    client.mintMigrationToken.mockResolvedValue(issuedMigrationToken());
    client.revokeMigrationToken.mockResolvedValueOnce({
      id: publicId("ferry"),
      revoked_at: "2026-01-08T00:30:00.000Z",
    });

    await callTool("list_migration_tokens", {
      limit: 1,
      project_id: publicId("prj"),
    });
    await callTool("mint_migration_token", {
      idempotency_key: "idem_mint",
      project_id: publicId("prj"),
    });
    await callTool("mint_migration_token", {
      project_id: publicId("prj"),
      scope: "keywords",
    });
    await callTool("revoke_migration_token", {
      idempotency_key: "idem_revoke_token",
      project_id: publicId("prj"),
      token_id: publicId("ferry"),
    });

    expect(client.listMigrationTokens).toHaveBeenCalledWith(publicId("prj"), { limit: 1 });
    expect(client.mintMigrationToken).toHaveBeenNthCalledWith(1, publicId("prj"), undefined, {
      idempotencyKey: "idem_mint",
    });
    expect(client.mintMigrationToken).toHaveBeenNthCalledWith(
      2,
      publicId("prj"),
      { scope: "keywords" },
      undefined,
    );
    expect(client.revokeMigrationToken).toHaveBeenCalledWith(publicId("prj"), publicId("ferry"), {
      idempotencyKey: "idem_revoke_token",
    });
  });

  it("returns tool errors for validation failures without calling the SDK", async () => {
    const { callTool, client } = createToolHarness();

    const result = await callTool("list_keywords", {
      limit: 500,
      project_id: publicId("prj"),
    });

    expect(result.isError).toBe(true);
    expect(parsedContent(result)).toMatchObject({
      error: {
        name: "ZodError",
      },
    });
    expect(client.listKeywords).not.toHaveBeenCalled();
  });

  it("requires explicit target_url when setting target URLs in bulk", async () => {
    const { callTool, client } = createToolHarness();

    const result = await callTool("bulk_update_keywords", {
      keyword_ids: [publicId("kw")],
      operation: "set_target_url",
    });

    expect(result.isError).toBe(true);
    expect(JSON.stringify(parsedContent(result))).toContain("target_url is required");
    expect(client.bulkUpdateKeywords).not.toHaveBeenCalled();
  });

  it("requires provider settings and notification updates to include a value", async () => {
    const { callTool, client } = createToolHarness();

    const providerResult = await callTool("update_provider_settings", {
      project_id: publicId("prj"),
      provider_id: "serpapi",
    });
    const notificationResult = await callTool("update_notification_preferences", {
      project_id: publicId("prj"),
    });

    expect(providerResult.isError).toBe(true);
    expect(JSON.stringify(parsedContent(providerResult))).toContain(
      "At least one provider setting is required.",
    );
    expect(notificationResult.isError).toBe(true);
    expect(JSON.stringify(parsedContent(notificationResult))).toContain(
      "At least one notification preference is required.",
    );
    expect(client.updateProviderSettings).not.toHaveBeenCalled();
    expect(client.updateNotificationPreferences).not.toHaveBeenCalled();
  });

  it("returns tool errors when SDK calls fail", async () => {
    const { callTool, client } = createToolHarness();
    const error = Object.assign(new Error("API key scope does not allow this operation."), {
      name: "BisibilityApiError",
      problem: { detail: "Forbidden" },
      status: 403,
    });
    client.listProjects.mockRejectedValueOnce(error);

    const result = await callTool("list_projects");

    expect(result.isError).toBe(true);
    expect(parsedContent(result)).toEqual({
      error: {
        message: "API key scope does not allow this operation.",
        name: "BisibilityApiError",
        problem: { detail: "Forbidden" },
        status: 403,
      },
    });
  });
});

import type { BisibilityClient } from "@bisibility/sdk";
import { promptTrackerSchemas } from "./prompt-tracker-schemas.js";
import { type BisibilityToolClient, registerTool } from "./tools.js";

export function registerPromptTrackerRunTools(
  registration: Parameters<typeof registerTool>[0],
  client: BisibilityToolClient,
) {
  registerTool(
    registration,
    "preview_prompt_tracker_run",
    {
      access: "read",
      group: "prompt-tracker",
      description:
        "Review capability, credentials, budget and price before a paid Prompt Tracker run. Preview never submits a provider task.",
      destructive: false,
      inputSchema: promptTrackerSchemas.previewPromptTrackerRun,
      publishClosedSchema: true,
      title: "Preview Prompt Tracker run",
    },
    async (input) => {
      const { project_id, ...payload } = input;
      return client.previewPromptTrackerRun(
        input.project_id,
        payload as Parameters<BisibilityClient["previewPromptTrackerRun"]>[1],
      );
    },
  );
  registerTool(
    registration,
    "create_prompt_tracker_run",
    {
      access: "write",
      group: "prompt-tracker",
      description:
        "Manage project-scoped Prompt Tracker. Preserve immutable revisions, explicit budget consent, and stable retry keys. This does not start an automatic paid baseline.",
      destructive: false,
      inputSchema: promptTrackerSchemas.createPromptTrackerRun,
      publishClosedSchema: true,
      title: "Create Prompt Tracker run",
    },
    async (input) => {
      const { project_id, idempotency_key, ...payload } = input;
      return client.createPromptTrackerRun(
        input.project_id,
        payload as Parameters<BisibilityClient["createPromptTrackerRun"]>[1],
        { idempotencyKey: input.idempotency_key },
      );
    },
  );
  registerTool(
    registration,
    "list_prompt_tracker_runs",
    {
      access: "read",
      group: "prompt-tracker",
      description:
        "Read project-scoped Prompt Tracker evidence with original provenance, partial states, and cost uncertainty.",
      destructive: false,
      inputSchema: promptTrackerSchemas.listPromptTrackerRuns,
      publishClosedSchema: true,
      title: "List Prompt Tracker runs",
    },
    async (input) => {
      const { project_id, ...payload } = input;
      return client.listPromptTrackerRuns(
        input.project_id,
        payload as Parameters<BisibilityClient["listPromptTrackerRuns"]>[1],
      );
    },
  );
  registerTool(
    registration,
    "get_prompt_tracker_run",
    {
      access: "read",
      group: "prompt-tracker",
      description:
        "Read project-scoped Prompt Tracker evidence with original provenance, partial states, and cost uncertainty.",
      destructive: false,
      inputSchema: promptTrackerSchemas.getPromptTrackerRun,
      publishClosedSchema: true,
      title: "Get Prompt Tracker run",
    },
    async (input) => {
      return client.getPromptTrackerRun(input.project_id, input.run_id);
    },
  );
  registerTool(
    registration,
    "list_prompt_tracker_samples",
    {
      access: "read",
      group: "prompt-tracker",
      description:
        "Read project-scoped Prompt Tracker evidence with original provenance, partial states, and cost uncertainty.",
      destructive: false,
      inputSchema: promptTrackerSchemas.listPromptTrackerSamples,
      publishClosedSchema: true,
      title: "List Prompt Tracker samples",
    },
    async (input) => {
      const { project_id, run_id, ...payload } = input;
      return client.listPromptTrackerSamples(
        input.project_id,
        input.run_id,
        payload as Parameters<BisibilityClient["listPromptTrackerSamples"]>[2],
      );
    },
  );
  registerTool(
    registration,
    "cancel_prompt_tracker_run",
    {
      access: "write",
      group: "prompt-tracker",
      description:
        "Manage project-scoped Prompt Tracker. Preserve immutable revisions, explicit budget consent, and stable retry keys. This does not start an automatic paid baseline.",
      destructive: false,
      inputSchema: promptTrackerSchemas.cancelPromptTrackerRun,
      publishClosedSchema: true,
      title: "Cancel Prompt Tracker run",
    },
    async (input) => {
      return client.cancelPromptTrackerRun(input.project_id, input.run_id);
    },
  );
  registerTool(
    registration,
    "retry_prompt_tracker_run",
    {
      access: "write",
      group: "prompt-tracker",
      description:
        "Manage project-scoped Prompt Tracker. Preserve immutable revisions, explicit budget consent, and stable retry keys. This does not start an automatic paid baseline.",
      destructive: false,
      inputSchema: promptTrackerSchemas.retryPromptTrackerRun,
      publishClosedSchema: true,
      title: "Retry Prompt Tracker run",
    },
    async (input) => {
      const { project_id, run_id, idempotency_key, ...payload } = input;
      return client.retryPromptTrackerRun(
        input.project_id,
        input.run_id,
        payload as Parameters<BisibilityClient["retryPromptTrackerRun"]>[2],
        { idempotencyKey: input.idempotency_key },
      );
    },
  );
  registerTool(
    registration,
    "get_prompt_tracker_history",
    {
      access: "read",
      group: "prompt-tracker",
      description:
        "Read project-scoped Prompt Tracker evidence with original provenance, partial states, and cost uncertainty.",
      destructive: false,
      inputSchema: promptTrackerSchemas.getPromptTrackerHistory,
      publishClosedSchema: true,
      title: "Get Prompt Tracker history",
    },
    async (input) => {
      const { project_id, ...payload } = input;
      return client.getPromptTrackerHistory(
        input.project_id,
        payload as Parameters<BisibilityClient["getPromptTrackerHistory"]>[1],
      );
    },
  );
  registerTool(
    registration,
    "get_prompt_tracker_trends",
    {
      access: "read",
      group: "prompt-tracker",
      description:
        "Read project-scoped Prompt Tracker evidence with original provenance, partial states, and cost uncertainty.",
      destructive: false,
      inputSchema: promptTrackerSchemas.getPromptTrackerTrends,
      publishClosedSchema: true,
      title: "Get Prompt Tracker trends",
    },
    async (input) => {
      const { project_id, ...payload } = input;
      return client.getPromptTrackerTrends(
        input.project_id,
        payload as Parameters<BisibilityClient["getPromptTrackerTrends"]>[1],
      );
    },
  );
  registerTool(
    registration,
    "export_prompt_tracker_evidence",
    {
      access: "read",
      group: "prompt-tracker",
      description:
        "Read project-scoped Prompt Tracker evidence with original provenance, partial states, and cost uncertainty.",
      destructive: false,
      inputSchema: promptTrackerSchemas.exportPromptTrackerEvidence,
      publishClosedSchema: true,
      title: "Export Prompt Tracker evidence",
    },
    async (input) => {
      const { project_id, ...payload } = input;
      return client.exportPromptTrackerEvidence(
        input.project_id,
        payload as Parameters<BisibilityClient["exportPromptTrackerEvidence"]>[1],
      );
    },
  );
  registerTool(
    registration,
    "suggest_prompt_research_prompts",
    {
      access: "read",
      group: "prompt-research",
      description:
        "Read the complete project context and authoritative competitors for explicit review. Returned manual templates are heuristics with no measured popularity. This never generates with a model, saves a prompt or starts paid provider work.",
      destructive: false,
      inputSchema: promptTrackerSchemas.suggestPromptResearchPrompts,
      publishClosedSchema: true,
      title: "Suggest Prompt Research prompts",
    },
    async (input) => {
      return client.suggestPromptResearchPrompts(input.project_id);
    },
  );
  registerTool(
    registration,
    "accept_prompt_research_suggestions",
    {
      access: "write",
      group: "prompt-research",
      description:
        "Manage project-scoped Prompt Research. Preserve immutable revisions, explicit budget consent, and stable retry keys. This does not start an automatic paid baseline.",
      destructive: false,
      inputSchema: promptTrackerSchemas.acceptPromptResearchSuggestions,
      publishClosedSchema: true,
      title: "Accept Prompt Research suggestions",
    },
    async (input) => {
      const { project_id, ...payload } = input;
      return client.acceptPromptResearchSuggestions(
        input.project_id,
        payload as Parameters<BisibilityClient["acceptPromptResearchSuggestions"]>[1],
      );
    },
  );
}

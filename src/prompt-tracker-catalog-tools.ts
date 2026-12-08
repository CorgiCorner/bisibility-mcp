import type { BisibilityClient } from "@bisibility/sdk";
import { promptTrackerSchemas } from "./prompt-tracker-schemas.js";
import { type BisibilityToolClient, registerTool } from "./tools.js";

export function registerPromptTrackerCatalogTools(
  registration: Parameters<typeof registerTool>[0],
  client: BisibilityToolClient,
) {
  registerTool(
    registration,
    "list_prompt_tracker_topics",
    {
      access: "read",
      group: "prompt-tracker",
      description:
        "Read project-scoped Prompt Tracker evidence with original provenance, partial states, and cost uncertainty.",
      destructive: false,
      inputSchema: promptTrackerSchemas.listPromptTrackerTopics,
      publishClosedSchema: true,
      title: "List Prompt Tracker topics",
    },
    async (input) => {
      const { project_id, ...payload } = input;
      return client.listPromptTrackerTopics(
        input.project_id,
        payload as Parameters<BisibilityClient["listPromptTrackerTopics"]>[1],
      );
    },
  );
  registerTool(
    registration,
    "create_prompt_tracker_topic",
    {
      access: "write",
      group: "prompt-tracker",
      description:
        "Manage project-scoped Prompt Tracker. Preserve immutable revisions, explicit budget consent, and stable retry keys. This does not start an automatic paid baseline.",
      destructive: false,
      inputSchema: promptTrackerSchemas.createPromptTrackerTopic,
      publishClosedSchema: true,
      title: "Create Prompt Tracker topic",
    },
    async (input) => {
      const { project_id, ...payload } = input;
      return client.createPromptTrackerTopic(
        input.project_id,
        payload as Parameters<BisibilityClient["createPromptTrackerTopic"]>[1],
      );
    },
  );
  registerTool(
    registration,
    "update_prompt_tracker_topic",
    {
      access: "write",
      group: "prompt-tracker",
      description:
        "Manage project-scoped Prompt Tracker. Preserve immutable revisions, explicit budget consent, and stable retry keys. This does not start an automatic paid baseline.",
      destructive: false,
      inputSchema: promptTrackerSchemas.updatePromptTrackerTopic,
      publishClosedSchema: true,
      title: "Update Prompt Tracker topic",
    },
    async (input) => {
      const { project_id, topic_id, ...payload } = input;
      return client.updatePromptTrackerTopic(
        input.project_id,
        input.topic_id,
        payload as Parameters<BisibilityClient["updatePromptTrackerTopic"]>[2],
      );
    },
  );
  registerTool(
    registration,
    "archive_prompt_tracker_topic",
    {
      access: "write",
      group: "prompt-tracker",
      description:
        "Manage project-scoped Prompt Tracker. Preserve immutable revisions, explicit budget consent, and stable retry keys. This does not start an automatic paid baseline.",
      destructive: true,
      inputSchema: promptTrackerSchemas.archivePromptTrackerTopic,
      publishClosedSchema: true,
      title: "Archive Prompt Tracker topic",
    },
    async (input) => {
      return client.archivePromptTrackerTopic(input.project_id, input.topic_id);
    },
  );
  registerTool(
    registration,
    "list_prompt_tracker_prompts",
    {
      access: "read",
      group: "prompt-tracker",
      description:
        "Read project-scoped Prompt Tracker evidence with original provenance, partial states, and cost uncertainty.",
      destructive: false,
      inputSchema: promptTrackerSchemas.listPromptTrackerPrompts,
      publishClosedSchema: true,
      title: "List Prompt Tracker prompts",
    },
    async (input) => {
      const { project_id, ...payload } = input;
      return client.listPromptTrackerPrompts(
        input.project_id,
        payload as Parameters<BisibilityClient["listPromptTrackerPrompts"]>[1],
      );
    },
  );
  registerTool(
    registration,
    "create_prompt_tracker_prompt",
    {
      access: "write",
      group: "prompt-tracker",
      description:
        "Manage project-scoped Prompt Tracker. Preserve immutable revisions, explicit budget consent, and stable retry keys. This does not start an automatic paid baseline.",
      destructive: false,
      inputSchema: promptTrackerSchemas.createPromptTrackerPrompt,
      publishClosedSchema: true,
      title: "Create Prompt Tracker prompt",
    },
    async (input) => {
      const { project_id, ...payload } = input;
      return client.createPromptTrackerPrompt(
        input.project_id,
        payload as Parameters<BisibilityClient["createPromptTrackerPrompt"]>[1],
      );
    },
  );
  registerTool(
    registration,
    "update_prompt_tracker_prompt",
    {
      access: "write",
      group: "prompt-tracker",
      description:
        "Manage project-scoped Prompt Tracker. Preserve immutable revisions, explicit budget consent, and stable retry keys. This does not start an automatic paid baseline.",
      destructive: false,
      inputSchema: promptTrackerSchemas.updatePromptTrackerPrompt,
      publishClosedSchema: true,
      title: "Update Prompt Tracker prompt",
    },
    async (input) => {
      const { project_id, prompt_id, ...payload } = input;
      return client.updatePromptTrackerPrompt(
        input.project_id,
        input.prompt_id,
        payload as Parameters<BisibilityClient["updatePromptTrackerPrompt"]>[2],
      );
    },
  );
  registerTool(
    registration,
    "archive_prompt_tracker_prompt",
    {
      access: "write",
      group: "prompt-tracker",
      description:
        "Manage project-scoped Prompt Tracker. Preserve immutable revisions, explicit budget consent, and stable retry keys. This does not start an automatic paid baseline.",
      destructive: true,
      inputSchema: promptTrackerSchemas.archivePromptTrackerPrompt,
      publishClosedSchema: true,
      title: "Archive Prompt Tracker prompt",
    },
    async (input) => {
      return client.archivePromptTrackerPrompt(input.project_id, input.prompt_id);
    },
  );
  registerTool(
    registration,
    "list_prompt_tracker_schedules",
    {
      access: "read",
      group: "prompt-tracker",
      replacement: "list_schedules",
      description:
        "Deprecated. Use list_schedules for unified schedules. Read project-scoped Prompt Tracker evidence with original provenance, partial states, and cost uncertainty.",
      destructive: false,
      inputSchema: promptTrackerSchemas.listPromptTrackerSchedules,
      publishClosedSchema: true,
      title: "List Prompt Tracker schedules",
    },
    async (input) => {
      const { project_id, ...payload } = input;
      return client.listPromptTrackerSchedules(
        input.project_id,
        payload as Parameters<BisibilityClient["listPromptTrackerSchedules"]>[1],
      );
    },
  );
  registerTool(
    registration,
    "create_prompt_tracker_schedule",
    {
      access: "write",
      group: "prompt-tracker",
      replacement: "create_schedule",
      description:
        "Deprecated. Use create_schedule for unified schedules. Manage project-scoped Prompt Tracker. Preserve immutable revisions, explicit budget consent, and stable retry keys. This does not start an automatic paid baseline.",
      destructive: false,
      inputSchema: promptTrackerSchemas.createPromptTrackerSchedule,
      publishClosedSchema: true,
      title: "Create Prompt Tracker schedule",
    },
    async (input) => {
      const { project_id, ...payload } = input;
      return client.createPromptTrackerSchedule(
        input.project_id,
        payload as Parameters<BisibilityClient["createPromptTrackerSchedule"]>[1],
      );
    },
  );
  registerTool(
    registration,
    "update_prompt_tracker_schedule",
    {
      access: "write",
      group: "prompt-tracker",
      replacement: "update_schedule",
      description:
        "Deprecated. Use update_schedule for unified schedules. Manage project-scoped Prompt Tracker. Preserve immutable revisions, explicit budget consent, and stable retry keys. This does not start an automatic paid baseline.",
      destructive: false,
      inputSchema: promptTrackerSchemas.updatePromptTrackerSchedule,
      publishClosedSchema: true,
      title: "Update Prompt Tracker schedule",
    },
    async (input) => {
      const { project_id, schedule_id, ...payload } = input;
      return client.updatePromptTrackerSchedule(
        input.project_id,
        input.schedule_id,
        payload as Parameters<BisibilityClient["updatePromptTrackerSchedule"]>[2],
      );
    },
  );
  registerTool(
    registration,
    "archive_prompt_tracker_schedule",
    {
      access: "write",
      group: "prompt-tracker",
      replacement: "update_schedule",
      description:
        "Deprecated. Use update_schedule for unified schedules. Manage project-scoped Prompt Tracker. Preserve immutable revisions, explicit budget consent, and stable retry keys. This does not start an automatic paid baseline.",
      destructive: true,
      inputSchema: promptTrackerSchemas.archivePromptTrackerSchedule,
      publishClosedSchema: true,
      title: "Archive Prompt Tracker schedule",
    },
    async (input) => {
      return client.archivePromptTrackerSchedule(input.project_id, input.schedule_id);
    },
  );
}

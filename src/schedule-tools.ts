import type {
  CreateAiSchedule,
  CreateScheduleInput,
  PreviewScheduleInput,
  RankScheduleSettingsPatch,
  UpdateAiSchedule,
  UpdateScheduleInput,
} from "@bisibility/sdk";
import * as z from "zod/v4";
import {
  createScheduleArguments,
  scheduleSchemas,
  setKeywordScheduleArguments,
  updateScheduleArguments,
} from "./schedule-schemas.js";
import { addKeywordsInputSchema } from "./schemas.js";
import {
  type BisibilityToolClient,
  createKeywordPayload,
  implicitRequestOptions,
  omitUndefined,
  registerTool,
  requestOptions,
} from "./tools.js";

type CreateFields = z.output<typeof createScheduleArguments>;
type UpdateFields = z.output<typeof updateScheduleArguments>;
type WriteFields = CreateFields | UpdateFields;
const rankSerpDepth = z.literal([10, 20, 50, 100]).nullable().optional();

function rankSettings({ settings }: WriteFields): RankScheduleSettingsPatch | undefined {
  if (settings === undefined) return undefined;
  const { configuration, consent, provider_policy, serp_depth } = settings;
  if (configuration !== undefined || consent !== undefined)
    throw new Error("Configuration and consent apply to AI schedules.");
  return omitUndefined({ provider_policy, serp_depth: rankSerpDepth.parse(serp_depth) });
}

function aiFields({ cadence, settings, name }: WriteFields): Omit<UpdateAiSchedule, "kind"> {
  if (
    (cadence?.frequency !== undefined && cadence.frequency !== "custom_cron") ||
    cadence?.time_of_day !== undefined ||
    cadence?.jitter_minutes !== undefined ||
    settings?.provider_policy !== undefined ||
    settings?.serp_depth !== undefined
  )
    throw new Error("Rank cadence and settings do not apply to AI schedules.");
  if (cadence?.cron_expression === null || cadence?.timezone === null)
    throw new Error("AI cron_expression and timezone must be strings when supplied.");
  return omitUndefined({
    name,
    cron: cadence?.cron_expression,
    timezone: cadence?.timezone,
    configuration: settings?.configuration,
    consent: settings?.consent,
  });
}

function createPayload(input: CreateFields): CreateScheduleInput {
  const { kind, name, state } = input;
  if (kind !== "rank" && kind !== "ai") throw new Error("Creation supports rank and AI schedules.");
  if (state === "archived") throw new Error("A new schedule cannot be archived.");
  if (kind === "rank") {
    const { frequency, ...cadence } = input.cadence;
    if (state === "paused" || frequency === undefined)
      throw new Error("Rank creation requires a frequency and does not accept paused state.");
    const settings = rankSettings(input);
    return {
      kind,
      name,
      cadence: { ...omitUndefined(cadence), frequency },
      ...(settings && { settings }),
    };
  }
  const fields = aiFields(input);
  const { cron, timezone, configuration } = fields;
  if (cron === undefined || timezone === undefined || configuration === undefined)
    throw new Error("AI creation requires cron_expression, timezone and settings.configuration.");
  return {
    ...fields,
    kind,
    name,
    cron,
    timezone,
    configuration,
    ...omitUndefined({ enabled: state === undefined ? undefined : state === "active" }),
  } satisfies CreateAiSchedule;
}

function updatePayload(input: UpdateFields): UpdateScheduleInput {
  const { state, name, cadence, settings, schedule_id } = input;
  const content = name !== undefined || cadence !== undefined || settings !== undefined;
  if ((!content && state === undefined) || (content && state === "archived"))
    throw new Error("Supply a schedule change. Archiving accepts state only.");
  if (schedule_id.startsWith("dsy_") && (content || state === "archived"))
    throw new Error("Data sync schedules accept only active or paused state.");
  if (schedule_id.startsWith("lmn_") && (content || state === "active"))
    throw new Error("Local monitor schedules accept only paused or archived state.");
  if (state === "archived" || (!content && state !== undefined)) return { state };
  if (schedule_id.startsWith("sch_")) {
    return {
      kind: "rank",
      ...omitUndefined({
        name,
        state,
        cadence: cadence && omitUndefined(cadence),
        settings: rankSettings(input),
      }),
    };
  }
  return { kind: "ai", ...aiFields(input), ...omitUndefined({ state }) };
}

const previewAddKeywordsArguments = addKeywordsInputSchema
  .omit({ project_id: true, review: true, idempotency_key: true })
  .extend({ schedule_id: addKeywordsInputSchema.shape.schedule_id.unwrap() });

function previewPayload({
  operation,
  arguments: args,
}: z.output<typeof scheduleSchemas.preview>): PreviewScheduleInput {
  switch (operation) {
    case "create_schedule":
      return { operation: "create", schedule: createPayload(createScheduleArguments.parse(args)) };
    case "update_schedule": {
      const input = updateScheduleArguments.parse(args);
      return {
        operation: "update",
        schedule_id: input.schedule_id,
        schedule: updatePayload(input),
      };
    }
    case "set_keyword_schedule":
      return { operation: "set_schedule", ...setKeywordScheduleArguments.parse(args) };
    case "add_keywords":
      return {
        operation: "create_keywords",
        keywords: createKeywordPayload(previewAddKeywordsArguments.parse(args)),
      };
  }
}

export function registerScheduleTools(
  registration: Parameters<typeof registerTool>[0],
  client: BisibilityToolClient,
) {
  const group = "schedules";
  registerTool(
    registration,
    "list_schedules",
    {
      access: "read",
      group,
      publishClosedSchema: true,
      title: "List schedules",
      description:
        "List project schedules across tracking and data sync. Filter by kind or state and use the returned cursor to continue.",
      inputSchema: scheduleSchemas.list,
    },
    async ({ project_id, ...filters }) => client.schedules.list(project_id, omitUndefined(filters)),
  );
  registerTool(
    registration,
    "get_schedule",
    {
      access: "read",
      group,
      publishClosedSchema: true,
      title: "Get schedule",
      description:
        "Read a project schedule by public ID, including cadence, state and estimated monthly spend.",
      inputSchema: scheduleSchemas.get,
    },
    async ({ project_id, schedule_id }) => client.schedules.get(project_id, schedule_id),
  );
  registerTool(
    registration,
    "preview_schedule_change",
    {
      access: "read",
      group,
      publishClosedSchema: true,
      title: "Preview schedule change",
      description:
        "Project the cost and capacity of a proposed schedule change. When review is required, send the returned preview_token, expected_revision and window_start as review on the same write.",
      inputSchema: scheduleSchemas.preview,
    },
    async (input) => client.schedules.preview(input.project_id, previewPayload(input)),
  );
  registerTool(
    registration,
    "create_schedule",
    {
      access: "write",
      group,
      publishClosedSchema: true,
      title: "Create schedule",
      description:
        "Create a rank or AI schedule. Data sync and local monitor schedules are managed by their integrations. Preview changes that increase recurring spend.",
      inputSchema: scheduleSchemas.create,
    },
    async (input) =>
      client.schedules.create(
        input.project_id,
        {
          ...createPayload(input),
          ...omitUndefined({ review: input.review }),
        },
        requestOptions(input),
      ),
  );
  registerTool(
    registration,
    "update_schedule",
    {
      access: "write",
      group,
      publishClosedSchema: true,
      destructive: true,
      title: "Update schedule",
      description:
        "Change a schedule's name, cadence, settings or state. Data sync schedules accept only active or paused state. Local monitor pause and archive use the current monitor version. For an explicit version guard, use the local monitor API. Restore archived schedules in the app. Preview changes that increase recurring spend.",
      inputSchema: scheduleSchemas.update,
    },
    async (input) =>
      client.schedules.update(
        input.project_id,
        input.schedule_id,
        {
          ...updatePayload(input),
          ...omitUndefined({ review: input.review }),
        },
        requestOptions(input),
      ),
  );
  registerTool(
    registration,
    "set_keyword_schedule",
    {
      access: "write",
      group,
      publishClosedSchema: true,
      title: "Set keyword schedule",
      description:
        "Assign keywords to a rank schedule or set their cadence to manual. Preview changes that increase recurring spend. Returns the API's per-keyword statuses. An updated status can include a keyword already on the selected rank schedule.",
      inputSchema: scheduleSchemas.setKeyword,
    },
    async (input) =>
      client.keywords.setSchedule(
        {
          keyword_ids: input.keyword_ids,
          schedule_id: input.schedule_id,
          ...omitUndefined({ review: input.review }),
        },
        implicitRequestOptions(input),
      ),
  );
}

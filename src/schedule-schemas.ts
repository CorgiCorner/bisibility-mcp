import type { ScheduleId } from "@bisibility/sdk";
import * as z from "zod/v4";
import { trackingScheduleConfiguration } from "./prompt-tracker-schemas.js";
import { scheduleReviewInput } from "./schedule-review-schema.js";
import { addKeywordsInputSchema, publicIdInput, rankCheckFrequencyInput } from "./schemas.js";

const project_id = publicIdInput("prj").describe(
  "Public project ID; membership and token scope are enforced.",
);
const schedule_id = z
  .string()
  .regex(/^(sch|ais|lmn|dsy)_[a-z][a-z0-9]{23}$/)
  .transform((value) => value as ScheduleId)
  .describe("Public schedule ID from list_schedules.");
const kinds = z.enum([
  "rank",
  "local_monitor",
  "ai",
  "domain_rating",
  "search_console_import",
  "page_indexing",
  "sitemap_fetch",
]);
const states = z.enum(["active", "paused", "archived"]);
const name = z.string().trim().min(1).max(200).describe("Schedule name.");
const cadence = z
  .strictObject({
    frequency: rankCheckFrequencyInput
      .optional()
      .describe("Rank recurrence or custom_cron for AI."),
    cron_expression: z.string().min(1).max(200).nullable().optional(),
    timezone: z.string().min(1).max(100).nullable().optional(),
    time_of_day: z.string().nullable().optional(),
    jitter_minutes: z.number().int().min(0).max(120).optional(),
  })
  .describe(
    "Cadence fields. Rank creation requires frequency. AI creation requires cron_expression and timezone.",
  );
const configuration = trackingScheduleConfiguration
  .omit({ consent: true })
  .extend({
    require_payment: z.boolean().optional(),
    accepted_payment: z.looseObject({}).optional(),
    payment_scope: z.enum(["recurring"]).optional(),
    payment_schedule_id: z
      .string()
      .regex(/^ais_[a-z][a-z0-9]{23}$/)
      .optional(),
    payment_recurrence: z
      .strictObject({
        cron: z.string().describe("Cron recurrence covered by the quote."),
        timezone: z.string().describe("Timezone covered by the quote."),
      })
      .optional(),
  })
  .describe("Reviewed immutable configuration for each scheduled occurrence.");
const writeFields = {
  name: name.optional(),
  cadence: cadence.optional(),
  settings: z
    .strictObject({
      provider_policy: z.string().nullable().optional(),
      serp_depth: z.number().int().nullable().optional(),
      configuration: configuration.optional(),
      consent: z
        .boolean()
        .optional()
        .describe("Explicit AI provider consent when required by the reviewed configuration."),
    })
    .optional()
    .describe("Rank provider policy and result depth, or AI configuration and consent."),
  state: states
    .optional()
    .describe("Optional state change. AI schedules default to paused on creation."),
};
const writeOptions = {
  review: scheduleReviewInput,
  idempotency_key: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .optional()
    .describe("Optional retry key for this exact request."),
};

export const createScheduleArguments = z.strictObject({
  kind: kinds.describe("Schedule kind. Creation supports rank and ai."),
  ...writeFields,
  name,
  cadence,
});
export const updateScheduleArguments = z.strictObject({ schedule_id, ...writeFields });
export const setKeywordScheduleArguments = z.strictObject({
  schedule_id: addKeywordsInputSchema.shape.schedule_id
    .unwrap()
    .nullable()
    .describe("Public rank schedule ID, or null for manual."),
  keyword_ids: z
    .array(publicIdInput("kw"))
    .min(1)
    .max(500)
    .describe("Public IDs of keywords in this project."),
});

export const scheduleSchemas = {
  list: z.strictObject({
    project_id,
    kind: kinds.optional().describe("Public schedule kind."),
    state: states.optional().describe("Schedule state. Omit to list current schedules."),
    limit: z.number().int().min(1).max(200).optional(),
    cursor: z.string().optional().describe("Cursor returned by the last page."),
  }),
  get: z.strictObject({ project_id, schedule_id }),
  preview: z.strictObject({
    project_id,
    operation: z
      .enum(["create_schedule", "update_schedule", "set_keyword_schedule", "add_keywords"])
      .describe("Tool whose write you plan to submit."),
    arguments: z
      .looseObject({})
      .describe(
        "Arguments for the planned write, omitting project_id, review and idempotency_key. For add_keywords, include schedule_id.",
      ),
  }),
  create: z.strictObject({ project_id, ...createScheduleArguments.shape, ...writeOptions }),
  update: z.strictObject({ project_id, ...updateScheduleArguments.shape, ...writeOptions }),
  setKeyword: z.strictObject({ project_id, ...setKeywordScheduleArguments.shape, ...writeOptions }),
};

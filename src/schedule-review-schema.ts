import * as z from "zod/v4";

export const scheduleReviewInput = z
  .strictObject({
    preview_token: z
      .string()
      .min(1)
      .max(32768)
      .describe("Review token returned by preview_schedule_change."),
    expected_revision: z
      .string()
      .regex(/^\d{1,100}$/)
      .describe("Expected revision returned by the preview."),
    window_start: z.iso.datetime().max(40).describe("Review window start returned by the preview."),
  })
  .optional()
  .describe("Echo the preview token, expected revision and window start to approve an increase.");

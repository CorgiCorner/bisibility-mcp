import type { BisibilityClient } from "@bisibility/sdk";
import { promptResearchSuggestionSchemas } from "./prompt-research-suggestion-schemas.js";
import { type BisibilityToolClient, registerTool } from "./tools.js";

export function registerPromptResearchSuggestionTools(
  registration: Parameters<typeof registerTool>[0],
  client: BisibilityToolClient,
) {
  registerTool(
    registration,
    "prompt_research_suggestions_preview",
    {
      access: "read",
      group: "prompt-research",
      title: "Preview Prompt Research model generation",
      description:
        "Review the full business context, chosen competitors, model and market before model generation. This spend-free forecast never calls a model or reserves budget; its estimate is not a guaranteed maximum.",
      inputSchema: promptResearchSuggestionSchemas.promptResearchSuggestionsPreview,
      publishClosedSchema: true,
    },
    async ({ project_id, ...input }) =>
      client.promptResearchSuggestionsPreview(
        project_id,
        input as Parameters<BisibilityClient["promptResearchSuggestionsPreview"]>[1],
      ),
  );
  registerTool(
    registration,
    "prompt_research_suggestions_generate",
    {
      access: "write",
      group: "prompt-research",
      title: "Generate Prompt Research hypotheses",
      description:
        "Generate editable hypotheses from the exact reviewed preview with explicit paid consent and a stable retry UUID. Generated prompts are hypotheses with no measured popularity and are saved only after separate acceptance.",
      inputSchema: promptResearchSuggestionSchemas.promptResearchSuggestionsGenerate,
      publishClosedSchema: true,
    },
    async ({ project_id, idempotency_key, ...input }) =>
      client.promptResearchSuggestionsGenerate(
        project_id,
        input as Parameters<BisibilityClient["promptResearchSuggestionsGenerate"]>[1],
        { idempotencyKey: idempotency_key },
      ),
  );
}

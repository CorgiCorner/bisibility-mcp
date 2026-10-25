import { registerPromptResearchSuggestionTools } from "./prompt-research-suggestion-tools.js";
import { registerPromptTrackerCatalogTools } from "./prompt-tracker-catalog-tools.js";
import { registerPromptTrackerRunTools } from "./prompt-tracker-run-tools.js";
import type { BisibilityToolClient, registerTool } from "./tools.js";

export function registerPromptTrackerTools(
  registration: Parameters<typeof registerTool>[0],
  client: BisibilityToolClient,
) {
  registerPromptTrackerCatalogTools(registration, client);
  registerPromptTrackerRunTools(registration, client);
  registerPromptResearchSuggestionTools(registration, client);
}

import { recommendDivisions, type DivisionRecommendation } from "./recommendations";
import { BUILDCORE_DIVISIONS, type BuildCoreDivision } from "./division-catalog";

export { BUILDCORE_DIVISIONS };
export type { BuildCoreDivision };

export type BuildCoreKnowledge = {
  context: string;
  recommendations: readonly DivisionRecommendation[];
};

export function buildBuildCoreKnowledge(query: string): BuildCoreKnowledge {
  const recommendations = recommendDivisions(query);
  const relevantIds = new Set(recommendations.map(({ divisionId }) => divisionId));
  const divisions = recommendations.length
    ? BUILDCORE_DIVISIONS.filter(({ id }) => relevantIds.has(id))
    : BUILDCORE_DIVISIONS;

  const divisionContext = divisions
    .map(
      (division) =>
        `- ${division.name}: ${division.summary} Capabilities: ${division.capabilities.join("; ")} Status: ${division.status}`
    )
    .join("\n");

  return {
    recommendations,
    context: [
      "BuildCore Solutions mission: connect people and organisations with trustworthy expertise, resources, and knowledge across the built environment and technology sectors.",
      "The platform journey is Discover, Connect, Solve, Grow.",
      "Current BuildCore information relevant to this request:",
      divisionContext,
      "Current assistant capabilities: explain approved BuildCore information, organise user-provided ideas, provide transparent keyword-based division suggestions, and draft text for user review.",
      "Current limitations: this assistant does not search a live professional directory, verify provider availability, set prices, submit enquiries, contact professionals, or permanently save conversations.",
      "Do not invent company history, services beyond the knowledge supplied here, prices, professionals, credentials, projects, testimonials, availability, or guarantees.",
    ].join("\n\n"),
  };
}

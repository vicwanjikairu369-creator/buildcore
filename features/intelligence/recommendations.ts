import { BUILDCORE_DIVISIONS } from "./division-catalog";

export type DivisionRecommendation = {
  divisionId: string;
  name: string;
  reason: string;
  matchedTerms: readonly string[];
};

const MATCH_TERMS: Readonly<Record<string, readonly string[]>> = {
  engineering: [
    "engineering",
    "structural",
    "civil engineering",
    "architect",
    "architecture",
    "drainage",
    "bridge",
    "road design",
    "feasibility",
    "inspection",
    "quantity survey",
  ],
  construction: [
    "construction",
    "build a",
    "building project",
    "project management",
    "project manager",
    "schedule",
    "contractor",
    "site supervision",
    "handover",
  ],
  supply: [
    "cement",
    "steel",
    "aggregate",
    "materials",
    "equipment",
    "tools",
    "ppe",
    "plumbing supplies",
    "electrical supplies",
  ],
  properties: [
    "property",
    "rental",
    "rent a",
    "buy a house",
    "land",
    "tenant",
    "property management",
    "real estate",
  ],
  legal: [
    "legal",
    "contract review",
    "contract drafting",
    "claim",
    "dispute",
    "advocate",
    "due diligence",
  ],
  digital: [
    "website",
    "web app",
    "software",
    "automation",
    "digital",
    "e-commerce",
    "seo",
    "custom app",
  ],
  academy: [
    "training",
    "course",
    "learn",
    "autocad",
    "revit",
    "civil 3d",
    "bim",
    "drawing interpretation",
  ],
  engiconnect: [
    "find an engineer",
    "find a professional",
    "professional network",
    "credential",
    "verified professional",
    "specialist",
    "tradesperson",
  ],
};

export function recommendDivisions(query: string): DivisionRecommendation[] {
  const normalizedQuery = query.toLocaleLowerCase().replace(/\s+/g, " ").trim();
  if (!normalizedQuery) return [];

  return BUILDCORE_DIVISIONS.map((division) => {
    const matchedTerms = (MATCH_TERMS[division.id] ?? []).filter((term) =>
      normalizedQuery.includes(term)
    );
    return { division, matchedTerms };
  })
    .filter(({ matchedTerms }) => matchedTerms.length > 0)
    .sort(
      (left, right) =>
        right.matchedTerms.length - left.matchedTerms.length ||
        left.division.name.localeCompare(right.division.name)
    )
    .slice(0, 3)
    .map(({ division, matchedTerms }) => ({
      divisionId: division.id,
      name: division.name,
      matchedTerms,
      reason: `Your request mentions ${matchedTerms.map((term) => `“${term}”`).join(", ")}, which may relate to this division's published focus.`,
    }));
}

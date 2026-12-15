import type { ProfessionalProfileInput } from "./profile-validation";

type DatabaseRowInput = Record<string, unknown>;

export type ProfessionalProfileChildTable =
  | "professional_credentials"
  | "professional_experience"
  | "professional_education"
  | "professional_portfolios";

export interface ProfessionalProfilePersistenceRows {
  readonly profile: DatabaseRowInput;
  readonly credentials: readonly DatabaseRowInput[];
  readonly experience: readonly DatabaseRowInput[];
  readonly education: readonly DatabaseRowInput[];
  readonly portfolio: readonly {
    readonly row: DatabaseRowInput;
    readonly media: readonly DatabaseRowInput[];
  }[];
}

export function profileChildUpdateValues(
  table: ProfessionalProfileChildTable,
  row: DatabaseRowInput
): DatabaseRowInput {
  const protectedFields = new Set(
    table === "professional_credentials"
      ? ["verification_status", "verified_at", "verified_by"]
      : table === "professional_experience" || table === "professional_education"
        ? ["is_verified"]
        : ["verification_status", "verified_at", "verified_by", "visibility"]
  );
  return Object.fromEntries(
    Object.entries(row).filter(
      ([field]) => field !== "id" && !protectedFields.has(field)
    )
  );
}

const contributionRoles = [
  "owner",
  "lead",
  "team-member",
  "consultant",
  "contractor",
  "specialist",
  "observer",
] as const;

export function mapProfessionalProfileInput(
  input: ProfessionalProfileInput
): ProfessionalProfilePersistenceRows {
  return {
    profile: {
      display_name: input.displayName,
      headline: input.headline,
      category: input.category,
      specialisations: input.specialisations.map((item) => ({
        ...item,
        id: item.id ?? crypto.randomUUID(),
      })),
      biography: input.biography,
      skills: input.skills,
      years_of_experience: input.yearsOfExperience,
      primary_location: input.primaryLocation,
      service_areas: input.serviceAreas,
      availability: input.availability,
      affiliations: input.affiliations,
    },
    credentials: input.credentials.map((credential) => ({
      ...(credential.id ? { id: credential.id } : {}),
      category: input.category,
      name: credential.name,
      issuer_name: credential.issuingBody,
      registration_number: credential.registrationNumber,
      issue_date: credential.issuedDate,
      expiry_date: credential.expiryDate,
      verification_status: "unverified",
      verified_at: null,
      verified_by: null,
    })),
    experience: input.experience.map((item) => ({
      ...(item.id ? { id: item.id } : {}),
      role: item.role,
      organisation_name: item.organisationName,
      organisation_id: item.organisationId,
      start_date: item.startDate,
      end_date: item.endDate,
      description: item.description,
      location: item.location,
      is_verified: false,
    })),
    education: input.education.map((item) => ({
      ...(item.id ? { id: item.id } : {}),
      institution: item.institution,
      qualification: item.qualification,
      field_of_study: item.fieldOfStudy,
      start_year: item.startYear,
      end_year: item.endYear,
      is_verified: false,
    })),
    portfolio: input.portfolio.map((item) => {
      const id = item.id ?? crypto.randomUUID();
      const contributionRole = contributionRoles.includes(
        item.role as (typeof contributionRoles)[number]
      )
        ? item.role
        : "team-member";
      return {
        row: {
          id,
          build_core_project_id: item.projectId,
          title: item.title,
          description: item.description,
          category: input.category,
          status: item.endDate ? "completed" : "in-progress",
          contribution_role: contributionRole,
          responsibilities: item.role,
          skills_demonstrated: [],
          start_date: item.startDate,
          end_date: item.endDate,
          location: item.location,
          verification_status: "self-reported",
          verified_at: null,
          verified_by: null,
          visibility: "private",
        },
        media: (item.mediaUrls ?? []).map((url) => ({
          portfolio_id: id,
          type: "link",
          url,
          is_public: false,
        })),
      };
    }),
  };
}

export interface CrmEnquiryParticipants {
  readonly customerUserId: string;
  readonly professionalUserId: string;
  readonly assignedProviderUserId: string | null;
  readonly assignedTeamMemberUserId: string | null;
}

export type CrmEnquiryAccessLevel = "administrator" | "customer" | "provider" | "none";

export function getCrmEnquiryAccessLevel(
  userId: string,
  participants: CrmEnquiryParticipants,
  isAdministrator: boolean
): CrmEnquiryAccessLevel {
  if (isAdministrator) return "administrator";
  if (participants.customerUserId === userId) return "customer";
  if (
    participants.professionalUserId === userId ||
    participants.assignedProviderUserId === userId ||
    participants.assignedTeamMemberUserId === userId
  ) {
    return "provider";
  }
  return "none";
}

export function canUpdateCrmTriageFields(accessLevel: CrmEnquiryAccessLevel): boolean {
  return accessLevel === "administrator" || accessLevel === "provider";
}

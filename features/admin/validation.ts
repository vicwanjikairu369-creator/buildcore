import { z } from "zod";
import { isUserRole, type UserRole } from "@/lib/auth/roles";

export const adminRoleMutationSchema = z.object({
  action: z.enum(["grant", "revoke"]),
  role: z.string().refine((role) => isUserRole(role) && role !== "administrator", "Administrator elevation is not allowed here"),
  reason: z.string().trim().min(3).max(1000),
}).strict();

export function validateAdminRoleMutation(input: unknown):
  | { ok: true; data: { action: "grant" | "revoke"; role: UserRole; reason: string } }
  | { ok: false; message: string } {
  const result = adminRoleMutationSchema.safeParse(input);
  if (!result.success) return { ok: false, message: "Please provide a valid role action and reason." };
  return { ok: true, data: result.data as { action: "grant" | "revoke"; role: UserRole; reason: string } };
}

export const adminModerationSchema = z.object({
  entity: z.enum(["property", "course", "supplier-product", "supplier", "service-offering"]),
  entityId: z.string().uuid(),
  action: z.enum(["publish", "suspend", "archive", "restore"]),
  reason: z.string().trim().min(3).max(2000),
}).strict();

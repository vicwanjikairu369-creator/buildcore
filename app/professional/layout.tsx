import { forbidden, redirect } from "next/navigation";
import { headers } from "next/headers";
import {
  requireRole,
  UnauthenticatedError,
  ForbiddenError,
  MissingProfileError,
  AuthServiceError,
  EmailVerificationRequiredError,
  RestrictedAccountError,
} from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { ProfessionalShell } from "@/components/professional/ProfessionalShell";
import { WorkspaceRecovery } from "@/components/auth/WorkspaceRecovery";

export const dynamic = "force-dynamic";

export default async function ProfessionalLayout({ children }: { children: React.ReactNode }) {
  let professional;
  try {
    professional = await requireRole("professional");
  } catch (error) {
    if (error instanceof UnauthenticatedError) {
      const pathname = (await headers()).get("x-buildcore-pathname") ?? "/professional";
      redirect(`/login?next=${encodeURIComponent(pathname)}`);
    }
    if (error instanceof EmailVerificationRequiredError) {
      redirect("/verify-email");
    }
    if (error instanceof RestrictedAccountError) {
      redirect("/account/restricted");
    }
    if (error instanceof MissingProfileError) {
      redirect("/account/recovery");
    }
    if (error instanceof ForbiddenError) {
      forbidden();
    }
    if (error instanceof AuthServiceError) {
      return (
        <WorkspaceRecovery
          title="Professional workspace temporarily unavailable"
          message="We could not verify your account details. Your professional access has not been changed. Contact support if this continues."
        />
      );
    }
    throw error;
  }

  const supabase = await createClient();
  const { data: notifications } = await supabase
    .from("notifications")
    .select("id, title, created_at, read_at")
    .eq("user_id", professional.userId)
    .order("created_at", { ascending: false })
    .limit(5);

  return (
    <ProfessionalShell
      user={{
        name: professional.profile.displayName,
        email: professional.email ?? "",
        avatarUrl: professional.profile.avatarUrl ?? undefined,
      }}
      notifications={(notifications ?? []).map((notification) => ({
        id: String(notification.id),
        title: String(notification.title),
        timestamp: new Date(String(notification.created_at)).toLocaleString(),
        href: "/notifications",
        read: notification.read_at !== null,
      }))}
    >
      {children}
    </ProfessionalShell>
  );
}

import { redirect, forbidden } from "next/navigation";
import { headers } from "next/headers";
import {
  AuthServiceError,
  EmailVerificationRequiredError,
  ForbiddenError,
  MissingProfileError,
  RestrictedAccountError,
  UnauthenticatedError,
  requireAuth,
} from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { CustomerShell } from "@/components/dashboard/CustomerShell";
import { WorkspaceRecovery } from "@/components/auth/WorkspaceRecovery";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  let context;
  try {
    context = await requireAuth();
  } catch (error) {
    if (error instanceof UnauthenticatedError) {
      const pathname = (await headers()).get("x-buildcore-pathname") ?? "/dashboard";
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
          title="Workspace temporarily unavailable"
          message="We could not verify your account details. Your access has not been changed. Contact support if this continues."
        />
      );
    }
    throw error;
  }

  if (context.roles.includes("administrator")) {
    redirect("/admin");
  }
  if (context.roles.includes("professional") && !context.roles.includes("customer")) {
    redirect("/professional");
  }

  const supabase = await createClient();
  const { data: notifications } = await supabase
    .from("notifications")
    .select("id, title, created_at, read_at")
    .eq("user_id", context.userId)
    .order("created_at", { ascending: false })
    .limit(5);

  if (!context.roles.includes("customer")) {
    redirect("/onboarding/customer");
  }

  return (
    <CustomerShell
      user={{
        name: context.profile.displayName,
        email: context.email ?? "",
        avatarUrl: context.profile.avatarUrl ?? undefined,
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
    </CustomerShell>
  );
}

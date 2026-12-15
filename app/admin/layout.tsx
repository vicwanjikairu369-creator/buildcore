import { forbidden, redirect } from "next/navigation";
import { headers } from "next/headers";
import { requireAdministrator, UnauthenticatedError, ForbiddenError, MissingProfileError, RestrictedAccountError, EmailVerificationRequiredError } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { AdminShell } from "@/components/admin/AdminShell";
import { WorkspaceRecovery } from "@/components/auth/WorkspaceRecovery";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  let administrator;
  try {
    administrator = await requireAdministrator();
  } catch (error) {
    if (error instanceof UnauthenticatedError) {
      const pathname = (await headers()).get("x-buildcore-pathname") ?? "/admin";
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
    return (
      <WorkspaceRecovery
        title="Admin workspace temporarily unavailable"
        message="We could not verify your account details. Administrator access has not been changed. Contact support if this continues."
      />
    );
  }

  const supabase = await createClient();
  const { data: notifications } = await supabase
    .from("notifications")
    .select("id, title, created_at, read_at")
    .eq("user_id", administrator.userId)
    .order("created_at", { ascending: false })
    .limit(5);

  const notificationItems = (notifications ?? []).map((notification) => ({
    id: String(notification.id),
    title: String(notification.title),
    timestamp: new Date(String(notification.created_at)).toLocaleString(),
    href: "/notifications",
    read: notification.read_at !== null,
  }));

  return (
    <AdminShell
      user={{
        name: administrator.profile.displayName,
        email: administrator.email ?? "",
        avatarUrl: administrator.profile.avatarUrl ?? undefined,
      }}
      notifications={notificationItems}
    >
      {children}
    </AdminShell>
  );
}

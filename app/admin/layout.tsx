import { forbidden, redirect } from "next/navigation";
import { headers } from "next/headers";
import { requireAdministrator, UnauthenticatedError, ForbiddenError, MissingProfileError } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { AdminShell } from "@/components/admin/AdminShell";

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
    if (error instanceof ForbiddenError || error instanceof MissingProfileError) {
      forbidden();
    }
    return <AccessUnavailable />;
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

function AccessUnavailable() {
  return (
    <main className="min-h-screen grid place-items-center bg-[#F2F4F7] px-4">
      <section className="w-full max-w-md border border-[#E4E6EB] bg-white p-6 text-center">
        <h1 className="text-xl font-semibold text-[#171717]">Access could not be verified</h1>
        <p className="mt-2 text-sm text-[#65676B]">The authentication service is unavailable. Please try again.</p>
      </section>
    </main>
  );
}

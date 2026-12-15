import { redirect, forbidden } from "next/navigation";
import { headers } from "next/headers";
import {
  AuthServiceError,
  ForbiddenError,
  MissingProfileError,
  UnauthenticatedError,
  requireAuth,
} from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { CustomerShell } from "@/components/dashboard/CustomerShell";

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
    if (error instanceof ForbiddenError || error instanceof MissingProfileError) {
      forbidden();
    }
    if (error instanceof AuthServiceError) {
      return (
        <main className="grid min-h-[50vh] place-items-center px-4 py-12">
          <section
            role="alert"
            className="w-full max-w-md rounded-md border border-[#E4E7EC] bg-white p-6 text-center"
          >
            <h1 className="text-xl font-semibold">Workspace unavailable</h1>
            <p className="mt-2 text-sm text-grey-medium">
              Your account could not be verified. Please try again.
            </p>
          </section>
        </main>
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

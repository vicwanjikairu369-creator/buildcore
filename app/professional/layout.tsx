import { forbidden, redirect } from "next/navigation";
import { headers } from "next/headers";
import {
  requireRole,
  UnauthenticatedError,
  ForbiddenError,
  MissingProfileError,
  AuthServiceError,
} from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { ProfessionalShell } from "@/components/professional/ProfessionalShell";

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
    if (error instanceof ForbiddenError || error instanceof MissingProfileError) {
      forbidden();
    }
    if (error instanceof AuthServiceError) return <ProfessionalUnavailable />;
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

function ProfessionalUnavailable() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#F2F4F7] px-4">
      <section role="alert" className="max-w-md border border-[#E4E7EC] bg-white p-6 text-center">
        <h1 className="text-xl font-semibold">Professional workspace unavailable</h1>
        <p className="mt-2 text-sm text-[#65676B]">The professional session could not be verified. Please try again.</p>
      </section>
    </main>
  );
}

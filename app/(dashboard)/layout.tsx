import { redirect, forbidden } from "next/navigation";
import { headers } from "next/headers";
import {
  AuthServiceError,
  ForbiddenError,
  MissingProfileError,
  UnauthenticatedError,
  requireAuth,
} from "@/lib/auth/guard";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  try {
    await requireAuth();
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

  return children;
}

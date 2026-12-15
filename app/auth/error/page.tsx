import Link from "next/link";
import { WorkspaceRecovery } from "@/components/auth/WorkspaceRecovery";

const ERROR_MESSAGES: Record<string, string> = {
  missing_code: "The authentication link is incomplete or invalid.",
  exchange_failed: "The authentication link is invalid or has expired.",
  unexpected: "Authentication is temporarily unavailable. Please try again.",
  workspace_unavailable: "Your session was accepted, but account setup could not be completed. Contact support for help.",
};

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  if (reason === "workspace_unavailable") {
    return (
      <WorkspaceRecovery
        title="Account setup needs attention"
        message="Your session was accepted, but account setup could not be completed. Contact support for help."
      />
    );
  }
  const message =
    reason && Object.hasOwn(ERROR_MESSAGES, reason)
      ? ERROR_MESSAGES[reason]
      : "We could not complete authentication. Please try again.";

  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-white px-4 py-12">
      <section className="w-full max-w-md rounded-md border border-[#E4E7EC] bg-white p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-grey-medium">
          BuildCore Solutions
        </p>
        <h1 className="mt-3 text-2xl font-semibold text-black">
          Authentication link unavailable
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-grey-medium">{message}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center justify-center rounded-sm bg-blue px-4 text-sm font-medium text-white hover:bg-[#0557DB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
          >
            Go to login
          </Link>
          <Link
            href="/forgot-password"
            className="inline-flex min-h-11 items-center justify-center rounded-sm border border-[#C9CDD3] bg-white px-4 text-sm font-medium text-black hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
          >
            Request a password reset
          </Link>
        </div>
      </section>
    </main>
  );
}

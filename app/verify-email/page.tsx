import { redirect } from "next/navigation";
import { EmailVerificationActions } from "@/components/auth/EmailVerificationActions";
import { WorkspaceRecovery } from "@/components/auth/WorkspaceRecovery";
import { getUserAuthorizationContext } from "@/lib/auth/get-user-context";
import { resolveWorkspace } from "@/lib/auth/workspace-resolver";

export default async function VerifyEmailPage() {
  const context = await getUserAuthorizationContext();
  if (context.status === "unauthenticated") redirect("/login");
  if (context.status === "missing-profile") redirect("/account/recovery");
  if (context.status === "error") {
    return <WorkspaceRecovery title="Email verification unavailable" message="We could not load your account details. Contact support if this continues." />;
  }
  if (context.restrictionCode) redirect("/account/restricted");
  if (context.emailVerified) {
    const resolution = resolveWorkspace(context);
    if (resolution.status === "resolved") redirect(resolution.destination);
    redirect("/account/recovery");
  }

  return (
    <main className="grid min-h-[65vh] place-items-center bg-[#F2F4F7] px-4 py-12">
      <section className="w-full max-w-lg rounded-md border border-[#E4E7EC] bg-white p-6">
        <h1 className="text-xl font-semibold text-[#171717]">Verify your email address</h1>
        <p className="mt-2 text-sm leading-6 text-[#65676B]">
          Follow the confirmation link sent by BuildCore to finish signing in. Check your spam folder if it is not in your inbox.
        </p>
        <EmailVerificationActions email={context.email ?? ""} />
      </section>
    </main>
  );
}

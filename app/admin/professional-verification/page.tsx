import { requireAdministrator } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { CredentialDecisionControls } from "@/components/admin/CredentialDecisionControls";

export const dynamic = "force-dynamic";

export default async function AdminProfessionalVerificationPage() {
  await requireAdministrator();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("professional_credentials")
    .select("id, name, issuer_name, issuer_country, registration_number, verification_status, submitted_at, user_id, credential_evidence(*)")
    .in("verification_status", ["submitted", "under_review"])
    .order("submitted_at", { ascending: true })
    .limit(100);

  if (error) {
    return <Notice title="Verification queue unavailable" detail="Pending credential records could not be loaded." />;
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold">Professional Verification</h1>
      <p className="mt-1 text-sm text-[#65676B]">Credentials awaiting review or currently under review.</p>
      {!data?.length ? (
        <div className="mt-6 border border-[#E4E6EB] bg-white p-6 text-sm text-[#65676B]">No credentials are pending review.</div>
      ) : (
        <div className="mt-6 divide-y divide-[#E4E6EB] border border-[#E4E6EB] bg-white">
          {data.map((credential) => (
            <article key={credential.id} className="px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-sm font-semibold">{credential.name}</h2><p className="mt-1 text-sm text-[#65676B]">Issued by {credential.issuer_name}</p></div><span className="rounded-sm bg-[#E6A23C]/10 px-2 py-1 text-xs font-semibold text-[#946200]">{credential.verification_status}</span></div>
              <p className="mt-2 text-xs text-[#65676B]">
                {[credential.issuer_country, credential.registration_number].filter(Boolean).join(" · ") || "Issuer details incomplete"}
                {" · "}Evidence records: {Array.isArray(credential.credential_evidence) ? credential.credential_evidence.length : 0}
              </p>
              {credential.submitted_at && <time className="mt-2 block text-xs text-[#65676B]" dateTime={credential.submitted_at}>Submitted {new Date(credential.submitted_at).toLocaleString()}</time>}
              <CredentialDecisionControls credentialId={String(credential.id)} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function Notice({ title, detail }: { title: string; detail: string }) {
  return <section className="border border-[#E4E6EB] bg-white p-6" role="alert"><h1 className="text-lg font-semibold">{title}</h1><p className="mt-2 text-sm text-[#65676B]">{detail}</p></section>;
}

import { notFound } from "next/navigation";
import Link from "next/link";

const POLICIES = {
  terms: {
    title: "Terms and Conditions",
    description: "Draft terms for BuildCore platform review.",
  },
  privacy: {
    title: "Privacy Policy",
    description: "Draft privacy notice based on the Kenya Data Protection Act framework.",
  },
  cookies: {
    title: "Cookie Policy",
    description: "Information about strictly necessary and optional cookie categories.",
  },
  "data-processing": {
    title: "Data Processing Notice",
    description: "Draft notice describing purposes, recipients, transfers and rights.",
  },
  "acceptable-use": {
    title: "Acceptable Use Policy",
    description: "Draft rules for responsible and lawful use of BuildCore.",
  },
  "refunds-and-cancellations": {
    title: "Refunds and Cancellations",
    description: "Draft policy status; final commercial terms require business approval.",
  },
} as const;

type PolicyKey = keyof typeof POLICIES;

export function generateStaticParams() {
  return Object.keys(POLICIES).map((policy) => ({ policy }));
}

export default async function LegalPolicyPage({
  params,
}: {
  params: Promise<{ policy: string }>;
}) {
  const { policy } = await params;
  if (!(policy in POLICIES)) notFound();
  const content = POLICIES[policy as PolicyKey];

  return (
    <main className="min-h-[65vh] bg-white px-4 py-12 sm:px-6 lg:py-16">
      <article className="mx-auto max-w-[720px]">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#65676B]">
          Legal information
        </p>
        <h1 className="mt-3 text-[36px] font-semibold tracking-[-0.02em] text-[#171717]">
          {content.title}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#65676B]">{content.description}</p>

        <div className="mt-8 border-l-2 border-[#E6A23C] bg-[#E6A23C]/10 px-4 py-3 text-sm leading-6 text-[#171717]">
          This is a draft for internal BuildCore review and is not a final binding policy.
          Operating details, company identity, contact details and retention periods
          must be confirmed before publication.
        </div>

        {policy === "terms" && (
          <PolicySections
            sections={[
              ["Scope", "BuildCore provides discovery, communication, project and professional-services coordination. Specific professional, legal or project obligations depend on the signed arrangement."],
              ["Accounts", "Users are responsible for accurate information, credential confidentiality and lawful use."],
              ["Professional services", "Professional approval, qualifications and licences are reviewed separately. Availability or a listing does not guarantee a professional outcome."],
              ["Payments", "Quoted amounts, invoices and payment status must be verified through the applicable BuildCore workflow."],
              ["Acceptable use", "Users must not impersonate others, compromise security, misuse private information or evade platform controls."],
              ["Liability", "Binding liability terms and governing-law provisions require qualified legal review before publication."],
            ]}
          />
        )}
        {policy === "privacy" && (
          <PolicySections
            sections={[
              ["Information collected", "BuildCore may process account details, profile information, enquiry records, project participation, communication, payment records and consent choices."],
              ["Purposes", "Data is used to provide the account, coordinate services, operate security controls, send notifications and meet applicable legal obligations."],
              ["Recipients", "Data may be shared with authorised users and service providers necessary to operate BuildCore. Specific processors and transfers require confirmation."],
              ["Rights", "Users may request access, correction, objection or deletion where applicable, subject to lawful retention and identity-verification requirements."],
              ["Retention", "Retention periods have not yet been confirmed and must be set from operational and legal requirements."],
              ["Protection", "BuildCore uses authentication, access controls and database policies, but no claim of regulatory certification is made."],
            ]}
          />
        )}
        {policy === "cookies" && (
          <PolicySections
            sections={[
              ["Strictly necessary", "Authentication, security and session cookies are required for core platform operation."],
              ["Functional", "Optional preferences may remember language and interface choices."],
              ["Analytics", "Analytics must remain disabled until separately consented and a provider is actually configured."],
              ["Marketing", "No marketing cookie category should be activated unless a configured marketing technology is introduced."],
              ["Choices", "Users must be able to accept all optional categories, reject optional categories or customise them."],
            ]}
          />
        )}
        {policy === "data-processing" && (
          <PolicySections
            sections={[
              ["Scope", "This notice describes category-level processing and is not a final data processing agreement."],
              ["Supabase", "The application uses Supabase for authentication and application database records where configured."],
              ["Cloudinary", "Cloudinary may process media if configured. Bucket and transformation details require confirmation."],
              ["Payments", "Daraja payment records require verified callback and reconciliation controls."],
              ["International transfers", "Any cross-border transfer mechanisms must be identified before publication."],
            ]}
          />
        )}
        {policy === "acceptable-use" && (
          <PolicySections
            sections={[
              ["Lawful use", "Do not use BuildCore for unlawful, fraudulent or abusive purposes."],
              ["Security", "Do not attempt unauthorised access, bypass access controls or distribute malicious content."],
              ["Other users", "Do not impersonate users or expose private information."],
              ["Professional claims", "Do not present unverified credentials or licensed status as verified."],
              ["Moderation", "BuildCore may suspend or restrict access for security or policy reasons under documented procedures."],
            ]}
          />
        )}
        {policy === "refunds-and-cancellations" && (
          <PolicySections
            sections={[
              ["Status", "This is not an effective refund or cancellation policy until commercial terms are approved."],
              ["Requests", "Customers must submit requests through the relevant enquiry or order workflow."],
              ["Review", "Refund eligibility may depend on the contract, service stage and verified payment record."],
              ["Payment records", "Confirmed transactions must not be labelled refunded without an authorised refund record."],
              ["Legal review", "A qualified professional must review consumer, contract and payment terms."],
            ]}
          />
        )}

        <Link href="/privacy" className="mt-10 inline-flex text-sm font-medium text-[#0866FF]">
          View privacy settings
        </Link>
      </article>
    </main>
  );
}

function PolicySections({ sections }: { sections: readonly (readonly [string, string])[] }) {
  return (
    <div className="mt-8 space-y-6">
      {sections.map(([title, body]) => (
        <section key={title}>
          <h2 className="text-xl font-semibold text-[#171717]">{title}</h2>
          <p className="mt-2 text-sm leading-7 text-[#65676B]">{body}</p>
        </section>
      ))}
    </div>
  );
}

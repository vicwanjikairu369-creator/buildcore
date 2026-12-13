import Link from "next/link";

// =============================================================================
// BUILDCORE SOLUTIONS — Settings Overview
//
// Static navigation page listing all settings destinations. Server Component
// because it renders the same for every user and has no client interactivity.
//
// HONESTY CONTRACT:
//   * Profile, security, privacy, and notification settings routes are
//     implemented. Professional preferences and application preferences
//     remain marked "Planned" and are rendered as non-interactive rows.
//   * No user-specific data is displayed on this overview. The dashboard
//     layout protects this route and its child settings routes with server-side
//     authentication, while still rendering planned entries as information.
//
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple. No gradients. No glassmorphism.
// =============================================================================

interface SettingsCard {
  /** Route this card links to. `null` = planned / not available yet. */
  href: string | null;
  title: string;
  description: string;
  /** Grouped visually — e.g. "Account", "Security". */
  category: "Account" | "Security" | "Privacy" | "Notifications" | "Professional" | "Application";
}

const SECTIONS: { title: string; cards: SettingsCard[] }[] = [
  {
    title: "Account",
    cards: [
      {
        href: "/settings/profile",
        title: "Profile",
        description:
          "Your name, photo, bio, contact details, and how you appear across BuildCore.",
        category: "Account",
      },
    ],
  },
  {
    title: "Security",
    cards: [
      {
        href: "/settings/security",
        title: "Password & security",
        description:
          "Change your password and manage account security.",
        category: "Security",
      },
    ],
  },
  {
    title: "Privacy",
    cards: [
      {
        href: "/settings/privacy",
        title: "Privacy & data",
        description:
          "Control who can see your profile and manage your privacy preferences.",
        category: "Privacy",
      },
    ],
  },
  {
    title: "Notifications",
    cards: [
      {
        href: "/settings/notifications",
        title: "Notifications",
        description:
          "Choose which emails and notifications you receive.",
        category: "Notifications",
      },
    ],
  },
  {
    title: "Professional",
    cards: [
      {
        href: null,
        title: "Professional preferences",
        description:
          "Manage professional or business information. Available once professional features launch.",
        category: "Professional",
      },
    ],
  },
  {
    title: "Application",
    cards: [
      {
        href: null,
        title: "Language & preferences",
        description:
          "Choose your preferred language and application settings.",
        category: "Application",
      },
    ],
  },
];

export default function SettingsOverviewPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-8">
        <h1 className="text-[24px] font-semibold text-black">Settings</h1>
        <p className="mt-1 text-[14px] text-grey-medium">
          Manage your BuildCore account and preferences.
        </p>
      </div>

      <div className="space-y-8">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="mb-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-grey-medium">
              {section.title}
            </h2>
            <div className="space-y-2">
              {section.cards.map((card) => (
                <SettingsCardRow key={card.title} card={card} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <p className="mt-10 text-[13px] text-grey-medium">
        Need help?{" "}
        <Link
          href="/contact"
          className="font-medium text-blue underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue rounded-sm"
        >
          Contact support
        </Link>
        .
      </p>
    </main>
  );
}

// -----------------------------------------------------------------------------
// Card — either a functional Link or a non-interactive "Planned" row
// -----------------------------------------------------------------------------

function SettingsCardRow({ card }: { card: SettingsCard }) {
  const isAvailable = card.href !== null;
  const content = (
    <>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-[15px] font-medium text-black">{card.title}</p>
          {!isAvailable && (
            <span className="inline-flex items-center rounded-full bg-grey-light px-2 py-0.5 text-[11px] font-medium text-grey-medium">
              Planned
            </span>
          )}
        </div>
        <p className="mt-1 text-[13px] leading-relaxed text-grey-medium">
          {card.description}
        </p>
      </div>
      {isAvailable && (
        <span
          aria-hidden="true"
          className="ml-4 shrink-0 text-grey-medium transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </span>
      )}
    </>
  );

  if (isAvailable) {
    return (
      <Link
        href={card.href!}
        className="group flex items-start rounded-[6px] border border-[#E4E7EC] bg-white p-5 transition-colors duration-150 hover:bg-grey-light/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 motion-reduce:transition-none"
      >
        {content}
      </Link>
    );
  }

  return (
    <div
      aria-disabled="true"
      className="flex items-start rounded-[6px] border border-dashed border-[#E4E7EC] bg-white p-5 opacity-70"
    >
      {content}
    </div>
  );
}
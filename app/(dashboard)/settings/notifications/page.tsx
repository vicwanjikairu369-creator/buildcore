"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// =============================================================================
// BUILDCORE SOLUTIONS — Notification Preferences
//
// HONESTY CONTRACT:
//   * No notification delivery channel is operational. There is no SMTP,
//     no SMS gateway, no WhatsApp Business API. There is no
//     `notification_preferences` table. There is no API to save preferences.
//   * This page therefore saves NOTHING. Every channel is marked
//     "Not yet available" with an explicit reason.
//   * There are NO fake toggles. NO save buttons. NO success messages that
//     would imply a preference was stored.
//   * The page's job is to inform users about what is planned, and provide
//     one real action: linking to /settings/privacy to manage currently
//     available privacy preferences.
//
// BLOCKERS (reported; not fixed here — scope):
//   * BC-COMM-01 — No notification_preferences table
//   * BC-COMM-02 — No delivery infrastructure (email/SMS/WhatsApp/in-app)
//   * BC-COMM-03 — No email integration
//   * BC-COMM-04 — No SMS integration
//   * BC-COMM-05 — No WhatsApp integration
//   * BC-UI-01 — No dashboard layout; 401 handled client-side
//
// Palette: white / black / blue / grey-light / grey-medium / green / amber.
// No purple. No gradients. No glassmorphism.
// =============================================================================

// ---- Types ----

interface NotificationCategory {
  title: string;
  description: string;
  examples: string[];
}

const CATEGORIES: NotificationCategory[] = [
  {
    title: "Account & security",
    description:
      "Critical alerts about your account — sign-in activity, password changes, and verification updates.",
    examples: [
      "New sign-in from a new device",
      "Password change confirmation",
      "Email verification sent",
    ],
  },
  {
    title: "Projects & quotations",
    description:
      "Updates about projects you are involved in and quotations you have requested or received.",
    examples: [
      "New quotation received",
      "Project milestone reached",
      "Contractor assigned to your project",
    ],
  },
  {
    title: "Messages & connections",
    description:
      "New messages and professional enquiries from other BuildCore users.",
    examples: [
      "New message from a professional",
      "New connection request",
      "Reply to your enquiry",
    ],
  },
  {
    title: "Academy",
    description:
      "Course and learning updates for students and trainers.",
    examples: [
      "New lesson available in your course",
      "Assessment due soon",
      "Certificate issued",
    ],
  },
  {
    title: "Business & marketplace",
    description:
      "Updates about supplier enquiries, orders, and property listings.",
    examples: [
      "New supplier enquiry",
      "Order status update",
      "Property enquiry received",
    ],
  },
];

interface Channel {
  name: string;
  status: "planned" | "in_development" | "operational";
  description: string;
}

const CHANNELS: Channel[] = [
  {
    name: "In-app",
    status: "in_development",
    description:
      "Notifications are stored in BuildCore, but the delivery interface is still being built.",
  },
  {
    name: "Email",
    status: "planned",
    description:
      "Email delivery is not yet available. No email is currently sent by BuildCore.",
  },
  {
    name: "SMS",
    status: "planned",
    description:
      "SMS delivery is not yet available. No SMS is currently sent by BuildCore.",
  },
  {
    name: "WhatsApp",
    status: "planned",
    description:
      "WhatsApp notifications are not yet available.",
  },
];

type PageState =
  | { kind: "loading" }
  | { kind: "ready" }
  | { kind: "unauthenticated" };

export default function NotificationSettingsPage() {
  const router = useRouter();
  const [state, setState] = React.useState<PageState>({ kind: "loading" });

  // ---- On mount: verify the user is authenticated ----
  // We do not need any profile data — the page saves no preferences.
  // We only confirm the user is signed in to keep the page consistent
  // with the rest of the dashboard. Unauthenticated users are redirected.
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.auth.getUser();
        if (cancelled) return;

        if (error || !data.user) {
          setState({ kind: "unauthenticated" });
          router.replace("/login?next=/settings/notifications");
          return;
        }

        setState({ kind: "ready" });
      } catch {
        if (!cancelled) {
          setState({ kind: "unauthenticated" });
          router.replace("/login?next=/settings/notifications");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  // ---- Loading ----
  if (state.kind === "loading") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="mb-8">
          <h1 className="text-[24px] font-semibold text-black">
            Notification preferences
          </h1>
          <p className="mt-1 text-[14px] text-grey-medium">
            Loading…
          </p>
        </div>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-10 animate-pulse rounded-[4px] bg-grey-light motion-reduce:animate-none"
            />
          ))}
        </div>
      </main>
    );
  }

  // ---- Unauthenticated (redirect in flight) ----
  if (state.kind === "unauthenticated") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-[14px] text-grey-medium">Redirecting to login…</p>
      </main>
    );
  }

  // ---- Ready ----
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-8">
        <h1 className="text-[24px] font-semibold text-black">
          Notification preferences
        </h1>
        <p className="mt-1 text-[14px] text-grey-medium">
          Notification delivery is not yet available in BuildCore. Here is
          what to expect when it launches.
        </p>
      </div>

      {/* ============================================================ */}
      {/* Banner: current status                                        */}
      {/* ============================================================ */}
      <div
        role="note"
        className="mb-6 rounded-[6px] border border-[#E6A23C]/30 bg-[#E6A23C]/5 p-4"
      >
        <p className="text-[13px] leading-relaxed text-black">
          <strong className="font-semibold">Notifications are coming soon.</strong>{" "}
          BuildCore does not currently send notifications by any channel —
          not in-app, not by email, not by SMS, not by WhatsApp. This page
          shows the categories and channels that will be available.
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-grey-medium">
          When notifications launch, your preferences will be saved here.
          No preference is saved today.
        </p>
      </div>

      {/* ============================================================ */}
      {/* Categories                                                    */}
      {/* ============================================================ */}
      <Section title="Notification categories">
        <p className="mb-3 text-[13px] leading-relaxed text-grey-medium">
          When notifications launch, you will be able to control which
          categories you receive.
        </p>
        <div className="space-y-2">
          {CATEGORIES.map((cat) => (
            <div
              key={cat.title}
              className="rounded-[4px] border border-dashed border-[#E4E7EC] bg-white p-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-[13px] font-medium text-black">
                      {cat.title}
                    </p>
                    <span className="inline-flex items-center rounded-full bg-grey-light px-2 py-0.5 text-[11px] font-medium text-grey-medium">
                      Not yet available
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-grey-medium">
                    {cat.description}
                  </p>
                  <ul className="mt-2 space-y-0.5 text-[12px] text-grey-medium">
                    {cat.examples.map((ex) => (
                      <li
                        key={ex}
                        className="flex items-start gap-1.5"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-1.5 inline-block h-1 w-1 shrink-0 rounded-full bg-grey-medium"
                        />
                        <span>{ex}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* ============================================================ */}
      {/* Delivery channels                                             */}
      {/* ============================================================ */}
      <Section title="Delivery channels">
        <p className="mb-3 text-[13px] leading-relaxed text-grey-medium">
          Each channel below is either planned or in development. None are
          currently operational.
        </p>
        <div className="space-y-2">
          {CHANNELS.map((ch) => (
            <div
              key={ch.name}
              className="rounded-[4px] border border-dashed border-[#E4E7EC] bg-white p-3"
            >
              <div className="flex items-center gap-2">
                <p className="text-[13px] font-medium text-black">
                  {ch.name}
                </p>
                <ChannelStatusBadge status={ch.status} />
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-grey-medium">
                {ch.description}
              </p>
            </div>
          ))}
        </div>
      </Section>

      {/* ============================================================ */}
      {/* What you can control today                                    */}
      {/* ============================================================ */}
      <Section title="What you can control today">
        <p className="text-[13px] leading-relaxed text-grey-medium">
          The only settings that currently have an effect are in your{" "}
          <Link
            href="/settings/privacy"
            className="font-medium text-blue underline-offset-2 hover:underline"
          >
            privacy settings
          </Link>
          , where you control who can see your profile.
        </p>
        <p className="mt-3 text-[13px] leading-relaxed text-grey-medium">
          To report a notification issue or ask about the timeline, contact
          support through your account manager.
        </p>
      </Section>

      <p className="mt-10 text-[13px] text-grey-medium">
        <Link
          href="/settings"
          className="font-medium text-blue underline-offset-2 hover:underline"
        >
          Back to settings
        </Link>
      </p>
    </main>
  );
}

// -----------------------------------------------------------------------------
// Local helpers
// -----------------------------------------------------------------------------

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-6 rounded-[6px] border border-[#E4E7EC] bg-white p-5">
      <h2 className="mb-4 text-[15px] font-semibold text-black">{title}</h2>
      <div>{children}</div>
    </section>
  );
}

function ChannelStatusBadge({ status }: { status: Channel["status"] }) {
  if (status === "operational") {
    return (
      <span className="inline-flex items-center rounded-full bg-[#16A36A]/10 px-2 py-0.5 text-[11px] font-medium text-[#16A36A]">
        Available
      </span>
    );
  }
  if (status === "in_development") {
    return (
      <span className="inline-flex items-center rounded-full bg-[#E6A23C]/10 px-2 py-0.5 text-[11px] font-medium text-[#E6A23C]">
        In development
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-grey-light px-2 py-0.5 text-[11px] font-medium text-grey-medium">
      Planned
    </span>
  );
}
import Link from "next/link";
import { CloudinaryHeroMedia } from "@/components/media/CloudinaryHeroMedia";
import { DiscoverySearch } from "@/components/discovery/DiscoverySearch";
import { headers } from "next/headers";
import { getMessages, getNestedMessage } from "@/lib/i18n/messages";
import { type Locale } from "@/lib/i18n/locales";

// ===========================================================================
// BUILDCORE SOLUTIONS — Public Homepage
//
// Server component (Header is the only client boundary).
// Palette: white / black / blue / grey-light / grey-medium only. No purple.
//
// No fabricated projects, profiles, prices, statistics, reviews or testimonials.
//
// NOTE: Header and Footer are rendered here as a stopgap. They should move
// to app/(public)/layout.tsx so every public page shares the same shell.
// ===========================================================================

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

type Division = {
  number: string;
  name: string;
  slug: string;
  tagline: string;
  services: readonly string[];
};

const DIVISIONS: readonly Division[] = [
  { number: "01", name: "Engineering, Architecture & Consultancy", slug: "engineering",
    tagline: "Technical excellence from feasibility to final inspection.",
    services: ["Structural & civil engineering", "Architectural coordination", "Feasibility & inspections"] },
  { number: "02", name: "Construction & Project Management", slug: "construction",
    tagline: "Coordinated delivery from ground-breaking to handover.",
    services: ["Project planning & scheduling", "Contractor selection", "Site supervision & handover"] },
  { number: "03", name: "BuildCore Supply", slug: "supply",
    tagline: "Materials, equipment and supplier coordination.",
    services: ["Cement, steel & aggregates", "Plumbing & electrical", "Tools & PPE"] },
  { number: "04", name: "BuildCore Properties", slug: "properties",
    tagline: "Residential and commercial property services.",
    services: ["Sales & rentals", "Property management", "Photography & tours"] },
  { number: "05", name: "Legal & Contract Consultancy", slug: "legal",
    tagline: "Construction and property legal coordination.",
    services: ["Contract drafting & review", "Claims & disputes", "Due diligence"] },
  { number: "06", name: "BuildCore Digital Solutions", slug: "digital",
    tagline: "Websites, automation and digital transformation.",
    services: ["Websites & applications", "Business automation", "Hosting & SEO"] },
  { number: "07", name: "BuildCore Academy", slug: "academy",
    tagline: "Practical technical training for the built environment.",
    services: ["AutoCAD, Revit, Civil 3D", "Drawing interpretation", "BOQ preparation"] },
  { number: "08", name: "EngiConnect — Professional Network", slug: "engiconnect",
    tagline: "Verified professionals, discoverable and connected.",
    services: ["Engineers & architects", "Contractors & tradespeople", "Verified credentials"] },
];

const PHILOSOPHY = [
  { label: "Discover", description: "Explore services, properties, suppliers, projects and learning opportunities — from one connected platform." },
  { label: "Connect", description: "Reach qualified professionals, verified businesses and trusted partners." },
  { label: "Solve", description: "Turn enquiries into quotations, coordinated projects and practical outcomes." },
  { label: "Grow", description: "Develop skills, professional opportunities and lasting business relationships." },
] as const;

const SUPPLY_CATEGORIES = [
  "Cement & concrete", "Steel & reinforcement", "Aggregates & sand", "Timber & roofing",
  "Plumbing", "Electrical materials", "Tools & equipment", "PPE & safety",
] as const;

const ACADEMY_TRACKS = [
  { name: "AutoCAD", detail: "2D drafting and drawing production" },
  { name: "Revit", detail: "BIM modelling and documentation" },
  { name: "Civil 3D", detail: "Civil infrastructure design" },
  { name: "Drawing interpretation", detail: "Reading technical drawings with confidence" },
  { name: "BOQ preparation", detail: "Bills of quantities and cost planning" },
  { name: "Construction management", detail: "Site coordination and delivery" },
] as const;

const PROFESSIONAL_ROLES = [
  "Engineers", "Architects", "Quantity surveyors", "Contractors",
  "Project managers", "Surveyors", "Technicians", "Skilled tradespeople",
] as const;

const TRUST_PRINCIPLES = [
  { title: "Verified expertise", body: "Professionals undergo credential and registration checks before appearing in EngiConnect." },
  { title: "Transparent enquiries", body: "Quotations, fees and commissions are disclosed clearly before any commitment." },
  { title: "Responsible delivery", body: "Regulated work is coordinated with EBK-registered engineers and NCA-registered contractors." },
  { title: "Qualified advocates", body: "Legal services are provided by appropriately qualified advocates, not automated advice." },
  { title: "Secure interactions", body: "Sensitive project documents, payments and messages are protected end-to-end." },
  { title: "Clear accountability", body: "Disputes, complaints and renewals follow documented, human-reviewed procedures." },
] as const;

const INTERNATIONAL_PILLARS = [
  { term: "Multi-language", detail: "Swahili and English first, with 20+ languages planned as quality review completes." },
  { term: "Multi-currency", detail: "Local currency display with transparent cross-border conversions." },
  { term: "Regional compliance", detail: "Registration and licensing adapted per country's regulator." },
  { term: "Local expertise", detail: "Verified professionals anchored in the communities they serve." },
] as const;

const QUICK_ACTIONS = [
  { labelKey: "buildHouse", detailKey: "constructionPlanning", href: "/divisions/construction" },
  { labelKey: "findEngineer", detailKey: "engineeringExpertise", href: "/divisions/engineering" },
  { labelKey: "findContractor", detailKey: "qualifiedDelivery", href: "/divisions/construction" },
  { labelKey: "findSupplier", detailKey: "materialsEquipment", href: "/divisions/supply" },
  { labelKey: "findProperty", detailKey: "salesRentals", href: "/divisions/properties" },
  { labelKey: "learnSkill", detailKey: "technicalCourses", href: "/divisions/academy" },
  { labelKey: "getLegal", detailKey: "contractGuidance", href: "/divisions/legal" },
  { labelKey: "buildDigital", detailKey: "webAutomation", href: "/divisions/digital" },
] as const;

// ---------------------------------------------------------------------------
// Section label
// ---------------------------------------------------------------------------

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-grey-medium">
      {children}
    </p>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function HomePage() {
  const requestHeaders = await headers();
  const locale = (requestHeaders.get("x-buildcore-locale") ?? "en") as Locale;
  const messages = getMessages(locale);
  const t = (key: string) => getNestedMessage(messages, key);
  return (
    <>
        {/* ============ HERO ============ */}
        <section className="relative isolate overflow-hidden border-b border-[#E4E7EC] bg-grey-light">
          <CloudinaryHeroMedia />
          <div className="container-marketing relative z-10 py-16 lg:py-24 xl:py-32">
            <div className="mx-auto max-w-[820px]">
              <SectionLabel>{t("homepage.eyebrow")}</SectionLabel>
              <h1 className="mt-4 font-display text-display-xl font-semibold leading-[1.02] tracking-[-0.03em] text-black">
                {t("homepage.title")}
              </h1>
              <p className="mt-6 max-w-[60ch] text-body-l leading-relaxed text-grey-medium">
                {t("homepage.heroDescription")}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <a href="#divisions" className="inline-flex h-12 items-center justify-center rounded-[4px] bg-blue px-6 text-[15px] font-medium text-white transition-colors duration-150 hover:bg-[#0557DB] hover:no-underline">
                  {t("homepage.exploreSolutions")}
                </a>
                <Link href="/contact" className="inline-flex h-12 items-center justify-center rounded-[4px] border border-[#C9CDD3] bg-white px-6 text-[15px] font-medium text-black transition-colors duration-150 hover:bg-black/[0.04] hover:no-underline">
                  {t("homepage.getProfessionalAssistance")}
                </Link>
              </div>

              <div className="mt-12 rounded-[6px] border border-[#E4E7EC] bg-white p-4 lg:p-5">
                <DiscoverySearch initialCategory="services" />
                <p className="mt-2 text-[12px] leading-relaxed text-grey-medium">
                  Search published listings by category. Some discovery
                  categories are still being connected to live data.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ============ TRUST STRIP ============ */}
        <section className="border-b border-[#E4E7EC] bg-white">
          <div className="container-marketing py-6">
            <ul role="list" className="grid grid-cols-2 gap-4 text-[12px] text-grey-medium md:grid-cols-4">
              {[
                ["Verified expertise", "Credential-checked professionals"],
                ["Transparent enquiries", "Clear quotations, no hidden fees"],
                ["Responsible delivery", "Registered professional oversight"],
                ["Secure interactions", "Protected data & payments"],
              ].map(([title, sub]) => (
                <li key={title} className="border-l-2 border-blue pl-3">
                  <p className="font-medium text-black">{title}</p>
                  <p>{sub}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ============ QUICK ACTIONS ============ */}
        <section className="border-b border-[#E4E7EC] bg-grey-light">
          <div className="container-marketing py-12 lg:py-16">
            <div className="max-w-[720px]">
              <SectionLabel>{t("homepage.quickActionsEyebrow")}</SectionLabel>
              <h2 className="mt-3 font-display text-display-m font-semibold leading-[1.1] tracking-[-0.02em] text-black">
                {t("homepage.quickActionsTitle")}
              </h2>
            </div>
            <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {QUICK_ACTIONS.map((action) => (
                <Link
                  key={action.labelKey}
                  href={action.href}
                  className="group rounded-[6px] border border-[#E4E7EC] bg-white p-4 transition-colors duration-150 hover:border-blue/50 hover:no-underline"
                >
                  <p className="text-[14px] font-semibold text-black">{t(`homepage.quickActions.${action.labelKey}`)}</p>
                  <p className="mt-1 text-[12px] text-grey-medium">{t(`homepage.quickActions.${action.detailKey}`)}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-[12px] font-medium text-blue">
                    {t("homepage.open")}
                    <svg className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ============ DIVISIONS ============ */}
        <section id="divisions" className="bg-white">
          <div className="container-marketing py-16 lg:py-24">
            <div className="max-w-[720px]">
              <SectionLabel>The ecosystem</SectionLabel>
              <h2 className="mt-3 font-display text-display-m font-semibold leading-[1.1] tracking-[-0.02em] text-black">
                One ecosystem. Eight connected capabilities.
              </h2>
              <p className="mt-4 text-body leading-relaxed text-grey-medium">
                Each division specialises. Together they form a single
                coordinated platform — so a project can move from idea to
                handover without re-entering the same information or navigating
                disconnected companies.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              {DIVISIONS.map((d) => (
                <Link key={d.slug} href={`/divisions/${d.slug}`} className="group flex flex-col rounded-[6px] border border-[#E4E7EC] bg-white p-5 transition-colors duration-150 hover:border-[#C9CDD3] hover:bg-grey-light/40 hover:no-underline">
                  <span className="text-[11px] font-semibold tracking-[0.08em] text-grey-medium">{d.number}</span>
                  <h3 className="mt-2 text-[15px] font-semibold leading-snug text-black">{d.name}</h3>
                  <p className="mt-2 text-[12px] leading-relaxed text-grey-medium">{d.tagline}</p>
                  <ul role="list" className="mt-3 space-y-1">
                    {d.services.map((s) => (
                      <li key={s} className="text-[12px] text-grey-medium">
                        <span className="mr-1 text-blue" aria-hidden="true">·</span>{s}
                      </li>
                    ))}
                  </ul>
                  <span className="mt-4 inline-flex items-center gap-1 text-[12px] font-medium text-blue">
                    Explore
                    <svg className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ============ PHILOSOPHY ============ */}
        <section id="philosophy" className="border-y border-[#E4E7EC] bg-grey-light">
          <div className="container-marketing py-16 lg:py-24">
            <div className="max-w-[720px]">
              <SectionLabel>How it works</SectionLabel>
              <h2 className="mt-3 font-display text-display-m font-semibold leading-[1.1] tracking-[-0.02em] text-black">
                Discover. Connect. Solve. Grow.
              </h2>
              <p className="mt-4 text-body leading-relaxed text-grey-medium">
                Four connected stages form the platform&apos;s journey — whether
                you&apos;re building a home, sourcing materials, listing a property,
                hiring a professional or developing a new skill.
              </p>
            </div>

            <ol role="list" className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              {PHILOSOPHY.map((step, i) => (
                <li key={step.label}>
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border border-blue/40 bg-white text-[13px] font-semibold text-blue">
                    {String(i + 1).padStart(2, "0")}
                  </div>
                  <h3 className="mt-4 text-[16px] font-semibold text-black">{step.label}</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-grey-medium">{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ============ FEATURED PROJECTS ============ */}
        <section id="projects" className="bg-white">
          <div className="container-marketing py-16 lg:py-24">
            <div className="max-w-[720px]">
              <SectionLabel>Featured projects</SectionLabel>
              <h2 className="mt-3 font-display text-display-m font-semibold leading-[1.1] tracking-[-0.02em] text-black">
                Work in progress. Coming soon.
              </h2>
              <p className="mt-4 text-body leading-relaxed text-grey-medium">
                Project showcases are being prepared. Each published project will
                include the brief, the technical approach, the outcome and
                verified deliverables — no invented case studies.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex flex-col rounded-[6px] border border-dashed border-[#C9CDD3] bg-grey-light/50 p-5">
                  <div className="aspect-[3/2] w-full rounded-[2px] bg-grey-light" aria-hidden="true" />
                  <p className="mt-3 text-[11px] uppercase tracking-[0.08em] text-grey-medium">Slot {i} · being prepared</p>
                  <p className="mt-1 text-[13px] text-black">Project information will be published here once verified.</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ PROFESSIONALS (EngiConnect) ============ */}
        <section id="professionals" className="border-y border-[#E4E7EC] bg-grey-light">
          <div className="container-marketing py-16 lg:py-24">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16 lg:items-center">
              <div>
                <SectionLabel>EngiConnect · Professional network</SectionLabel>
                <h2 className="mt-3 font-display text-display-m font-semibold leading-[1.1] tracking-[-0.02em] text-black">
                  Find the right expertise.
                </h2>
                <p className="mt-4 text-body leading-relaxed text-grey-medium">
                  EngiConnect brings together credential-checked professionals
                  across the built environment. Search by discipline, service
                  area and availability — with transparent profiles and verified
                  registrations.
                </p>
                <ul role="list" className="mt-6 grid grid-cols-2 gap-x-6 gap-y-2">
                  {PROFESSIONAL_ROLES.map((r) => (
                    <li key={r} className="text-[13px] text-black">
                      <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-blue align-middle" aria-hidden="true" />{r}
                    </li>
                  ))}
                </ul>
                <p className="mt-6 text-[12px] leading-relaxed text-grey-medium">
                  Professional profiles will be published as verification is
                  completed. Directory and matching pages are being prepared.
                </p>
              </div>

              <div className="rounded-[6px] border border-[#E4E7EC] bg-white p-6">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-grey-medium">Preview</p>
                <div className="mt-4 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-3 rounded-[4px] border border-[#E4E7EC] p-3">
                      <div className="h-10 w-10 shrink-0 rounded-full bg-grey-light" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <div className="h-2.5 w-32 rounded-full bg-grey-light" aria-hidden="true" />
                        <div className="mt-2 h-2 w-48 rounded-full bg-grey-light" aria-hidden="true" />
                      </div>
                      <span className="shrink-0 rounded-full bg-grey-light px-2 py-1 text-[10px] font-medium text-grey-medium">Soon</span>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-[12px] leading-relaxed text-grey-medium">
                  Sample layout. Real profiles will appear here after verification.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ============ SUPPLY ============ */}
        <section id="supply" className="bg-white">
          <div className="container-marketing py-16 lg:py-24">
            <div className="max-w-[720px]">
              <SectionLabel>BuildCore Supply · Supplier marketplace</SectionLabel>
              <h2 className="mt-3 font-display text-display-m font-semibold leading-[1.1] tracking-[-0.02em] text-black">
                Source materials, tools and equipment.
              </h2>
              <p className="mt-4 text-body leading-relaxed text-grey-medium">
                Compare quotations from verified suppliers across eight material
                categories — from cement and steel to plumbing, electrical and
                PPE. Prices and stock levels will appear here when supplier
                onboarding opens.
              </p>
            </div>

            <ul role="list" className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4">
              {SUPPLY_CATEGORIES.map((c) => (
                <li key={c} className="flex flex-col justify-between rounded-[6px] border border-[#E4E7EC] bg-white p-4">
                  <span className="text-[14px] font-medium text-black">{c}</span>
                  <span className="mt-6 text-[11px] uppercase tracking-[0.08em] text-grey-medium">Suppliers pending</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ============ PROPERTIES ============ */}
        <section id="properties" className="border-y border-[#E4E7EC] bg-grey-light">
          <div className="container-marketing py-16 lg:py-24">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-3">
              <div>
                <SectionLabel>BuildCore Properties</SectionLabel>
                <h2 className="mt-3 font-display text-display-m font-semibold leading-[1.1] tracking-[-0.02em] text-black">
                  Property with professional oversight.
                </h2>
                <p className="mt-4 text-[15px] leading-relaxed text-grey-medium">
                  Residential and commercial listings, rentals, sales, property
                  management and marketing — coordinated with the same verified
                  professionals who deliver the wider ecosystem.
                </p>
                <p className="mt-4 text-[12px] leading-relaxed text-grey-medium">
                  Listings will be published when the property module opens.
                  Every listing will be verified before display.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-2">
                {["Residential listings", "Commercial listings", "Rentals", "Sales", "Property management", "Marketing & tours"].map((c) => (
                  <div key={c} className="rounded-[6px] border border-[#E4E7EC] bg-white p-4">
                    <p className="text-[14px] font-medium text-black">{c}</p>
                    <p className="mt-2 text-[11px] uppercase tracking-[0.08em] text-grey-medium">Module in preparation</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ============ STORIES ============ */}
        <section id="stories" className="bg-white">
          <div className="container-marketing py-16 lg:py-24">
            <div className="max-w-[720px]">
              <SectionLabel>BuildCore Stories</SectionLabel>
              <h2 className="mt-3 font-display text-display-m font-semibold leading-[1.1] tracking-[-0.02em] text-black">
                Project showcases, insights and demonstrations.
              </h2>
              <p className="mt-4 text-body leading-relaxed text-grey-medium">
                Video-led content from real projects, expert explanations,
                technology demonstrations and business stories — produced with
                the same standard of verification as the wider platform.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              {["Project showcases", "Industry insights", "Expert explanations", "Educational videos"].map((category, i) => (
                <div key={category} className="flex flex-col rounded-[6px] border border-dashed border-[#C9CDD3] bg-grey-light/50 p-5">
                  <div className="aspect-video w-full rounded-[2px] bg-grey-light" aria-hidden="true" />
                  <p className="mt-3 text-[11px] uppercase tracking-[0.08em] text-grey-medium">Slot {i + 1}</p>
                  <p className="mt-1 text-[14px] font-medium text-black">{category}</p>
                  <p className="mt-2 text-[12px] leading-relaxed text-grey-medium">Content being prepared.</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ ACADEMY ============ */}
        <section id="academy" className="border-y border-[#E4E7EC] bg-grey-light">
          <div className="container-marketing py-16 lg:py-24">
            <div className="max-w-[720px]">
              <SectionLabel>BuildCore Academy</SectionLabel>
              <h2 className="mt-3 font-display text-display-m font-semibold leading-[1.1] tracking-[-0.02em] text-black">
                Practical skills for the built environment.
              </h2>
              <p className="mt-4 text-body leading-relaxed text-grey-medium">
                Technical training built around real workflows — from drawing
                production to cost planning and site coordination. Courses are
                prepared as online, physical and hybrid programmes.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {ACADEMY_TRACKS.map((track) => (
                <div key={track.name} className="rounded-[6px] border border-[#E4E7EC] bg-white p-5">
                  <p className="text-[15px] font-semibold text-black">{track.name}</p>
                  <p className="mt-2 text-[13px] leading-relaxed text-grey-medium">{track.detail}</p>
                  <p className="mt-4 text-[11px] uppercase tracking-[0.08em] text-grey-medium">Course details coming soon</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ INTELLIGENCE ============ */}
        <section id="intelligence" className="bg-white">
          <div className="container-marketing py-16 lg:py-24">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16 lg:items-center">
              <div>
                <SectionLabel>BuildCore Intelligence</SectionLabel>
                <h2 className="mt-3 font-display text-display-m font-semibold leading-[1.1] tracking-[-0.02em] text-black">
                  An assistant grounded in verified platform data.
                </h2>
                <p className="mt-4 text-body leading-relaxed text-grey-medium">
                  BuildCore Intelligence is being built to help you discover
                  services, prepare project briefs, find professionals, compare
                  verified suppliers, locate learning resources and navigate the
                  platform — grounded strictly in the platform&apos;s real data.
                </p>
                <ul role="list" className="mt-6 space-y-3 text-[14px] text-black">
                  {[
                    "Responses sourced from verified BuildCore data only — no invented professionals, prices or qualifications.",
                    "Explicit referral to registered professionals for decisions that require licensed judgement.",
                    "Built on Meta Llama models via a hosted inference provider.",
                  ].map((line) => (
                    <li key={line} className="flex gap-3">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[6px] border border-[#E4E7EC] bg-grey-light p-6">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-grey-medium">Assistant preview · coming soon</p>
                <div className="mt-4 rounded-[4px] border border-[#E4E7EC] bg-white p-4">
                  <p className="text-[12px] text-grey-medium">You</p>
                  <p className="mt-1 text-[14px] text-black">I want to build a three-bedroom home in Kiambu.</p>
                </div>
                <div className="mt-2 rounded-[4px] border border-[#E4E7EC] bg-white p-4">
                  <p className="text-[12px] text-grey-medium">BuildCore Intelligence</p>
                  <p className="mt-1 text-[14px] text-grey-medium">
                    A typical project like this involves architectural design,
                    structural engineering, quantity surveying and construction
                    coordination. Once the platform is live, you&apos;ll be matched
                    with verified professionals for each stage — starting with an
                    architect and a registered structural engineer.
                  </p>
                  <p className="mt-2 text-[11px] italic text-grey-medium">Preview only. The assistant is not yet operational.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============ TRUST & PROFESSIONALISM ============ */}
        <section className="border-y border-[#E4E7EC] bg-grey-light">
          <div className="container-marketing py-16 lg:py-24">
            <div className="max-w-[720px]">
              <SectionLabel>Professional standards</SectionLabel>
              <h2 className="mt-3 font-display text-display-m font-semibold leading-[1.1] tracking-[-0.02em] text-black">
                Trust is designed into the platform.
              </h2>
              <p className="mt-4 text-body leading-relaxed text-grey-medium">
                Every workflow is built around verified professionals,
                transparent enquiries and responsible service delivery — because
                construction, property and legal decisions carry real
                consequences for real people.
              </p>
            </div>

            <ul role="list" className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {TRUST_PRINCIPLES.map((item) => (
                <li key={item.title} className="rounded-[6px] border border-[#E4E7EC] bg-white p-5">
                  <p className="text-[14px] font-semibold text-black">{item.title}</p>
                  <p className="mt-2 text-[13px] leading-relaxed text-grey-medium">{item.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ============ INTERNATIONAL ============ */}
        <section className="bg-white">
          <div className="container-marketing py-16 lg:py-24">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16 lg:items-center">
              <div>
                <SectionLabel>International</SectionLabel>
                <h2 className="mt-3 font-display text-display-m font-semibold leading-[1.1] tracking-[-0.02em] text-black">
                  A global platform born in Africa.
                </h2>
                <p className="mt-4 text-body leading-relaxed text-grey-medium">
                  BuildCore is designed from its foundation for multiple
                  countries, languages, currencies and professional registrations
                  — connecting expertise and opportunity across borders without
                  losing the local context that makes delivery work.
                </p>
                <p className="mt-4 text-[13px] leading-relaxed text-grey-medium">
                  The first release is focused on Kenya. Additional markets open
                  as verified professional networks, compliance pathways and
                  language support are ready.
                </p>
              </div>

              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {INTERNATIONAL_PILLARS.map((item) => (
                  <div key={item.term} className="rounded-[6px] border border-[#E4E7EC] p-5">
                    <dt className="text-[13px] font-semibold text-black">{item.term}</dt>
                    <dd className="mt-2 text-[12px] leading-relaxed text-grey-medium">{item.detail}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        {/* ============ CLOSING CTA ============ */}
        <section id="start" className="bg-black">
          <div className="container-marketing py-16 lg:py-24">
            <div className="mx-auto max-w-[820px] text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/60">Start the conversation</p>
              <h2 className="mt-3 font-display text-display-l font-semibold leading-[1.05] tracking-[-0.025em] text-white">
                Let&apos;s Build What&apos;s Possible.
              </h2>
              <p className="mx-auto mt-6 max-w-[60ch] text-[17px] leading-relaxed text-white/80">
                Tell us what you want to achieve. Whether it&apos;s a building, a
                business, a property or a new skill — we&apos;ll point you toward the
                right expertise and the right next step.
              </p>
              <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <a href="#divisions" className="inline-flex h-12 items-center justify-center rounded-[4px] bg-blue px-6 text-[15px] font-medium text-white transition-colors duration-150 hover:bg-[#0557DB] hover:no-underline">
                  Explore Our Solutions
                </a>
                <Link href="/contact" className="inline-flex h-12 items-center justify-center rounded-[4px] border border-white/20 bg-white/5 px-6 text-[15px] font-medium text-white transition-colors duration-150 hover:bg-white/10 hover:no-underline">
                  Contact BuildCore
                </Link>
              </div>
              <p className="mt-6 text-[12px] text-white/60">
                Official contact details are being confirmed and will be
                published here.
              </p>
            </div>
          </div>
        </section>
    </>
  );
}
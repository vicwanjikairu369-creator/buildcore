import { requireAdministrator } from "@/lib/auth/guard";

export const dynamic = "force-dynamic";

const unavailableModules: Record<string, string> = {
  supply: "BuildCore Supply",
  properties: "BuildCore Properties",
  academy: "Academy",
  "digital-solutions": "Digital Solutions",
  "legal-services": "Legal Services",
  payments: "Payments & Finance",
  moderation: "Reviews & Moderation",
  content: "Content Management",
  intelligence: "BuildCore Intelligence",
  translations: "Translations & Languages",
  audit: "Audit Logs",
  settings: "System Settings",
};

export default async function UnavailableAdminModule({ params }: { params: Promise<{ module: string }> }) {
  await requireAdministrator();
  const { module } = await params;
  const title = unavailableModules[module] ?? "Module";

  return (
    <section className="border border-[#E4E6EB] bg-white p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#65676B]">Unavailable module</p>
      <h1 className="mt-2 text-xl font-semibold">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm text-[#65676B]">
        This module is prepared in the navigation but has no production implementation in the current database and route chain.
      </p>
    </section>
  );
}

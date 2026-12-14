import Link from "next/link";
import { StatCard } from "@/components/ui/StatCard";
import { getAdminOverview } from "@/features/admin/service";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const result = await getAdminOverview();

  if (!result.ok) {
    return (
      <section className="border border-[#E4E6EB] bg-white p-6" role="alert">
        <h1 className="text-lg font-semibold">Overview unavailable</h1>
        <p className="mt-2 text-sm text-[#65676B]">{result.message}</p>
      </section>
    );
  }

  const hrefs: Record<string, string | undefined> = {
    'Total registered users': '/admin/users',
    'Users & Accounts': '/admin/users',
    'Professionals': '/admin/users',
    'Suppliers': '/admin/users',
    'Property owners': '/admin/users',
    'Property agents': '/admin/users',
    'Learners': '/admin/users',
    'Projects': '/admin/projects',
    'Open service enquiries': '/admin/enquiries',
    'Pending verifications': '/admin/professional-verification',
    'Marketplace listings': '/admin/moderation',
    'Open project issues': '/admin/projects',
    'Payments & transactions': '/admin/payments',
  };

  return (
    <div>
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#65676B]">BuildCore administration</p>
        <h1 className="mt-1 text-2xl font-semibold text-[#171717]">Platform overview</h1>
      </header>

      <section className="mt-6" aria-labelledby="platform-summary">
        <h2 id="platform-summary" className="mb-3 text-sm font-semibold text-[#171717]">Platform summary</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {result.data.metrics.map((metric) => (
            <StatCard
              key={metric.label}
              title={metric.label}
              value={metric.value === null ? "Unavailable" : metric.value}
              description={metric.unavailableReason}
              href={metric.value === null ? undefined : hrefs[metric.label]}
            />
          ))}
        </div>
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.5fr)]">
        <div className="border border-[#E4E6EB] bg-white">
          <div className="flex items-center justify-between border-b border-[#E4E6EB] px-5 py-4">
            <h2 className="text-base font-semibold">Recent platform activity</h2>
            <Link href="/admin/audit" className="text-sm font-semibold text-[#0866FF] hover:underline">View audit logs</Link>
          </div>
          {result.data.activityUnavailableReason ? (
            <p className="px-5 py-8 text-sm text-[#65676B]" role="status">{result.data.activityUnavailableReason}</p>
          ) : result.data.recentActivity.length === 0 ? (
            <p className="px-5 py-8 text-sm text-[#65676B]">No recent platform activity is available.</p>
          ) : (
            <ul className="divide-y divide-[#E4E6EB]">
              {result.data.recentActivity.map((item) => (
                <li key={item.id} className="px-5 py-4">
                  {item.href ? (
                    <Link href={item.href} className="group block">
                      <p className="text-sm font-semibold group-hover:text-[#0866FF]">{item.title}</p>
                      <p className="mt-1 text-sm text-[#65676B]">{item.detail}</p>
                    </Link>
                  ) : (
                    <>
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p className="mt-1 text-sm text-[#65676B]">{item.detail}</p>
                    </>
                  )}
                  <time className="mt-2 block text-xs text-[#65676B]" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
                </li>
              ))}
            </ul>
          )}
          {result.data.activityWarning && (
            <p className="border-t border-[#E4E6EB] px-5 py-3 text-xs text-[#65676B]" role="status">{result.data.activityWarning}</p>
          )}
        </div>

        <aside className="border border-[#E4E6EB] bg-white p-5">
          <h2 className="text-base font-semibold">Administration</h2>
          <div className="mt-4 space-y-2">
            <Link href="/admin/users" className="block border-b border-[#E4E6EB] py-3 text-sm font-medium hover:text-[#0866FF]">Manage accounts</Link>
            <Link href="/admin/professional-verification" className="block border-b border-[#E4E6EB] py-3 text-sm font-medium hover:text-[#0866FF]">Review professionals</Link>
            <Link href="/admin/projects" className="block border-b border-[#E4E6EB] py-3 text-sm font-medium hover:text-[#0866FF]">Inspect projects</Link>
            <Link href="/admin/enquiries" className="block py-3 text-sm font-medium hover:text-[#0866FF]">Open enquiries</Link>
          </div>
        </aside>
      </section>
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { NotificationBell } from "@/components/communication/NotificationBell";
import { CustomerServiceEnquiryHistory } from "@/components/professionals/CustomerServiceEnquiryHistory";
import { ProfessionalServiceEnquiriesSection } from "@/components/professionals/ProfessionalServiceEnquirySection";
import { ProfessionalServicesSection } from "@/components/professionals/ProfessionalServiceSection";
import { getMessages, getNestedMessage } from "@/lib/i18n/messages";
import { type Locale } from "@/lib/i18n/locales";
import { CrmWorkspace } from "@/components/crm/CrmWorkspace";
import { BookingOrderWorkspace } from "@/components/crm/BookingOrderWorkspace";
import { FinancialWorkspace } from "@/components/payments/FinancialWorkspace";
import { MarketplaceCommerceWorkspace } from "@/components/commerce/MarketplaceCommerceWorkspace";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ enquiryId?: string; enquiryRole?: string }>;
}) {
  const requestHeaders = await headers();
  const locale = (requestHeaders.get("x-buildcore-locale") ?? "en") as Locale;
  const messages = getMessages(locale);
  const t = (key: string) => getNestedMessage(messages, key);
  const { enquiryId: requestedEnquiryId, enquiryRole } = await searchParams;
  const initialEnquiryId =
    requestedEnquiryId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestedEnquiryId)
      ? requestedEnquiryId
      : undefined;

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError && authError.status !== 400 && authError.status !== 401) {
    return (
      <DashboardNotice
        title="Workspace unavailable"
        message="We could not verify your session. Please try again."
      />
    );
  }
  if (!authData.user) {
    redirect("/login?next=%2Fdashboard");
  }

  const [{ data: profile, error: profileError }, { data: roleRows, error: rolesError }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("display_name")
        .eq("id", authData.user.id)
        .maybeSingle(),
      supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", authData.user.id),
    ]);

  if (profileError || rolesError) {
    return (
      <DashboardNotice
        title="Workspace information unavailable"
        message="Your session is active, but account details could not be loaded. Please refresh or try again later."
      />
    );
  }

  const name = profile?.display_name?.trim() || "there";
  const roles = (roleRows ?? [])
    .map((row) => row.role)
    .filter((role): role is string => typeof role === "string");

  const [enquiriesResult, quotationsResult, bookingsResult, ordersResult, projectsResult, invoicesResult] = await Promise.all([
    supabase.from("service_enquiries").select("id,reference_number,status,created_at").or(`customer_user_id.eq.${authData.user.id},professional_user_id.eq.${authData.user.id}`).order("created_at", { ascending: false }).limit(5),
    supabase.from("crm_quotations").select("id,reference_number,status,total_minor,currency,created_at").or(`customer_user_id.eq.${authData.user.id},provider_user_id.eq.${authData.user.id}`).order("created_at", { ascending: false }).limit(5),
    supabase.from("crm_bookings").select("id,reference_number,status,starts_at,created_at").or(`customer_user_id.eq.${authData.user.id},provider_user_id.eq.${authData.user.id}`).order("created_at", { ascending: false }).limit(5),
    supabase.from("crm_service_orders").select("id,reference_number,status,created_at").or(`customer_user_id.eq.${authData.user.id},provider_user_id.eq.${authData.user.id}`).order("created_at", { ascending: false }).limit(5),
    supabase.from("projects").select("id,title,status,updated_at").or(`owner_id.eq.${authData.user.id},visibility.eq.public`).order("updated_at", { ascending: false }).limit(5),
    supabase.from("financial_invoices").select("id,invoice_number,status,total_minor,currency,issued_at").or(`customer_user_id.eq.${authData.user.id},provider_user_id.eq.${authData.user.id}`).order("issued_at", { ascending: false }).limit(5),
  ]);
  const statusUnavailable =
    [enquiriesResult, quotationsResult, bookingsResult, ordersResult, projectsResult, invoicesResult].some((result) => result.error);

  return (
    <div className="min-h-[65vh] bg-grey-light px-4 py-10 text-black sm:px-6 lg:py-14">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-grey-medium">
              {t("dashboard.workspace")}
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              {t("dashboard.welcome")}, {name}
            </h1>
          </div>
          <NotificationBell />
        </div>
        <p className="mt-3 text-sm text-grey-medium">
          {roles.length > 0
            ? `Account roles: ${roles.join(", ")}`
            : t("dashboard.getStarted")}
        </p>

        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <DashboardCard
            title={t("profile.title")}
            description="Review and update your account profile."
            href="/settings/profile"
            action="Manage profile"
          />
          <DashboardCard
            title="Discover"
            description="Search published professional services and public professional profiles."
            href="/search"
            action="Open discovery"
          />
          <DashboardCard
            title="Account settings"
            description="Manage security, privacy and notification preferences."
            href="/settings"
            action="Open settings"
          />
        </div>

        <section className="mt-8 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Get started</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-grey-medium">
            Browse published service offerings or update your profile to help
            customers find the right expertise.
          </p>
          <Link
            href="/search?category=services"
            className="mt-4 inline-block text-sm font-medium text-blue hover:underline"
          >
            Discover services
          </Link>
        </section>

        <section className="mt-8 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold">My ecosystem activity</h2>
          {statusUnavailable ? (
            <p className="mt-3 text-sm text-[#946200]" role="status">
              Some status sources are unavailable. Existing records are not shown as complete when their table or policy could not be queried.
            </p>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <StatusList title="Enquiries" rows={(enquiriesResult.data ?? []).map((row) => ({ id: String(row.id), label: String(row.reference_number ?? row.id), status: String(row.status), href: "/dashboard" }))} />
              <StatusList title="Quotations" rows={(quotationsResult.data ?? []).map((row) => ({ id: String(row.id), label: String(row.reference_number), status: String(row.status), href: "/dashboard" }))} />
              <StatusList title="Bookings" rows={(bookingsResult.data ?? []).map((row) => ({ id: String(row.id), label: String(row.reference_number), status: String(row.status), href: "/dashboard" }))} />
              <StatusList title="Service orders" rows={(ordersResult.data ?? []).map((row) => ({ id: String(row.id), label: String(row.reference_number), status: String(row.status), href: "/dashboard" }))} />
              <StatusList title="Projects" rows={(projectsResult.data ?? []).map((row) => ({ id: String(row.id), label: String(row.title), status: String(row.status), href: `/projects/${row.id}` }))} />
              <StatusList title="Invoices" rows={(invoicesResult.data ?? []).map((row) => ({ id: String(row.id), label: String(row.invoice_number), status: String(row.status), href: "/payments" }))} />
            </div>
          )}
        </section>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <section className="rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-semibold">Saved professionals and services</h2>
            <p className="mt-2 text-sm leading-relaxed text-grey-medium">
              Saved-item persistence is not available in the current database chain.
              No temporary browser list is presented as account-saved data.
            </p>
            <Link
              href="/search"
              className="mt-4 inline-block text-sm font-medium text-blue hover:underline"
            >
              Discover services
            </Link>
          </section>
          <section className="rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-semibold">Projects</h2>
            <p className="mt-2 text-sm leading-relaxed text-grey-medium">
              Create and manage construction or consultancy project workspaces.
              Data appears only after the ProjectOS migration is applied and verified.
            </p>
            <Link
              href="/projects"
              className="mt-4 inline-block text-sm font-medium text-blue hover:underline"
            >
              Open ProjectOS
            </Link>
          </section>
        </div>

        {roles.includes("professional") && (
          <>
            <section id="offerings" className="mt-8 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
              <ProfessionalServicesSection
                professional={{
                  userId: authData.user.id,
                  displayName: profile?.display_name?.trim() || "Professional",
                }}
                ownerUserId={authData.user.id}
              />
            </section>
            <section id="enquiries" className="mt-8 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
              <ProfessionalServiceEnquiriesSection
                initialEnquiryId={enquiryRole === "professional" ? initialEnquiryId : undefined}
              />
            </section>
            <section className="mt-8 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
              <CrmWorkspace providerView />
            </section>
            <section className="mt-8 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
              <BookingOrderWorkspace providerView />
            </section>
          </>
        )}

        {roles.includes("customer") && (
          <>
            <section id="customer-enquiries" className="mt-8 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
              <CustomerServiceEnquiryHistory
                initialEnquiryId={enquiryRole === "customer" ? initialEnquiryId : undefined}
              />
            </section>
            <section className="mt-8 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
              <CrmWorkspace providerView={false} />
            </section>
            <section className="mt-8 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
              <BookingOrderWorkspace providerView={false} />
            </section>
          </>
        )}

        {(roles.includes("customer") || roles.includes("supplier") || roles.includes("property_owner") || roles.includes("property_agent")) && (
          <section className="mt-8 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
            <MarketplaceCommerceWorkspace
              supplierView={
                roles.includes("supplier")
                || roles.includes("property_owner")
                || roles.includes("property_agent")
              }
            />
          </section>
        )}

        <section className="mt-8 rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
          <FinancialWorkspace providerView={roles.includes("professional") || roles.includes("administrator")} />
        </section>
      </div>
    </div>
  );
}

function StatusList({
  title,
  rows,
}: {
  title: string;
  rows: readonly { id: string; label: string; status: string; href: string }[];
}) {
  return (
    <section className="rounded-md border border-[#E4E7EC] p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-xs text-[#65676B]">No records available.</p>
      ) : (
        <ul className="mt-3 divide-y divide-[#E4E7EC]">
          {rows.map((row) => (
            <li key={row.id} className="py-2">
              {row.href.startsWith("/projects/") ? (
                <Link href={row.href} className="block">
                  <span className="text-xs font-medium">{row.label}</span>
                  <span className="mt-1 block text-xs text-[#65676B]">{row.status}</span>
                </Link>
              ) : (
                <>
                  <span className="text-xs font-medium">{row.label}</span>
                  <span className="mt-1 block text-xs text-[#65676B]">{row.status}</span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DashboardCard({
  title,
  description,
  href,
  action,
}: {
  title: string;
  description: string;
  href: string;
  action: string;
}) {
  return (
    <section className="flex flex-col rounded-md border border-[#E4E7EC] bg-white p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-grey-medium">
        {description}
      </p>
      <Link
        href={href}
        className="mt-5 inline-flex min-h-11 items-center justify-center rounded-sm border border-[#C9CDD3] px-4 text-sm font-medium text-black hover:bg-grey-light hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue"
      >
        {action}
      </Link>
    </section>
  );
}

function DashboardNotice({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div className="min-h-[50vh] bg-grey-light px-4 py-16">
      <div
        role="alert"
        className="mx-auto max-w-2xl rounded-md border border-[#E6A23C]/40 bg-white p-6"
      >
        <h1 className="text-xl font-semibold text-black">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-grey-medium">{message}</p>
        <Link
          href="/login?next=%2Fdashboard"
          className="mt-4 inline-block text-sm font-medium text-blue hover:underline"
        >
          Return to sign in
        </Link>
      </div>
    </div>
  );
}

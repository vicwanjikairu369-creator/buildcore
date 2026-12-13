import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FinancialWorkspace } from "@/components/payments/FinancialWorkspace";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=%2Fpayments");
  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", auth.user.id);
  const roles = (roleRows ?? []).map((row) => String(row.role));
  return (
    <main className="min-h-[65vh] bg-[#F2F4F7] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-6xl rounded-md border border-[#E4E7EC] bg-white p-5 sm:p-6">
        <FinancialWorkspace providerView={roles.includes("professional") || roles.includes("administrator")} />
      </div>
    </main>
  );
}

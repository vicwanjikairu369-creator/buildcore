import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { NotificationPreferencesClient } from "@/components/communication/NotificationPreferencesClient";

export const dynamic = "force-dynamic";

export default async function NotificationPreferencesPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?next=%2Fmessages%2Fpreferences");
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-semibold">Notification preferences</h1>
      <p className="mt-2 text-sm text-[#65676B]">Choose which BuildCore notifications are enabled for your account.</p>
      <div className="mt-6"><NotificationPreferencesClient /></div>
    </main>
  );
}

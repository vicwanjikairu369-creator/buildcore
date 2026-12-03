import { redirect } from "next/navigation";
import { NotificationCentreClient } from "@/components/communication/NotificationCentreClient";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error && error.status !== 400 && error.status !== 401) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 text-black sm:px-6">
        <h1 className="text-2xl font-semibold">Notifications unavailable</h1>
        <p className="mt-2 text-sm text-grey-medium">
          We could not verify your session. Refresh the page or try again later.
        </p>
      </main>
    );
  }
  if (!data.user) redirect("/login?next=%2Fnotifications");

  return (
    <main>
      <NotificationCentreClient />
    </main>
  );
}

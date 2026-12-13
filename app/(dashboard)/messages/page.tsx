import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UnifiedMessagingClient } from "@/components/communication/UnifiedMessagingClient";

export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error && error.status !== 400 && error.status !== 401) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12">
        <h1 className="text-xl font-semibold">Messages unavailable</h1>
        <p className="mt-2 text-sm text-[#65676B]">Your session could not be verified.</p>
      </main>
    );
  }
  if (!data.user) redirect("/login?next=%2Fmessages");
  return <UnifiedMessagingClient currentUserId={data.user.id} />;
}

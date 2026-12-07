import { requireAdministrator } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  await requireAdministrator();
  const supabase = await createClient();
  const profilesResult = await supabase
    .from("profiles")
    .select("id, display_name, username, country, city, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (profilesResult.error) {
    return <DataNotice title="Account directory unavailable" detail="Profile or role records could not be loaded under the administrator policies." />;
  }

  const profileIds = (profilesResult.data ?? []).map((profile) => profile.id);
  const rolesResult = profileIds.length
    ? await supabase
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", profileIds)
    : { data: [], error: null };

  if (rolesResult.error) {
    return <DataNotice title="Account directory unavailable" detail="Profile or role records could not be loaded under the administrator policies." />;
  }

  const rolesByUser = new Map<string, string[]>();
  for (const row of rolesResult.data ?? []) {
    const userId = String(row.user_id);
    rolesByUser.set(userId, [...(rolesByUser.get(userId) ?? []), String(row.role)]);
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold">Users & Accounts</h1>
      <p className="mt-1 text-sm text-[#65676B]">Registered profiles visible under administrator database policies.</p>
      {(profilesResult.data ?? []).length === 0 ? (
        <div className="mt-6 border border-[#E4E6EB] bg-white p-6 text-sm text-[#65676B]">No registered profiles are available.</div>
      ) : (
        <div className="mt-6 overflow-x-auto border border-[#E4E6EB] bg-white">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-[#E4E6EB] bg-[#F8F9FB] text-xs uppercase text-[#65676B]"><tr><th className="px-4 py-3">Account</th><th className="px-4 py-3">Location</th><th className="px-4 py-3">Roles</th><th className="px-4 py-3">Created</th></tr></thead>
            <tbody className="divide-y divide-[#E4E6EB]">
              {(profilesResult.data ?? []).map((profile) => (
                <tr key={profile.id}><td className="px-4 py-3"><strong>{profile.display_name}</strong>{profile.username && <div className="text-xs text-[#65676B]">@{profile.username}</div>}</td><td className="px-4 py-3 text-[#65676B]">{[profile.city, profile.country].filter(Boolean).join(', ') || 'Not set'}</td><td className="px-4 py-3">{rolesByUser.get(String(profile.id))?.join(', ') || 'No assigned role'}</td><td className="px-4 py-3 text-[#65676B]">{new Date(profile.created_at).toLocaleDateString()}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function DataNotice({ title, detail }: { title: string; detail: string }) {
  return <section className="border border-[#E4E6EB] bg-white p-6" role="alert"><h1 className="text-lg font-semibold">{title}</h1><p className="mt-2 text-sm text-[#65676B]">{detail}</p></section>;
}

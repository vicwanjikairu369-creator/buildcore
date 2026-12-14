import { requireAdministrator } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { isUserRole } from "@/lib/auth/roles";
import { UserRoleControls } from "@/components/admin/UserRoleControls";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; role?: string }>;
}) {
  await requireAdministrator();
  const params = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("profiles")
    .select("id, display_name, username, country, city, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (params.search?.trim()) {
    const search = params.search.trim();
    query = query.or(`display_name.ilike.%${search}%,username.ilike.%${search}%`);
  }

  const profilesResult = await query;
  if (profilesResult.error) {
    return <DataNotice title="Account directory unavailable" detail="Profile or role records could not be loaded under the administrator policies." />;
  }

  const profileIds = (profilesResult.data ?? []).map((profile) => profile.id);
  const rolesResult = profileIds.length
    ? await supabase.from("user_roles").select("user_id, role").in("user_id", profileIds)
    : { data: [] as { user_id: string; role: string }[], error: null };
  if (rolesResult.error) {
    return <DataNotice title="Account directory unavailable" detail="Profile or role records could not be loaded under the administrator policies." />;
  }

  const rolesByUser = new Map<string, string[]>();
  for (const row of rolesResult.data ?? []) {
    const userId = String(row.user_id);
    rolesByUser.set(userId, [...(rolesByUser.get(userId) ?? []), String(row.role)]);
  }

  const roleFilter = params.role && isUserRole(params.role) ? params.role : null;
  const visibleProfiles = (profilesResult.data ?? []).filter(
    (profile) => !roleFilter || rolesByUser.get(String(profile.id))?.includes(roleFilter)
  );

  return (
    <section>
      <h1 className="text-2xl font-semibold">Users & Accounts</h1>
      <p className="mt-1 text-sm text-[#65676B]">Search trusted profile and role records. Account suspension is not available in the current identity schema.</p>
      <form className="mt-5 flex flex-wrap items-end gap-3" method="get">
        <label className="text-xs font-medium text-[#65676B]">
          Search name or username
          <input name="search" defaultValue={params.search ?? ""} className="mt-1 block h-10 min-w-64 rounded-sm border border-[#C9CDD3] bg-white px-3 text-sm" />
        </label>
        <label className="text-xs font-medium text-[#65676B]">
          Role
          <select name="role" defaultValue={params.role ?? ""} className="mt-1 block h-10 min-w-40 rounded-sm border border-[#C9CDD3] bg-white px-3 text-sm">
            <option value="">All roles</option>
            <option value="customer">Customer</option>
            <option value="professional">Professional</option>
            <option value="contractor">Contractor</option>
            <option value="supplier">Supplier</option>
            <option value="property_owner">Property owner</option>
            <option value="property_agent">Property agent</option>
            <option value="student">Student</option>
            <option value="trainer">Trainer</option>
            <option value="administrator">Administrator</option>
          </select>
        </label>
        <button className="h-10 rounded-sm bg-[#0866FF] px-4 text-sm font-semibold text-white">Apply</button>
      </form>

      {visibleProfiles.length === 0 ? (
        <div className="mt-6 border border-[#E4E6EB] bg-white p-6 text-sm text-[#65676B]">No matching profiles are available.</div>
      ) : (
        <div className="mt-6 overflow-x-auto border border-[#E4E6EB] bg-white">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-[#E4E6EB] bg-[#F8F9FB] text-xs uppercase text-[#65676B]">
              <tr><th className="px-4 py-3">Account</th><th className="px-4 py-3">Location</th><th className="px-4 py-3">Roles</th><th className="px-4 py-3">Created</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E4E6EB]">
              {visibleProfiles.map((profile) => (
                <tr key={profile.id}>
                  <td className="px-4 py-3"><strong>{profile.display_name}</strong>{profile.username && <div className="text-xs text-[#65676B]">@{profile.username}</div>}</td>
                  <td className="px-4 py-3 text-[#65676B]">{[profile.city, profile.country].filter(Boolean).join(", ") || "Not set"}</td>
                  <td className="px-4 py-3">
                    {rolesByUser.get(String(profile.id))?.join(", ") || "No assigned role"}
                    <UserRoleControls userId={String(profile.id)} roles={rolesByUser.get(String(profile.id)) ?? []} />
                  </td>
                  <td className="px-4 py-3 text-[#65676B]">{new Date(profile.created_at).toLocaleDateString()}</td>
                </tr>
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

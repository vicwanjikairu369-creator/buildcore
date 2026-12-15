export function safeRedirectPath(raw: string | null): string | null {
  if (!raw) return null;
  if (!raw.startsWith("/") || raw.startsWith("//")) return null;
  if (raw.includes("\\") || raw.includes("%5c") || raw.includes("%5C")) return null;
  if (/[\x00-\x1f\x7f]/.test(raw)) return null;
  return raw;
}

export function loginRedirectPath(nextPath: string | null): string {
  const safePath = safeRedirectPath(nextPath);
  return safePath ? `/login?next=${encodeURIComponent(safePath)}` : "/login";
}

export type WorkspaceRole = "administrator" | "professional" | "customer";

export function roleWorkspacePath(roles: readonly string[]): string | null {
  if (roles.includes("administrator")) return "/admin";
  if (roles.includes("professional")) return "/professional";
  if (roles.includes("customer")) return "/dashboard";
  return null;
}

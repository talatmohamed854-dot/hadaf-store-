/**
 * Tenant access boundary.
 * Call this from server-only code after authenticating the user. Never accept
 * workspaceId from an untrusted browser request as proof of membership.
 */
export type WorkspaceAccess = {
  userId: string;
  workspaceId: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
};

export function assertWorkspaceAccess(
  access: WorkspaceAccess | null,
  allowedRoles?: WorkspaceAccess["role"][]
): WorkspaceAccess {
  if (!access) throw new Error("UNAUTHORIZED");
  if (allowedRoles && !allowedRoles.includes(access.role)) throw new Error("FORBIDDEN");
  return access;
}

export function workspaceWhere<T extends Record<string, unknown>>(
  access: WorkspaceAccess,
  where: T = {} as T
) {
  assertWorkspaceAccess(access);
  return { ...where, workspaceId: access.workspaceId };
}

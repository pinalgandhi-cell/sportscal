import { requireFamilySession } from "@/lib/auth/session";

export async function requireFamilyAdmin() {
  const session = await requireFamilySession();

  if (session.user.familyRole !== "admin") {
    throw new Error("Admin access required");
  }

  return session;
}

export function isViewerRole(role?: string) {
  return role === "viewer";
}

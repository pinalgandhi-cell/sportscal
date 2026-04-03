import { redirect } from "next/navigation";
import { auth } from "@/auth";

export async function requireSession() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/");
  }

  return session;
}

export async function requireFamilySession() {
  const session = await requireSession();

  if (!session.user.familyId) {
    redirect("/setup");
  }

  return session;
}

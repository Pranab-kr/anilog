import "server-only";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export async function getOptionalUser() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  return session?.user ?? null;
}

export async function getCurrentUser() {
  const user = await getOptionalUser();
  if (!user) {
    throw new Error("Unauthorized");
  }
  return user;
}

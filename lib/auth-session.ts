import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

/** Per-request memoized session lookup to avoid duplicate DB session queries in RSC trees. */
export const getOptionalUser = cache(async () => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  return session?.user ?? null;
});

export async function getCurrentUser() {
  const user = await getOptionalUser();
  if (!user) {
    throw new Error("Unauthorized");
  }
  return user;
}

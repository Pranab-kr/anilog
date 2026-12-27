import { createAuthClient } from "better-auth/react";

const baseURL = process.env.NEXT_PUBLIC_APP_URL;

export const authClient = createAuthClient(baseURL ? { baseURL } : {});

// Router navigation preserves module-level Zustand state and the SWR cache.
// A new document gives the next account a fresh runtime, including in other tabs.
export function navigateAfterAuth(path: "/" | "/login") {
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel("anilog-session");
    channel.postMessage("changed");
    channel.close();
  }
  window.location.replace(path);
}

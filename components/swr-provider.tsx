"use client";

import { useEffect } from "react";
import { SWRConfig } from "swr";

/** App-wide SWR defaults. */
export function SWRProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const channel = typeof BroadcastChannel !== "undefined"
      ? new BroadcastChannel("anilog-session")
      : null;
    const reload = () => window.location.reload();
    const onRestore = (event: PageTransitionEvent) => {
      if (event.persisted) reload();
    };
    channel?.addEventListener("message", reload);
    window.addEventListener("pageshow", onRestore);
    return () => {
      channel?.close();
      window.removeEventListener("pageshow", onRestore);
    };
  }, []);

  return (
    <SWRConfig
      value={{
        dedupingInterval: 60_000,
        revalidateOnFocus: false,
      }}
    >
      {children}
    </SWRConfig>
  );
}

"use client";

import { useEffect } from "react";
import { watchSessionChanges } from "@/lib/session-navigation";
import { SWRConfig } from "swr";

/** App-wide SWR defaults. */
export function SWRProvider({ children }: { children: React.ReactNode }) {
  useEffect(watchSessionChanges, []);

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

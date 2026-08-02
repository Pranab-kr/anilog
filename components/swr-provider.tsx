"use client";

import { SWRConfig } from "swr";

/** App-wide SWR defaults. */
export function SWRProvider({ children }: { children: React.ReactNode }) {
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

"use client";

import { SWRConfig } from "swr";

/**
 * App-wide SWR defaults.
 *
 * - `dedupingInterval`: coalesce requests fired within 60s for the same key.
 *   The library's default is just 2s, which is too aggressive for data that
 *   rarely changes (AniList schedules, connection status) and means the same
 *   action can trigger several full refetches.
 * - `revalidateOnFocus: false`: a tab refocus is not a signal that data went
 *   stale. Per-hook config can still opt back in (the notifications bell does,
 *   because unread counts are time-sensitive).
 *
 * Hooks keep their own configs as before; anything they set overrides these.
 */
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

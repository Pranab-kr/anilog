"use client";

import useSWR from "swr";

export function formatAiringCountdown(seconds: number) {
  if (seconds <= 0) return "aired";
  if (seconds < 60) return "in <1m";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  if (hours >= 24) return `in ${Math.floor(hours / 24)}d ${hours % 24}h`;
  return hours ? `in ${hours}h ${minutes}m` : `in ${minutes}m`;
}

export function AiringCountdown({ airingAt }: { airingAt: number }) {
  // Share a local clock across cards without refetching cached schedules.
  const { data: now } = useSWR("airing-clock", () => Math.floor(Date.now() / 1000), {
    refreshInterval: 30_000,
    dedupingInterval: 5_000,
    revalidateOnFocus: true,
  });
  return now === undefined ? null : formatAiringCountdown(airingAt - now);
}

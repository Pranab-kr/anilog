"use client";

import { useCallback } from "react";
import useSWR from "swr";
import {
  getAniListConnection,
  checkAniListConfigured,
  disconnectAniList,
  type AniListConnection,
} from "@/actions/anilist";
import { toast } from "sonner";

interface AniListState {
  connection: AniListConnection;
  configured: boolean;
}

const ANILIST_CONNECTION_KEY = "anilist-connection";
const DISCONNECTED_CONNECTION: AniListConnection = {
  connected: false,
  username: null,
  anilistUserId: null,
};

async function fetchAniListState(): Promise<AniListState> {
  const [connectionResult, configured] = await Promise.all([
    getAniListConnection(),
    checkAniListConfigured(),
  ]);

  if (!connectionResult.success || !connectionResult.data) {
    throw new Error(
      connectionResult.error ?? "Failed to get AniList connection",
    );
  }

  return {
    connection: connectionResult.data,
    configured,
  };
}

export function useAniList() {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    ANILIST_CONNECTION_KEY,
    fetchAniListState,
    {
      shouldRetryOnError: false,
    },
  );

  const disconnect = useCallback(async () => {
    try {
      const result = await disconnectAniList();
      if (!result.success) {
        toast.error(result.error ?? "Failed to disconnect");
        return false;
      }

      await mutate(
        (current) => ({
          connection: DISCONNECTED_CONNECTION,
          configured: current?.configured ?? false,
        }),
        { revalidate: false },
      );
      toast.success("AniList disconnected");
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to disconnect",
      );
      return false;
    }
  }, [mutate]);

  return {
    connection: data?.connection ?? null,
    configured: data?.configured ?? false,
    loading: isLoading || isValidating,
    error: data ? undefined : error,
    disconnect,
  };
}

import { Inngest } from "inngest";

export const inngest = new Inngest({
  id: "anilog",
  name: "AniLog",
});

export async function sendInngestEvent(
  event: Parameters<typeof inngest.send>[0],
  options: { throwOnError?: boolean } = {},
): Promise<{ ok: boolean; error?: string }> {
  try {
    await inngest.send(event);
    return { ok: true };
  } catch (error) {
    console.error("Failed to enqueue Inngest event:", error);
    if (options.throwOnError) {
      throw error;
    }
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Failed to enqueue background job",
    };
  }
}

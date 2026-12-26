import { describe, expect, it } from "vitest";
import {
  createMediaSchema,
  updateMediaProgressSchema,
  updateMediaSchema,
} from "@/validation/media.validation";

describe("media validation schemas", () => {
  it("accepts valid media creation payloads and trims titles", () => {
    const parsed = createMediaSchema.safeParse({
      title: "  Monster  ",
      type: "anime",
      status: "watching",
      coverImage: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx19.jpg",
      progress: 10,
      total: 74,
      rating: 9.5,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.title).toBe("Monster");
    }
  });

  it("rejects empty titles, invalid ratings, and unsafe cover URLs", () => {
    expect(createMediaSchema.safeParse({ title: "   ", type: "anime" }).success).toBe(false);
    expect(
      createMediaSchema.safeParse({ title: "Test", type: "anime", rating: 11 }).success,
    ).toBe(false);
    expect(
      createMediaSchema.safeParse({
        title: "Test",
        type: "anime",
        coverImage: "javascript:alert(1)",
      }).success,
    ).toBe(false);
  });

  it("validates UUIDs and non-negative integer progress on updates", () => {
    const validUuid = "123e4567-e89b-12d3-a456-426614174000";
    expect(
      updateMediaProgressSchema.safeParse({ id: validUuid, progress: 5 }).success,
    ).toBe(true);
    expect(
      updateMediaProgressSchema.safeParse({ id: "not-a-uuid", progress: 5 }).success,
    ).toBe(false);
    expect(
      updateMediaProgressSchema.safeParse({ id: validUuid, progress: -1 }).success,
    ).toBe(false);
    expect(
      updateMediaSchema.safeParse({ id: validUuid, rating: 8.5 }).success,
    ).toBe(true);
  });
});

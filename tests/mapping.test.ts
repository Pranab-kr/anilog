import { describe, expect, it } from "vitest";
import {
  anilistStatusToLocal,
  anilistTypeToLocal,
  localStatusToAnilist,
  pickCover,
  pickTitle,
  pickTotal,
} from "@/lib/anilist/mapping";

describe("AniList mapping helpers", () => {
  it("maps AniList statuses to local statuses and back", () => {
    expect(anilistStatusToLocal("CURRENT")).toBe("watching");
    expect(anilistStatusToLocal("REPEATING")).toBe("rewatching");
    expect(anilistStatusToLocal("COMPLETED")).toBe("completed");
    expect(anilistStatusToLocal("PAUSED")).toBe("paused");
    expect(anilistStatusToLocal("DROPPED")).toBe("dropped");
    expect(anilistStatusToLocal("PLANNING")).toBe("plan");
    expect(anilistStatusToLocal(null)).toBe("plan");

    expect(localStatusToAnilist("watching")).toBe("CURRENT");
    expect(localStatusToAnilist("rewatching")).toBe("REPEATING");
    expect(localStatusToAnilist("plan")).toBe("PLANNING");
  });

  it("maps AniList media types to local types", () => {
    expect(anilistTypeToLocal("ANIME")).toBe("anime");
    expect(anilistTypeToLocal("MANGA")).toBe("manga");
    expect(anilistTypeToLocal(null)).toBe("manga");
  });

  it("picks best available title and cover image", () => {
    expect(
      pickTitle({ title: { english: "Frieren", romaji: "Sousou", native: "葬送" } }),
    ).toBe("Frieren");
    expect(
      pickTitle({ title: { english: null, romaji: "Sousou", native: "葬送" } }),
    ).toBe("Sousou");
    expect(
      pickTitle({ title: { english: null, romaji: null, native: null } }),
    ).toBe("Untitled");

    expect(pickCover({ coverImage: { large: "https://a/l.jpg", medium: "https://a/m.jpg" } })).toBe(
      "https://a/l.jpg",
    );
    expect(pickCover({ coverImage: { large: null, medium: "https://a/m.jpg" } })).toBe(
      "https://a/m.jpg",
    );
    expect(pickCover({ coverImage: { large: null, medium: null } })).toBeNull();
  });

  it("picks episodes for anime and chapters for manga", () => {
    const base = {
      id: 1,
      mediaId: 10,
      status: "CURRENT" as const,
      progress: 3,
      repeat: 0,
      score: 8,
      notes: null,
      updatedAt: null,
      startedAt: { year: null, month: null, day: null },
      completedAt: { year: null, month: null, day: null },
    };

    expect(
      pickTotal({
        ...base,
        media: {
          id: 10,
          title: { romaji: "A", english: null, native: null },
          type: "ANIME",
          coverImage: { large: null, medium: null },
          episodes: 24,
          chapters: null,
        },
      }),
    ).toBe(24);

    expect(
      pickTotal({
        ...base,
        media: {
          id: 10,
          title: { romaji: "M", english: null, native: null },
          type: "MANGA",
          coverImage: { large: null, medium: null },
          episodes: null,
          chapters: 120,
        },
      }),
    ).toBe(120);
  });
});

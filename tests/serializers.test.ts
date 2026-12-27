import { describe, expect, it } from "vitest";
import { buildExportPayload, type ExportEntry } from "@/lib/export/serializers";

const sampleEntries: ExportEntry[] = [
  {
    title: "Steins;Gate",
    type: "anime",
    status: "completed",
    progress: 24,
    total: 24,
    rating: 9.5,
    rewatchCount: 1,
    notes: '=CMD("calc") & "great" <show>',
    anilistMediaId: 12345,
    malId: 9253,
    startedAt: "2024-01-01",
    completedAt: "2024-01-15",
    updatedAt: "2024-01-15T10:00:00.000Z",
  },
  {
    title: "Local Only Manga",
    type: "manga",
    status: "watching",
    progress: 12,
    total: null,
    rating: null,
    rewatchCount: 0,
    notes: null,
    anilistMediaId: 999999,
    malId: null,
    startedAt: null,
    completedAt: null,
    updatedAt: null,
  },
];

describe("export serializers", () => {
  it("serializes JSON payload with metadata and entries", () => {
    const payload = buildExportPayload(
      sampleEntries,
      "json",
      "local",
      "2026-12-26T00:00:00.000Z",
    );
    expect(payload.filename).toBe("anilog-local-2026-12-26.json");
    expect(payload.mimeType).toBe("application/json");
    const parsed = JSON.parse(payload.content);
    expect(parsed.count).toBe(2);
    expect(parsed.entries[0].title).toBe("Steins;Gate");
  });

  it("neutralizes spreadsheet formula injection in CSV cells", () => {
    const payload = buildExportPayload(
      sampleEntries,
      "csv",
      "local",
      "2026-12-26T00:00:00.000Z",
    );
    expect(payload.content).toContain(`"'=CMD(""calc"") & ""great"" <show>"`);
  });

  it("writes MAL IDs (not AniList IDs) and escapes XML entities", () => {
    const payload = buildExportPayload(
      sampleEntries,
      "xml",
      "anilist",
      "2026-12-26T00:00:00.000Z",
    );
    expect(payload.content).toContain("<series_animedb_id>9253</series_animedb_id>");
    // Manga has no malId, so it must emit 0 instead of AniList ID 999999.
    expect(payload.content).toContain("<manga_mangadb_id>0</manga_mangadb_id>");
    expect(payload.content).not.toContain("999999");
    expect(payload.content).toContain("&amp; &quot;great&quot; &lt;show&gt;");
  });
});

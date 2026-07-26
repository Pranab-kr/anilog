import type { MediaStatus, MediaType } from "@/actions/media";

export type ExportFormat = "json" | "csv" | "xml";

/** Normalized shape both the local DB and AniList collections collapse into. */
export interface ExportEntry {
  title: string;
  type: MediaType;
  status: MediaStatus;
  progress: number;
  total: number | null;
  rating: number | null;
  rewatchCount: number;
  notes: string | null;
  anilistMediaId: number | null;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string | null;
}

export interface ExportPayload {
  filename: string;
  mimeType: string;
  content: string;
}

const FORMAT_META: Record<ExportFormat, { ext: string; mimeType: string }> = {
  json: { ext: "json", mimeType: "application/json" },
  csv: { ext: "csv", mimeType: "text/csv" },
  xml: { ext: "xml", mimeType: "application/xml" },
};

export function buildExportPayload(
  entries: ExportEntry[],
  format: ExportFormat,
  source: "local" | "anilist",
  exportedAt: string,
): ExportPayload {
  const { ext, mimeType } = FORMAT_META[format];
  const datePart = exportedAt.slice(0, 10);
  const content =
    format === "json"
      ? toJSON(entries, source, exportedAt)
      : format === "csv"
        ? toCSV(entries)
        : toMALXml(entries, exportedAt);

  return {
    filename: `anilog-${source}-${datePart}.${ext}`,
    mimeType,
    content,
  };
}

/* ── JSON ───────────────────────────────────────────────────────────────── */

function toJSON(
  entries: ExportEntry[],
  source: "local" | "anilist",
  exportedAt: string,
): string {
  return JSON.stringify(
    {
      exportedAt,
      source,
      count: entries.length,
      entries,
    },
    null,
    2,
  );
}

/* ── CSV ────────────────────────────────────────────────────────────────── */

const CSV_COLUMNS: { header: string; get: (e: ExportEntry) => unknown }[] = [
  { header: "title", get: (e) => e.title },
  { header: "type", get: (e) => e.type },
  { header: "status", get: (e) => e.status },
  { header: "progress", get: (e) => e.progress },
  { header: "total", get: (e) => e.total },
  { header: "rating", get: (e) => e.rating },
  { header: "rewatch_count", get: (e) => e.rewatchCount },
  { header: "notes", get: (e) => e.notes },
  { header: "anilist_media_id", get: (e) => e.anilistMediaId },
  { header: "started_at", get: (e) => e.startedAt },
  { header: "completed_at", get: (e) => e.completedAt },
  { header: "updated_at", get: (e) => e.updatedAt },
];

/** RFC 4180: quote when the value contains a comma, quote, or newline. */
function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function toCSV(entries: ExportEntry[]): string {
  const rows = [
    CSV_COLUMNS.map((c) => c.header).join(","),
    ...entries.map((entry) =>
      CSV_COLUMNS.map((c) => csvCell(c.get(entry))).join(","),
    ),
  ];
  return rows.join("\r\n");
}

/* ── MAL-compatible XML ─────────────────────────────────────────────────── */

const MAL_ANIME_STATUS: Record<MediaStatus, string> = {
  watching: "Watching",
  rewatching: "Watching",
  completed: "Completed",
  paused: "On-Hold",
  dropped: "Dropped",
  plan: "Plan to Watch",
};

const MAL_MANGA_STATUS: Record<MediaStatus, string> = {
  watching: "Reading",
  rewatching: "Reading",
  completed: "Completed",
  paused: "On-Hold",
  dropped: "Dropped",
  plan: "Plan to Read",
};

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** MAL expects yyyy-mm-dd, or 0000-00-00 when unset. */
function malDate(value: string | null): string {
  return value ? value.slice(0, 10) : "0000-00-00";
}

function toMALXml(entries: ExportEntry[], exportedAt: string): string {
  const anime = entries.filter((e) => e.type === "anime");
  const manga = entries.filter((e) => e.type === "manga");

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8" ?>',
    `<!-- Exported from AniLog on ${exportedAt} -->`,
    "<myanimelist>",
    "  <myinfo>",
    "    <user_id>0</user_id>",
    "    <user_name>AniLog</user_name>",
    "    <user_export_type>1</user_export_type>",
    `    <user_total_anime>${anime.length}</user_total_anime>`,
    `    <user_total_manga>${manga.length}</user_total_manga>`,
    "  </myinfo>",
  ];

  for (const entry of anime) {
    lines.push(
      "  <anime>",
      `    <series_animedb_id>${entry.anilistMediaId ?? 0}</series_animedb_id>`,
      `    <series_title>${xmlEscape(entry.title)}</series_title>`,
      `    <series_episodes>${entry.total ?? 0}</series_episodes>`,
      `    <my_watched_episodes>${entry.progress}</my_watched_episodes>`,
      `    <my_start_date>${malDate(entry.startedAt)}</my_start_date>`,
      `    <my_finish_date>${malDate(entry.completedAt)}</my_finish_date>`,
      `    <my_score>${entry.rating == null ? 0 : Math.round(entry.rating)}</my_score>`,
      `    <my_status>${MAL_ANIME_STATUS[entry.status]}</my_status>`,
      `    <my_times_watched>${entry.rewatchCount}</my_times_watched>`,
      `    <my_comments>${xmlEscape(entry.notes ?? "")}</my_comments>`,
      "    <update_on_import>1</update_on_import>",
      "  </anime>",
    );
  }

  for (const entry of manga) {
    lines.push(
      "  <manga>",
      `    <manga_mangadb_id>${entry.anilistMediaId ?? 0}</manga_mangadb_id>`,
      `    <manga_title>${xmlEscape(entry.title)}</manga_title>`,
      `    <manga_chapters>${entry.total ?? 0}</manga_chapters>`,
      `    <my_read_chapters>${entry.progress}</my_read_chapters>`,
      `    <my_start_date>${malDate(entry.startedAt)}</my_start_date>`,
      `    <my_finish_date>${malDate(entry.completedAt)}</my_finish_date>`,
      `    <my_score>${entry.rating == null ? 0 : Math.round(entry.rating)}</my_score>`,
      `    <my_status>${MAL_MANGA_STATUS[entry.status]}</my_status>`,
      `    <my_times_read>${entry.rewatchCount}</my_times_read>`,
      `    <my_comments>${xmlEscape(entry.notes ?? "")}</my_comments>`,
      "    <update_on_import>1</update_on_import>",
      "  </manga>",
    );
  }

  lines.push("</myanimelist>");
  return lines.join("\n");
}

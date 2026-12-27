import z from "zod";

const mediaTypeSchema = z.enum(["anime", "manga"]);

const mediaStatusSchema = z.enum([
  "watching",
  "rewatching",
  "completed",
  "paused",
  "dropped",
  "plan",
]);

const safeCoverImageSchema = z
  .string()
  .trim()
  .max(2048, "Cover image URL is too long")
  .refine((val) => {
    if (!val) return true;
    try {
      const url = new URL(val);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  }, "Cover image must be a valid http(s) URL")
  .transform((val) => (val === "" ? null : val));

export const createMediaSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(255, "Title must be 255 characters or fewer"),
  type: mediaTypeSchema,
  status: mediaStatusSchema.optional(),
  coverImage: safeCoverImageSchema.nullable().optional(),
  progress: z.number().int().min(0).max(100_000).optional(),
  rewatchCount: z.number().int().min(0).max(10_000).optional(),
  total: z.number().int().min(0).max(100_000).nullable().optional(),
  rating: z.number().min(0).max(10).nullable().optional(),
  notes: z.string().max(10_000).nullable().optional(),
  anilistMediaId: z.number().int().positive().nullable().optional(),
});

export const updateMediaSchema = z.object({
  id: z.string().uuid("Invalid media ID"),
  title: z
    .string()
    .trim()
    .min(1, "Title cannot be empty")
    .max(255, "Title must be 255 characters or fewer")
    .optional(),
  type: mediaTypeSchema.optional(),
  status: mediaStatusSchema.optional(),
  coverImage: safeCoverImageSchema.nullable().optional(),
  progress: z.number().int().min(0).max(100_000).optional(),
  rewatchCount: z.number().int().min(0).max(10_000).optional(),
  total: z.number().int().min(0).max(100_000).nullable().optional(),
  rating: z.number().min(0).max(10).nullable().optional(),
  notes: z.string().max(10_000).nullable().optional(),
});

const progressWriteSchema = z.object({
  updatedAt: z.date(),
  anilistUserId: z.number().int().positive().nullable(),
  completedRewatch: z.boolean(),
});

export type ProgressWrite = z.infer<typeof progressWriteSchema>;

export const updateMediaProgressSchema = z.object({
  id: z.string().uuid("Invalid media ID"),
  progress: z.number().int().min(0).max(100_000),
  episodes: z.number().int().positive().max(100_000).optional(),
  previous: progressWriteSchema.optional(),
});

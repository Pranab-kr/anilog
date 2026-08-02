import Image from "next/image";
import type { ExploreMediaItem } from "@/actions/explore";
import { cn } from "@/lib/utils";

export interface CoverTile {
  id: number;
  cover: string;
}

/** Tiles per row. */
const ROW_TILES = 20;

/** Narrows an explore result to just what a tile paints. */
export function toCoverTiles(
  items: ExploreMediaItem[],
  limit = ROW_TILES,
): CoverTile[] {
  return items
    .flatMap((item) => {
      /* extraLarge first, despite tiles painting at only 128px. */
      const cover = item.coverImage.extraLarge ?? item.coverImage.large;
      return cover ? [{ id: item.id, cover }] : [];
    })
    .slice(0, limit);
}

function MarqueeRow({
  tiles,
  duration,
  reverse,
}: {
  tiles: CoverTile[];
  duration: number;
  reverse?: boolean;
}) {
  if (tiles.length === 0) return null;

  return (
    /* The animation belongs to the track, not to either copy. */
    <div
      className={cn(
        "marquee-track flex w-max",
        reverse && "marquee-track-reverse",
      )}
      style={{ ["--marquee-duration" as string]: `${duration}s` }}
    >
      {[0, 1].map((copy) => (
        <div key={copy} className="flex shrink-0">
          {tiles.map((tile) => (
            /* Spacing is pr-3 on a wrapper rather than gap-3 on the flex rows. */
            <div key={`${copy}-${tile.id}`} className="shrink-0 pr-3">
              <div className="relative aspect-[2/3] w-24 overflow-hidden rounded-lg border border-border/60 bg-muted sm:w-32">
                <Image
                  src={tile.cover}
                  /* Empty alt, and the wall as a whole is aria-hidden. */
                  alt=""
                  fill
                  // Fixed tile widths, so the browser never needs a candidate
                  // wider than the 128px `sm:` size (2x for retina).
                  sizes="128px"
                  /* Eager, despite most tiles starting offscreen. */
                  loading="eager"
                  className="object-cover"
                />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Two drifting rows of real AniList covers behind the hero. */
export function CoverWall({
  topRow,
  bottomRow,
}: {
  topRow: CoverTile[];
  bottomRow: CoverTile[];
}) {
  if (topRow.length === 0 && bottomRow.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative select-none overflow-hidden py-2"
      style={{
        /* Feathered on all four edges so the wall dissolves into the page instead of ending on a hard rectangle. */
        maskImage:
          "linear-gradient(to right, transparent, black 12%, black 88%, transparent), linear-gradient(to bottom, transparent, black 25%, black 70%, transparent)",
        maskComposite: "intersect",
        WebkitMaskImage:
          "linear-gradient(to right, transparent, black 12%, black 88%, transparent), linear-gradient(to bottom, transparent, black 25%, black 70%, transparent)",
        WebkitMaskComposite: "source-in",
      }}
    >
      <div className="flex flex-col gap-3 opacity-70">
        <MarqueeRow tiles={topRow} duration={72} />
        <MarqueeRow tiles={bottomRow} duration={92} reverse />
      </div>
    </div>
  );
}

/** Placeholder with the wall's exact footprint, so streaming it in doesn't shift the hero. */
export function CoverWallSkeleton() {
  return (
    <div aria-hidden="true" className="overflow-hidden py-2">
      <div className="flex flex-col gap-3 opacity-40">
        {[0, 1].map((row) => (
          <div key={row} className="flex">
            {/* Same `pr-3` spacing as a real row, so nothing reflows on swap. */}
            {Array.from({ length: ROW_TILES }).map((_, index) => (
              <div key={index} className="shrink-0 pr-3">
                <div className="skeleton-shimmer aspect-[2/3] w-24 rounded-lg bg-muted sm:w-32" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

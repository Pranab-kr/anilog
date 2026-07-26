import Image from "next/image";
import type { ExploreMediaItem } from "@/actions/explore";
import { cn } from "@/lib/utils";

export interface CoverTile {
  id: number;
  cover: string;
}

/**
 * Tiles per row.
 *
 * One *copy* of the track has to be at least as wide as the viewport. At full
 * -50% shift the second copy is the only thing covering the screen, so a
 * narrower copy leaves a visible gap at the right edge once per loop. 20 tiles
 * at 128px + 12px gap is ~2.8kpx, which clears any desktop display — and it's
 * exactly one AniList page, so nothing is fetched and then thrown away.
 */
const ROW_TILES = 20;

/**
 * Narrows an explore result to just what a tile paints.
 *
 * `ExploreMediaItem` carries titles, genres, airing schedules, fuzzy dates and
 * more — roughly 20 fields per entry. The wall paints an image and nothing else,
 * so shipping 40 of those through the RSC payload is pure page weight; the
 * mapping happens on the server and two fields cross.
 */
export function toCoverTiles(
  items: ExploreMediaItem[],
  limit = ROW_TILES,
): CoverTile[] {
  return items
    .flatMap((item) => {
      /*
       * `extraLarge` first, despite tiles painting at only 128px.
       *
       * AniList's field names run one step behind its paths — `large` resolves
       * to the ~230px `/cover/medium/` file, which a 2x display would have to
       * upscale to fill a 256px slot. `extraLarge` (~460px) covers it, and the
       * extra bytes are a server-side origin fetch: the optimizer hands the
       * browser a 128/256px variant either way, so the visitor pays nothing.
       */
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
    /*
     * The animation belongs to the track, not to either copy.
     *
     * `translateX(-50%)` is 50% of *this* element, so the two copies have to sit
     * inside one animated box for the shift to equal exactly one copy. Animating
     * the copies individually would slide each by half its own width and snap
     * back — a visible jolt once per cycle.
     */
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
            /*
             * Spacing is `pr-3` on a wrapper rather than `gap-3` on the flex
             * rows. A gap would also fall *between* the two copies, making the
             * track 2·copy + one gap wide — so -50% would land half a gap short
             * of the seam and the loop would stutter. Trailing padding folds the
             * spacing into each tile, leaving the track exactly 2·copy.
             *
             * The padding sits on the outer box because the inner one is the
             * containing block for `fill` — padding there would stretch the
             * image into the gutter.
             */
            <div key={`${copy}-${tile.id}`} className="shrink-0 pr-3">
              <div className="relative aspect-[2/3] w-24 overflow-hidden rounded-lg border border-border/60 bg-muted sm:w-32">
                <Image
                  src={tile.cover}
                  /*
                   * Empty alt, and the wall as a whole is `aria-hidden`. Reading
                   * out 20 titles a visitor can't click or act on is noise — the
                   * section's message ("this is the catalog") is already carried
                   * by the hero copy above it.
                   */
                  alt=""
                  fill
                  // Fixed tile widths, so the browser never needs a candidate
                  // wider than the 128px `sm:` size (2x for retina).
                  sizes="128px"
                  /*
                   * Eager, despite most tiles starting offscreen. Lazy loading
                   * keys off IntersectionObserver, which honours the marquee's
                   * transform — so tiles would begin fetching only as they slid
                   * into view and would arrive as blank rectangles mid-animation.
                   * A row is 20 covers optimized down to 128px and the duplicate
                   * copy reuses the same URLs, so the real cost is one row of
                   * thumbnails.
                   */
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

/**
 * Two drifting rows of real AniList covers behind the hero.
 *
 * The covers are live trending data rather than stock art: the first thing a
 * visitor sees is the actual catalog the app browses, and it's current every
 * time the page is served.
 *
 * Non-interactive by design — a logged-out visitor can't add anything to a
 * list, so the tiles are decoration, not targets. Hence no links, no hover
 * affordances, and `pointer-events-none` on the whole wall.
 */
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
        /*
         * Feathered on all four edges so the wall dissolves into the page
         * instead of ending on a hard rectangle. A mask beats stacking gradient
         * overlays here: overlays would have to hardcode the background color
         * and would break in every one of the ten themes.
         */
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

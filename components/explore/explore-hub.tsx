"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Star,
  TrendingUp,
  Clock,
  Radio,
  Clapperboard,
  Calendar,
  Flower2,
  Sun,
  CloudRain,
  Snowflake,
  BookOpen,
  Search,
  Tv,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { DURATION, SPRING_MARKER, SPRING_PRESS } from "@/lib/motion";
import { ExploreSearch } from "@/components/explore/explore-search";
import { SeasonBrowser } from "@/components/explore/season-browser";
import { AiringCalendar } from "@/components/explore/airing-calendar";
import { ListBrowser, type ListSort } from "@/components/explore/list-browser";
import {
  getTopMedia,
  getAiringAnime,
  getUpcomingAnime,
  getTopMovies,
  getPublishingManga,
  getUpcomingManga,
} from "@/actions/explore";

/* ================================================================
   Section definitions
   ================================================================ */

type SectionId =
  | "search"
  | "anime-top100"
  | "anime-popular"
  | "anime-upcoming"
  | "anime-airing"
  | "anime-spring"
  | "anime-summer"
  | "anime-fall"
  | "anime-winter"
  | "anime-movies"
  | "anime-calendar"
  | "manga-top100"
  | "manga-popular"
  | "manga-upcoming"
  | "manga-publishing";

interface NavSection {
  id: SectionId;
  label: string;
  icon: React.ReactNode;
  group: "search" | "anime" | "manga";
}

const NAV_SECTIONS: NavSection[] = [
  { id: "search", label: "Search", icon: <Search className="h-5 w-5" />, group: "search" },

  { id: "anime-top100", label: "Top 100", icon: <Star className="h-5 w-5" />, group: "anime" },
  { id: "anime-popular", label: "Top Popular", icon: <TrendingUp className="h-5 w-5" />, group: "anime" },
  { id: "anime-upcoming", label: "Upcoming", icon: <Clock className="h-5 w-5" />, group: "anime" },
  { id: "anime-airing", label: "Airing", icon: <Radio className="h-5 w-5" />, group: "anime" },
  { id: "anime-spring", label: "Spring", icon: <Flower2 className="h-5 w-5" />, group: "anime" },
  { id: "anime-summer", label: "Summer", icon: <Sun className="h-5 w-5" />, group: "anime" },
  { id: "anime-fall", label: "Fall", icon: <CloudRain className="h-5 w-5" />, group: "anime" },
  { id: "anime-winter", label: "Winter", icon: <Snowflake className="h-5 w-5" />, group: "anime" },
  { id: "anime-movies", label: "Top Movies", icon: <Clapperboard className="h-5 w-5" />, group: "anime" },
  { id: "anime-calendar", label: "Calendar", icon: <Calendar className="h-5 w-5" />, group: "anime" },

  { id: "manga-top100", label: "Top 100", icon: <Star className="h-5 w-5" />, group: "manga" },
  { id: "manga-popular", label: "Top Popular", icon: <TrendingUp className="h-5 w-5" />, group: "manga" },
  { id: "manga-upcoming", label: "Upcoming", icon: <Clock className="h-5 w-5" />, group: "manga" },
  { id: "manga-publishing", label: "Publishing", icon: <Radio className="h-5 w-5" />, group: "manga" },
];

// Stable function references prevent list browsers from refetching when a
// server action rerenders the Explore client tree.
const fetchTopAnime = (page: number, perPage: number, sort?: ListSort) =>
  getTopMedia("ANIME", sort ?? "SCORE_DESC", page, perPage);
const fetchPopularAnime = (page: number, perPage: number, sort?: ListSort) =>
  getTopMedia("ANIME", sort ?? "POPULARITY_DESC", page, perPage);
const fetchUpcomingAnime = (page: number, perPage: number, sort?: ListSort) =>
  getUpcomingAnime(page, perPage, sort);
const fetchAiringAnime = (page: number, perPage: number, sort?: ListSort) =>
  getAiringAnime(page, perPage, sort);
const fetchTopMovies = (page: number, perPage: number, sort?: ListSort) =>
  getTopMovies(page, perPage, sort);
const fetchTopManga = (page: number, perPage: number, sort?: ListSort) =>
  getTopMedia("MANGA", sort ?? "SCORE_DESC", page, perPage);
const fetchPopularManga = (page: number, perPage: number, sort?: ListSort) =>
  getTopMedia("MANGA", sort ?? "POPULARITY_DESC", page, perPage);
const fetchUpcomingManga = (page: number, perPage: number, sort?: ListSort) =>
  getUpcomingManga(page, perPage, sort);
const fetchPublishingManga = (page: number, perPage: number, sort?: ListSort) =>
  getPublishingManga(page, perPage, sort);

/* ================================================================
   Main hub
   ================================================================ */

export function ExploreHub() {
  const shouldReduceMotion = useReducedMotion();
  const searchParams = useSearchParams();
  const requestedSection = searchParams.get("section");
  const initialSection = NAV_SECTIONS.some((s) => s.id === requestedSection)
    ? (requestedSection as SectionId)
    : null;
  // null = mobile hub grid, anything else = content view
  const [active, setActive] = useState<SectionId | null>(initialSection);
  // Desktop always defaults to showing search if nothing is active
  const desktopActive: SectionId = active ?? "search";

  /* ── Nav button (desktop sidebar) ── */
  function renderNavButton(section: NavSection) {
    const isActive = desktopActive === section.id;

    return (
      <button
        key={section.id}
        id={`explore-nav-${section.id}`}
        onClick={() => setActive(section.id)}
        aria-pressed={isActive}
        className={cn(
          "focus-ring relative isolate flex w-full items-center gap-2.5 overflow-hidden rounded-lg px-2.5 py-2 text-left text-body font-medium",
          "transition-colors duration-150 ease-[var(--ease-out-snap)]",
          isActive
            ? "text-foreground"
            : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground",
        )}
      >
        {isActive && (
          <motion.span
            layoutId="explore-navigation-active"
            className="absolute inset-0 -z-10 rounded-lg bg-foreground/[0.06] ring-1 ring-hairline"
            transition={SPRING_MARKER}
          />
        )}
        {/*
         * A 2px bar on the leading edge, not just a tint.
         *
         * With fifteen entries in this rail the selected one has to be findable
         * from the edge of the list rather than by reading it — the tinted pill
         * alone put the only signal behind the label, where it competes with
         * fourteen others of the same shape.
         */}
        {isActive && (
          <motion.span
            layoutId="explore-navigation-bar"
            aria-hidden="true"
            className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-primary"
            transition={SPRING_MARKER}
          />
        )}
        <span
          className={cn(
            "relative shrink-0 [&_svg]:size-4",
            isActive && "text-primary",
          )}
        >
          {section.icon}
        </span>
        <span className="relative truncate">{section.label}</span>
      </button>
    );
  }

  /* ── Mobile hub grid (mirrors mobile app's explore screen) ── */
  function renderMobileGrid() {
    const animeItems = NAV_SECTIONS.filter((s) => s.group === "anime");
    const mangaItems = NAV_SECTIONS.filter((s) => s.group === "manga");

    function renderGridButton(section: NavSection) {
      return (
        <motion.button
          key={section.id}
          id={`explore-grid-${section.id}`}
          onClick={() => setActive(section.id)}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
          transition={SPRING_PRESS}
          className="focus-ring group flex items-center justify-between gap-2 rounded-xl bg-card px-3 py-3 text-left text-body font-medium shadow-rest transition-shadow duration-200 ease-[var(--ease-out-soft)] active:shadow-none"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            {/*
             * The icon gets its own tinted tile. Fifteen unadorned glyphs down
             * a two-column grid read as a settings list; giving each one a
             * surface makes the grid scannable by shape and colour first.
             */}
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15 [&_svg]:size-4">
              {section.icon}
            </span>
            <span className="truncate">{section.label}</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground/60 transition-transform duration-200 ease-[var(--ease-out-soft)] group-active:translate-x-0.5" />
        </motion.button>
      );
    }

    const groupHeading = (icon: React.ReactNode, label: string) => (
      <div className="mb-3 flex items-center gap-2">
        <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>
        <p className="eyebrow text-muted-foreground">{label}</p>
      </div>
    );

    return (
      <div className="space-y-8">
        {/* Search bar shortcut */}
        <motion.button
          id="explore-search-shortcut"
          onClick={() => setActive("search")}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
          transition={SPRING_PRESS}
          className="focus-ring flex w-full items-center gap-3 rounded-xl bg-card px-4 py-3.5 text-left text-body text-muted-foreground shadow-rest transition-shadow duration-200 ease-[var(--ease-out-soft)] active:shadow-none"
        >
          <Search className="size-4 shrink-0" />
          <span>Anime, manga, and more…</span>
        </motion.button>

        {/* Anime section */}
        <div>
          {groupHeading(<Tv />, "Anime")}
          <div className="grid grid-cols-2 gap-2.5">
            {animeItems.map(renderGridButton)}
          </div>
        </div>

        {/* Manga section */}
        <div>
          {groupHeading(<BookOpen />, "Manga")}
          <div className="grid grid-cols-2 gap-2.5">
            {mangaItems.map(renderGridButton)}
          </div>
        </div>
      </div>
    );
  }

  /* ── Content renderer ── */
  function renderContent(sectionId: SectionId) {
    switch (sectionId) {
      case "search":
        return <ExploreSearch />;
      case "anime-top100":
        return <ListBrowser title="Top 100 Anime" fetchFn={fetchTopAnime} defaultSort="SCORE_DESC" />;
      case "anime-popular":
        return <ListBrowser title="Most Popular Anime" fetchFn={fetchPopularAnime} defaultSort="POPULARITY_DESC" />;
      case "anime-upcoming":
        return <ListBrowser title="Upcoming Anime" fetchFn={fetchUpcomingAnime} defaultSort="POPULARITY_DESC" />;
      case "anime-airing":
        return <ListBrowser title="Currently Airing" fetchFn={fetchAiringAnime} defaultSort="POPULARITY_DESC" />;
      case "anime-spring":
        return <SeasonBrowser key="spring" initialSeason="SPRING" />;
      case "anime-summer":
        return <SeasonBrowser key="summer" initialSeason="SUMMER" />;
      case "anime-fall":
        return <SeasonBrowser key="fall" initialSeason="FALL" />;
      case "anime-winter":
        return <SeasonBrowser key="winter" initialSeason="WINTER" />;
      case "anime-movies":
        return <ListBrowser title="Top Movies" fetchFn={fetchTopMovies} defaultSort="POPULARITY_DESC" />;
      case "anime-calendar":
        return <AiringCalendar />;
      case "manga-top100":
        return <ListBrowser title="Top 100 Manga" mediaType="manga" fetchFn={fetchTopManga} defaultSort="SCORE_DESC" />;
      case "manga-popular":
        return <ListBrowser title="Most Popular Manga" mediaType="manga" fetchFn={fetchPopularManga} defaultSort="POPULARITY_DESC" />;
      case "manga-upcoming":
        return <ListBrowser title="Upcoming Manga" mediaType="manga" fetchFn={fetchUpcomingManga} defaultSort="POPULARITY_DESC" />;
      case "manga-publishing":
        return <ListBrowser title="Currently Publishing" mediaType="manga" fetchFn={fetchPublishingManga} defaultSort="POPULARITY_DESC" />;
      default:
        return null;
    }
  }

  const animeSections = NAV_SECTIONS.filter((s) => s.group === "anime");
  const mangaSections = NAV_SECTIONS.filter((s) => s.group === "manga");

  /*
   * One content tree, not one per breakpoint.
   *
   * The mobile and desktop branches used to each render their own
   * `renderContent(...)`, and CSS-hiding one does not stop React from mounting
   * it — so every section ran its effects and fetched its page twice on every
   * visit, doubling AniList traffic and the work the client does. Which section
   * to show still differs by breakpoint (mobile has a null "hub grid" state
   * that desktop doesn't), so that choice stays in CSS; only the mount is
   * shared.
   */
  const contentSection = active ?? desktopActive;

  return (
    <div className="flex gap-8">
      {/* ── Desktop sidebar ── */}
      <aside className="hidden w-52 shrink-0 flex-col lg:flex">
        <div className="sticky top-20 space-y-5">
          {renderNavButton(NAV_SECTIONS[0])}

          <div>
            <div className="mb-2 flex items-center gap-2 px-2.5">
              <Tv className="size-3.5 text-muted-foreground" />
              <p className="eyebrow text-muted-foreground">Anime</p>
            </div>
            <div className="space-y-0.5">{animeSections.map(renderNavButton)}</div>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-2 px-2.5">
              <BookOpen className="size-3.5 text-muted-foreground" />
              <p className="eyebrow text-muted-foreground">Manga</p>
            </div>
            <div className="space-y-0.5">{mangaSections.map(renderNavButton)}</div>
          </div>
        </div>
      </aside>

      {/* ── Main area ── */}
      <main className="flex-1 min-w-0">
        {/* Mobile-only hub grid, shown when no section is chosen. */}
        {active === null && (
          <div className="lg:hidden">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
            >
              {renderMobileGrid()}
            </motion.div>
          </div>
        )}

        {/* Content — hidden on mobile while the hub grid is showing. */}
        <div className={cn(active === null && "hidden lg:block")}>
          <AnimatePresence initial={false} mode="wait">
            <motion.div
              key={contentSection}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: shouldReduceMotion ? 0 : DURATION.fast }}
              className="space-y-4"
            >
              {active !== null && (
                <button
                  onClick={() => setActive(null)}
                  className="focus-ring group -ml-2 mb-2 flex min-h-9 items-center gap-1 rounded-md px-2 text-body text-muted-foreground transition-colors hover:text-foreground lg:hidden"
                >
                  <ChevronLeft className="size-4 transition-transform duration-200 ease-[var(--ease-out-soft)] group-active:-translate-x-0.5" />
                  Back to Explore
                </button>
              )}
              {renderContent(contentSection)}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

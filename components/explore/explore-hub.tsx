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
    return (
      <button
        key={section.id}
        id={`explore-nav-${section.id}`}
        onClick={() => setActive(section.id)}
        aria-pressed={desktopActive === section.id}
        className={cn(
          "relative isolate flex w-full items-center gap-2 overflow-hidden rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors",
          desktopActive === section.id
            ? "text-primary"
            : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
        )}
      >
        {desktopActive === section.id && (
          <motion.span
            layoutId="explore-navigation-active"
            className="absolute inset-0 -z-10 rounded-lg bg-primary/10"
            transition={{ type: "spring", stiffness: 440, damping: 34 }}
          />
        )}
        <span className={cn("relative shrink-0", desktopActive === section.id && "text-primary")}>{section.icon}</span>
        <span className="relative">{section.label}</span>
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
          whileHover={shouldReduceMotion ? undefined : { x: 2 }}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
          className="flex items-center justify-between rounded-lg border border-border/60 bg-card px-3 py-3 text-left text-sm font-medium transition-colors hover:border-primary/40 hover:bg-primary/5"
        >
          <span className="flex items-center gap-3">
            <span className="text-muted-foreground">{section.icon}</span>
            {section.label}
          </span>
          <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
        </motion.button>
      );
    }

    return (
      <div className="space-y-6">
        {/* Search bar shortcut */}
        <motion.button
          id="explore-search-shortcut"
          onClick={() => setActive("search")}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
          className="flex w-full items-center gap-3 rounded-lg border border-border/50 bg-muted/60 px-4 py-3.5 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
        >
          <Search className="h-5 w-5 shrink-0" />
          <span>Anime, Manga, and More…</span>
        </motion.button>

        {/* Anime section */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Tv className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold">Anime</h2>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {animeItems.map(renderGridButton)}
          </div>
        </div>

        {/* Manga section */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <BookOpen className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold">Manga</h2>
          </div>
          <div className="grid grid-cols-2 gap-2">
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
    <div className="flex gap-6">
      {/* ── Desktop sidebar ── */}
      <aside className="hidden lg:flex flex-col w-52 shrink-0">
        <div className="sticky top-20 space-y-4">
          {renderNavButton(NAV_SECTIONS[0])}

          <div>
            <div className="flex items-center gap-2 px-3 mb-1">
              <Tv className="h-4 w-4 text-muted-foreground" />
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Anime</p>
            </div>
            {animeSections.map(renderNavButton)}
          </div>

          <div>
            <div className="flex items-center gap-2 px-3 mb-1">
              <BookOpen className="h-4 w-4 text-muted-foreground" />
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Manga</p>
            </div>
            {mangaSections.map(renderNavButton)}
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
              transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
              className="space-y-4"
            >
              {active !== null && (
                <button
                  onClick={() => setActive(null)}
                  className="-ml-2 mb-2 flex min-h-9 items-center gap-1 px-2 text-sm text-muted-foreground transition-colors hover:text-foreground lg:hidden"
                >
                  <ChevronLeft className="size-4" />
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

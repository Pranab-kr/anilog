import "server-only";
import { anilistFetch } from "./client";

/**
 * AniList notifications.
 *
 * `Page.notifications` returns a union — each member has its own fields, so the
 * query uses inline fragments and we flatten the result into one shape.
 *
 * Marking as read is not a mutation: re-querying with
 * `resetNotificationCount: true` is how AniList clears the unread badge.
 */

export type AniListNotificationKind =
  | "AIRING"
  | "RELATED_MEDIA_ADDITION"
  | "MEDIA_DATA_CHANGE"
  | "FOLLOWING"
  | "ACTIVITY"
  | "OTHER";

export interface AniListNotification {
  id: number;
  kind: AniListNotificationKind;
  createdAt: number;
  text: string;
  coverImage: string | null;
  /** AniList media id, when the notification is about a title. */
  mediaId: number | null;
  siteUrl: string | null;
}

interface RawNotification {
  __typename: string;
  id: number;
  createdAt: number | null;
  type?: string | null;
  episode?: number | null;
  contexts?: string[] | null;
  context?: string | null;
  reason?: string | null;
  media?: {
    id: number;
    title: { romaji: string | null; english: string | null } | null;
    coverImage: { medium: string | null; large: string | null } | null;
    siteUrl: string | null;
  } | null;
  user?: {
    id: number;
    name: string;
    avatar: { medium: string | null } | null;
    siteUrl: string | null;
  } | null;
}

const NOTIFICATIONS_QUERY = `
query ($page: Int!, $perPage: Int!, $reset: Boolean!) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { hasNextPage }
    notifications(resetNotificationCount: $reset) {
      __typename
      ... on AiringNotification {
        id createdAt episode contexts
        media { id title { romaji english } coverImage { medium large } siteUrl }
      }
      ... on RelatedMediaAdditionNotification {
        id createdAt context
        media { id title { romaji english } coverImage { medium large } siteUrl }
      }
      ... on MediaDataChangeNotification {
        id createdAt context reason
        media { id title { romaji english } coverImage { medium large } siteUrl }
      }
      ... on FollowingNotification {
        id createdAt context
        user { id name avatar { medium } siteUrl }
      }
      ... on ActivityLikeNotification {
        id createdAt context
        user { id name avatar { medium } siteUrl }
      }
      ... on ActivityReplyNotification {
        id createdAt context
        user { id name avatar { medium } siteUrl }
      }
      ... on ActivityMentionNotification {
        id createdAt context
        user { id name avatar { medium } siteUrl }
      }
      ... on ActivityMessageNotification {
        id createdAt context
        user { id name avatar { medium } siteUrl }
      }
    }
  }
}`;

function mediaTitle(media: RawNotification["media"]): string {
  return media?.title?.english ?? media?.title?.romaji ?? "Unknown title";
}

function kindOf(typename: string): AniListNotificationKind {
  switch (typename) {
    case "AiringNotification":
      return "AIRING";
    case "RelatedMediaAdditionNotification":
      return "RELATED_MEDIA_ADDITION";
    case "MediaDataChangeNotification":
      return "MEDIA_DATA_CHANGE";
    case "FollowingNotification":
      return "FOLLOWING";
    case "ActivityLikeNotification":
    case "ActivityReplyNotification":
    case "ActivityMentionNotification":
    case "ActivityMessageNotification":
      return "ACTIVITY";
    default:
      return "OTHER";
  }
}

/**
 * AiringNotification carries `contexts` as sentence fragments meant to be
 * joined around the episode number and title, e.g.
 * ["Episode ", " of ", " aired."] → "Episode 5 of Frieren aired."
 */
function airingText(raw: RawNotification): string {
  const title = mediaTitle(raw.media);
  const parts = raw.contexts ?? [];
  if (parts.length >= 3) {
    return `${parts[0]}${raw.episode}${parts[1]}${title}${parts[2]}`.trim();
  }
  return `Episode ${raw.episode} of ${title} aired.`;
}

function normalize(raw: RawNotification): AniListNotification {
  const kind = kindOf(raw.__typename);
  const base = {
    id: raw.id,
    kind,
    createdAt: raw.createdAt ?? 0,
    mediaId: raw.media?.id ?? null,
  };

  if (kind === "AIRING") {
    return {
      ...base,
      text: airingText(raw),
      coverImage: raw.media?.coverImage?.large ?? raw.media?.coverImage?.medium ?? null,
      siteUrl: raw.media?.siteUrl ?? null,
    };
  }

  if (kind === "RELATED_MEDIA_ADDITION" || kind === "MEDIA_DATA_CHANGE") {
    return {
      ...base,
      text: `${mediaTitle(raw.media)}${raw.context ?? " was updated."}`,
      coverImage: raw.media?.coverImage?.large ?? raw.media?.coverImage?.medium ?? null,
      siteUrl: raw.media?.siteUrl ?? null,
    };
  }

  return {
    ...base,
    text: `${raw.user?.name ?? "Someone"}${raw.context ?? " interacted with you."}`,
    coverImage: raw.user?.avatar?.medium ?? null,
    siteUrl: raw.user?.siteUrl ?? null,
  };
}

export async function getNotifications(
  accessToken: string,
  options: { page?: number; perPage?: number; markRead?: boolean } = {},
): Promise<{ notifications: AniListNotification[]; hasNextPage: boolean }> {
  const data = await anilistFetch<{
    Page: {
      pageInfo: { hasNextPage: boolean };
      notifications: (RawNotification | null)[];
    };
  }>(
    NOTIFICATIONS_QUERY,
    {
      page: options.page ?? 1,
      perPage: options.perPage ?? 15,
      reset: options.markRead ?? false,
    },
    accessToken,
  );

  return {
    // Unrequested union members come back as bare {__typename} with no id.
    notifications: (data.Page.notifications ?? [])
      .filter((raw): raw is RawNotification => Boolean(raw?.id))
      .map(normalize),
    hasNextPage: data.Page.pageInfo.hasNextPage,
  };
}

export async function getUnreadCount(accessToken: string): Promise<number> {
  const data = await anilistFetch<{
    Viewer: { unreadNotificationCount: number | null } | null;
  }>(`query { Viewer { unreadNotificationCount } }`, {}, accessToken);
  return data.Viewer?.unreadNotificationCount ?? 0;
}

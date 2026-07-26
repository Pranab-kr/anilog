"use client";

import Image from "next/image";
import { Bell, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { buttonVariants } from "@/components/ui/button";
import { useAniListNotifications } from "@/hooks/use-anilist-notifications";
import { cn } from "@/lib/utils";

export function NotificationBell() {
  const { connected, unreadCount, notifications, loading, markRead } =
    useAniListNotifications();

  // Nothing to show for users who haven't linked AniList.
  if (!connected) return null;

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open) void markRead();
      }}
    >
      <DropdownMenuTrigger>
        <button
          type="button"
          aria-label={
            unreadCount > 0
              ? `Notifications (${unreadCount} unread)`
              : "Notifications"
          }
          title="AniList notifications"
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "relative size-8 text-muted-foreground hover:text-foreground min-[360px]:size-9 sm:size-8",
          )}
        >
          <Bell className="size-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground tabular-nums">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="border-b px-3 py-2 text-sm font-semibold">
          Notifications
        </div>

        {loading && notifications.length === 0 ? (
          <div className="flex justify-center py-8">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : notifications.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">
            No notifications yet
          </p>
        ) : (
          <ul data-lenis-prevent className="max-h-96 overflow-y-auto py-1">
            {notifications.map((item) => (
              <li key={item.id}>
                <a
                  href={item.siteUrl ?? "https://anilist.co/notifications"}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex gap-2.5 px-3 py-2 transition-colors hover:bg-muted/60"
                >
                  <div className="relative size-10 shrink-0 overflow-hidden rounded bg-muted">
                    {item.coverImage && (
                      <Image
                        src={item.coverImage}
                        alt=""
                        fill
                        sizes="40px"
                        className="object-cover"
                        unoptimized
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-xs leading-snug [overflow-wrap:anywhere]">
                      {item.text}
                    </p>
                    {item.createdAt > 0 && (
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {formatDistanceToNow(new Date(item.createdAt * 1000), {
                          addSuffix: true,
                        })}
                      </p>
                    )}
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

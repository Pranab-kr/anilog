"use client";

import { Keyboard } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";

interface KeyboardShortcutsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const shortcutGroups = [
  {
    label: "Actions",
    shortcuts: [
      { description: "Search and add media", keys: ["Ctrl/⌘", "K"] },
      { description: "Focus page search", keys: ["/"] },
      { description: "Show keyboard shortcuts", keys: ["?"] },
    ],
  },
  {
    label: "Go to",
    shortcuts: [
      { description: "Home", keys: ["G", "H"] },
      { description: "Anime list", keys: ["G", "A"] },
      { description: "Manga list", keys: ["G", "M"] },
      { description: "Explore", keys: ["G", "E"] },
      { description: "Settings", keys: ["G", "S"] },
    ],
  },
];

export function KeyboardShortcutsDialog({
  open,
  onOpenChange,
}: KeyboardShortcutsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-x-hidden p-0 sm:max-w-[420px]">
        <DialogHeader className="border-b px-5 py-4 pr-12">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Keyboard className="size-4 text-primary" />
            Keyboard shortcuts
          </DialogTitle>
          <DialogDescription>
            Navigate AniLog without leaving the keyboard.
          </DialogDescription>
        </DialogHeader>

        <div className="divide-y">
          {shortcutGroups.map((group) => (
            <section key={group.label} className="px-5 py-4">
              <h3 className="mb-2 text-[0.6875rem] font-semibold uppercase text-muted-foreground">
                {group.label}
              </h3>
              <div className="space-y-1">
                {group.shortcuts.map((shortcut) => (
                  <div
                    key={shortcut.description}
                    className="flex min-h-8 items-center justify-between gap-4"
                  >
                    <span className="text-sm">{shortcut.description}</span>
                    <KbdGroup className="shrink-0">
                      {shortcut.keys.map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </KbdGroup>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

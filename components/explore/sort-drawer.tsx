"use client";

import { Check, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

export interface SortOptionItem<T extends string> {
  label: string;
  value: T;
}

interface SortDrawerProps<T extends string> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: SortOptionItem<T>[];
  value: T;
  onChange: (value: T) => void;
}

export function SortDrawer<T extends string>({
  open,
  onOpenChange,
  options,
  value,
  onChange,
}: SortDrawerProps<T>) {
  const isMobile = useIsMobile();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? "bottom" : "right"}
        className={cn(
          "gap-0 overflow-y-auto overscroll-contain p-6",
          isMobile
            ? "h-auto max-h-[70dvh] rounded-t-2xl"
            : "w-full sm:max-w-xs",
        )}
      >
        <SheetHeader className="p-0">
          <SheetTitle>Sort by</SheetTitle>
        </SheetHeader>
        <div className="mt-5 space-y-1.5">
          {options.map((opt) => {
            const isActive = value === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  onChange(opt.value);
                  onOpenChange(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary/50 hover:bg-secondary",
                )}
              >
                {opt.label}
                {isActive && <Check className="size-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function SortTriggerButton({
  onClick,
  label,
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <Button variant="outline" size="sm" onClick={onClick} className="gap-2">
      <SlidersHorizontal className="size-4" />
      {label ?? "Sort"}
    </Button>
  );
}

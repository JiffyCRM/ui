"use client";

import { Info } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface InfoHintProps {
  /** What the control does, shown in a tooltip on hover, focus, or click. */
  label: string;
}

/**
 * A small "i" icon to place next to a field label. Hovering it (or focusing
 * or clicking it) shows `label` in a tooltip explaining the control, so
 * destructive or non-obvious toggles can be understood in place.
 */
export function InfoHint({ label }: InfoHintProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        aria-label={label}
        className="inline-flex items-center justify-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Info className="size-3" aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
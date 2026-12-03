"use client";

import * as React from "react";
import { Switch } from "@ui-sdk/react/switch";
import { useTheme } from "@/components/theme-provider";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <Switch
      aria-label="Toggle color theme"
      checked={resolvedTheme === "dark"}
      onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
      className="shrink-0 size-9 rounded-lg border border-transparent bg-clip-padding transition-all focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-[checked=true]:bg-primary data-[checked=true]:text-primary-foreground data-[checked=true]:shadow-sm"
      render={({ checked }) => (
        <span className="pointer-events-none flex size-4 items-center justify-center">
          {checked ? (
            <Sun className="size-2.5" />
          ) : (
            <Moon className="size-2.5 text-muted-foreground" />
          )}
        </span>
      )}
    />
  );
}

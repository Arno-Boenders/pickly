"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { setTheme, useTheme, type ThemeChoice } from "@/lib/theme";
import { useDict } from "@/lib/i18n/client";

/** Header button: flips between light and dark from whatever is showing now. */
export function ThemeToggle() {
  const { resolved } = useTheme();
  const next = resolved === "dark" ? "light" : "dark";
  const d = useDict().theme;
  const label = next === "dark" ? d.switchToDark : d.switchToLight;
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={() => setTheme(next)}
      aria-label={label}
      title={label}
    >
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
    </Button>
  );
}

const CHOICES: { value: ThemeChoice; icon: typeof Sun }[] = [
  { value: "system", icon: Monitor },
  { value: "light", icon: Sun },
  { value: "dark", icon: Moon },
];

/** Footer control, so there is always a way back to following the system. */
export function ThemeSwitcher() {
  const { choice } = useTheme();
  const d = useDict().theme;
  return (
    <div role="radiogroup" aria-label={d.group} className="inline-flex rounded-md bg-muted p-0.5">
      {CHOICES.map(({ value, icon: Icon }) => {
        const label = d[value];
        return (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={choice === value}
          aria-label={label}
          title={label}
          onClick={() => setTheme(value)}
          className={cn(
            "flex size-7 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-foreground",
            choice === value && "bg-surface text-foreground shadow-[var(--shadow-raised)]",
          )}
        >
          <Icon className="size-3.5" aria-hidden />
        </button>
        );
      })}
    </div>
  );
}

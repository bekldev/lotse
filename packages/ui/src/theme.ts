import { useState } from "react";

/**
 * Light or dark mode. "system" follows the operating system; the choice is kept
 * in this browser only. public/theme.js applies the stored choice before the first
 * paint, so a dark page does not flash white while the app loads.
 */
export type Appearance = "light" | "dark" | "system";
export const APPEARANCES: Appearance[] = ["light", "dark", "system"];
const KEY = "lotse.appearance";

export function storedAppearance(): Appearance {
  try {
    const stored = localStorage.getItem(KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

/** Sets `data-theme` on the root element; styles.css picks the colour scheme from it. */
export function applyAppearance(appearance: Appearance): void {
  if (appearance === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = appearance;
}

export function useAppearance(): [Appearance, (next: Appearance) => void] {
  const [appearance, setState] = useState<Appearance>(storedAppearance);
  const set = (next: Appearance) => {
    try {
      if (next === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
    } catch {
      // Storage may be unavailable (private mode); the choice then lasts until reload.
    }
    applyAppearance(next);
    setState(next);
  };
  return [appearance, set];
}

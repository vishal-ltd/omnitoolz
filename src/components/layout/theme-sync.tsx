"use client";

import { useEffect } from "react";
import { applyTheme, readStoredTheme } from "@/lib/theme";

/**
 * Always-mounted theme listener. The OS light/dark preference must be followed
 * live while the stored choice is "system", no matter whether the appearance
 * popover is open (ThemeToggle only exists inside it). applyTheme also keeps
 * the theme-color meta tag in sync.
 */
export function ThemeSync() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (readStoredTheme() === "system") applyTheme("system");
    };
    media.addEventListener("change", onChange);
    // The pre-paint script resolved the class; sync the chrome color to it.
    applyTheme(readStoredTheme());
    return () => media.removeEventListener("change", onChange);
  }, []);
  return null;
}

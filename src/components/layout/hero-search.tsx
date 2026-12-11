"use client";

import { IconBox } from "@/components/ui/icon-box";
import { ChromeIcon } from "@/components/icons";
import { liveTools } from "@/lib/tools/registry";
import { openSearch } from "./search-dialog";

/** Homepage hero search trigger — opens the global search dialog. */
export function HeroSearch() {
  return (
    <button
      type="button"
      onClick={() => openSearch()}
      className="group flex h-16 w-full items-center gap-3 border-[3px] border-edge bg-card px-5 text-left shadow-[5px_5px_0_0_var(--color-shadow)] transition-[transform,box-shadow,background-color,border-color,color] hover:-translate-y-0.5 hover:shadow-[7px_7px_0_0_var(--color-shadow)] active:translate-y-1 active:shadow-none"
      aria-label="Search tools"
    >
      <IconBox tone="brand" className="size-10 shrink-0">
        <ChromeIcon name="search" className="size-5" />
      </IconBox>
      <span className="flex-1 truncate font-body text-xl text-ink-soft">
        Search {liveTools().length} tools
        <span className="hidden sm:inline"> — “merge pdf”, “resize photo”…</span>
      </span>
      <kbd className="hidden shrink-0 border-[3px] border-edge bg-canvas px-2 py-1 font-display text-display-xs text-ink-soft uppercase shadow-[2px_2px_0_0_var(--color-shadow)] sm:block">
        Ctrl K
      </kbd>
    </button>
  );
}

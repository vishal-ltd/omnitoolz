"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChromeIcon } from "@/components/icons";
import { liveTools } from "@/lib/tools/registry";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "omnitoolz:favorite-tools";
const MAX_FAVORITES = 12;
const CHANGE_EVENT = "omnitoolz:favorites-changed";

/** Anonymous, local-only pinned tools. No file contents are ever stored. */
export function readFavorites(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const ids = JSON.parse(raw);
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string").slice(0, MAX_FAVORITES) : [];
  } catch {
    return [];
  }
}

function writeFavorites(ids: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  } catch {
    // Private-browsing modes may block storage; favorites are best-effort.
  }
}

export function isFavorite(toolId: string): boolean {
  return readFavorites().includes(toolId);
}

/** Pins/unpins a tool; returns the new state. */
export function toggleFavorite(toolId: string): boolean {
  const current = readFavorites();
  const exists = current.includes(toolId);
  const next = exists ? current.filter((id) => id !== toolId) : [toolId, ...current].slice(0, MAX_FAVORITES);
  writeFavorites(next);
  return !exists;
}

/** Tool-page chip that pins the current tool to the homepage. */
export function FavoriteButton({ toolId }: { toolId: string }) {
  const [favorite, setFavorite] = useState(false);

  useEffect(() => {
    setFavorite(isFavorite(toolId));
  }, [toolId]);

  return (
    <button
      type="button"
      aria-pressed={favorite}
      onClick={() => setFavorite(toggleFavorite(toolId))}
      className={cn(
        "flex items-center gap-1.5 border-[3px] border-edge px-2.5 py-1 font-display text-display-xs uppercase shadow-[2px_2px_0_0_var(--color-shadow)] transition-colors",
        favorite ? "bg-gold text-on-gold" : "bg-canvas text-ink hover:bg-gold hover:text-on-gold",
      )}
    >
      <ChromeIcon name="star" className="size-4" />
      {favorite ? "Saved" : "Save tool"}
    </button>
  );
}

/** Homepage section listing pinned tools, kept in sync with the button. */
export function FavoriteTools() {
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    const update = () => setIds(readFavorites());
    update();
    window.addEventListener(CHANGE_EVENT, update);
    return () => window.removeEventListener(CHANGE_EVENT, update);
  }, []);

  const clear = useCallback(() => writeFavorites([]), []);

  const tools = ids
    .map((id) => liveTools().find((tool) => tool.id === id))
    .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool));

  if (tools.length === 0) return null;

  return (
    <section className="mt-12" aria-label="Saved tools">
      <div className="flex items-center justify-between">
        <h2 className="text-display-sm text-ink sm:text-display-md">Saved tools</h2>
        <button
          type="button"
          onClick={clear}
          className="inline-flex items-center gap-1 border-2 border-edge bg-card px-2 py-1 font-display text-display-xs text-ink-soft uppercase transition-colors hover:border-err hover:bg-err hover:text-canvas"
        >
          <ChromeIcon name="close" className="size-4" />
          Clear
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {tools.map((tool) => (
          <Link
            key={tool.id}
            href={tool.route}
            className="flex items-center gap-2 border-[3px] border-edge bg-card px-4 py-2 font-body text-lg text-ink shadow-pixel-sm transition-[transform,box-shadow,background-color,border-color,color] hover:-translate-y-0.5 hover:text-brand hover:shadow-pixel"
          >
            <ChromeIcon name="star" className="size-4 text-gold" />
            {tool.name}
          </Link>
        ))}
      </div>
    </section>
  );
}

"use client";

/**
 * Article, archive and video links, fetched one sheet at a time (see lib/sheet.ts). A table asks for
 * the sheets it shows; until a sheet's file arrives its rows show only the practice link, and the
 * rest fill in when it lands. Each sheet is fetched once per page load.
 */
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { getSheet, NO_LINKS, type Links, type Problem, type RawLinks } from "./sheet";

const loaded = new Map<string, Map<number, Links>>();
const loading = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

/** Start fetching a sheet's links (no-op once fetched or on the way). */
export function loadLinks(sheetId: string) {
  if (loaded.has(sheetId) || loading.has(sheetId) || typeof window === "undefined") return;
  loading.add(sheetId);
  getSheet(sheetId)
    .loadLinks()
    .then(({ default: raw }) => {
      const byN = new Map<number, Links>();
      for (const [n, l] of Object.entries(raw as RawLinks)) {
        byN.set(Number(n), {
          ...NO_LINKS,
          ...l,
          articleKind: l.articleKind ?? (l.article ? "article" : null),
        });
      }
      loaded.set(sheetId, byN);
      version++;
      listeners.forEach((cb) => cb());
    })
    .catch(() => {
      // Offline or a stale deploy: leave the slots empty; the next table to mount tries again.
    })
    .finally(() => loading.delete(sheetId));
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Which links, besides the practice one, the given sheets have on at least one problem. */
export interface LinkKinds {
  article: boolean;
  archive: boolean;
  video: boolean;
  /** Every sheet has arrived and none has any: there is only the practice link to show. */
  none: boolean;
}

function kindsIn(sheetIds: string[]): LinkKinds {
  const all = sheetIds.flatMap((id) => [...(loaded.get(id)?.values() ?? [])]);
  const article = all.some((l) => l.article);
  const archive = all.some((l) => l.articleArchive);
  const video = all.some((l) => l.video);
  const here = sheetIds.every((id) => !id || loaded.has(id));
  return { article, archive, video, none: here && !article && !archive && !video };
}

/**
 * Links for problems from the given sheets, loading any not yet here. `of` gives NO_LINKS (all empty)
 * for a problem whose sheet hasn't arrived; `kinds` says which of them are worth a place in the table.
 */
export function useLinks(sheetIds: string[]): { of: (p: Problem) => Links; kinds: LinkKinds } {
  const v = useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
  const ids = sheetIds.join(",");
  useEffect(() => {
    for (const id of ids.split(",")) if (id) loadLinks(id);
  }, [ids]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `v` changes when a sheet's links arrive
  const kinds = useMemo(() => kindsIn(ids.split(",")), [ids, v]);
  return { of: (p) => loaded.get(p.sheetId)?.get(p.n) ?? NO_LINKS, kinds };
}

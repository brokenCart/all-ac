"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { SHEETS } from "@/lib/sheet";
import { needsFirstSheet, setActiveSheet, useHydrated, useStore } from "@/lib/store";
import { Welcome } from "./Welcome";

/**
 * First visit: before any view, run the tutorial (components/Welcome), which ends by asking which
 * sheet to open. Afterwards the picked sheet is remembered (State.activeSheet) and this never shows
 * again; /welcome replays it. A shared ?sheet= link counts as the pick.
 */
/**
 * Pages that work without a sheet. The log page holds import (restore a backup) and has no sheet of
 * its own, so a newcomer can reach it before picking; /welcome is the tutorial itself.
 */
export const SHEETLESS_PATHS = ["/log", "/welcome", "/privacy", "/terms"];

/**
 * Pages that don't read progress at all, so they are rendered into the static HTML instead of waiting
 * for the browser: the privacy policy and terms must be readable by anyone, crawlers included.
 */
const STATIC_PATHS = ["/privacy", "/terms"];

function validUrlSheet(): string | null {
  if (typeof window === "undefined") return null;
  const id = new URLSearchParams(window.location.search).get("sheet");
  return id && SHEETS.some((sh) => sh.id === id) ? id : null;
}

/** True while no sheet has been picked; the top bar disables sheet views until it's answered. */
export function useFirstRun(): boolean {
  const s = useStore();
  const hydrated = useHydrated();
  return hydrated && needsFirstSheet(s) && !validUrlSheet();
}

export function FirstRunGate({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const path = usePathname();
  const ask = useFirstRun() && !SHEETLESS_PATHS.some((p) => path.startsWith(p));

  // The inline script in layout hides the content until this has read progress and decided what to show.
  // A shared ?sheet=<id> link counts as a pick on any route.
  useEffect(() => {
    if (!hydrated) return;
    const urlSheet = validUrlSheet();
    if (urlSheet) setActiveSheet(urlSheet);
    document.documentElement.removeAttribute("data-booting");
  }, [hydrated, path]);

  // The page itself depends on saved progress (the sheet, what's ticked), so it is built once, here on
  // the client, after progress is read. The static HTML is just the frame and the loader, which keeps
  // React from building a page and then throwing it away (a newcomer gets the tutorial instead).
  if (STATIC_PATHS.includes(path)) return children;
  if (!hydrated) return null;
  return ask ? (
    <Welcome
      onPick={(id) => {
        setActiveSheet(id);
        window.scrollTo({ top: 0 });
      }}
    />
  ) : (
    children
  );
}

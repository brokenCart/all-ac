"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { SHEETS } from "@/lib/sheet";
import { needsFirstSheet, setActiveSheet, useHydrated, useStore } from "@/lib/store";
import { SheetShape } from "./SheetShape";

/**
 * First visit: before any view, ask which sheet to open. Afterwards the picked sheet is remembered
 * (State.activeSheet) and this never shows again. A shared ?sheet= link counts as the pick.
 */
/**
 * Pages that work without a sheet. The log page holds import (restore a backup) and has no sheet of
 * its own, so a newcomer can reach it before picking.
 */
export const SHEETLESS_PATHS = ["/log"];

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

  // The inline script in layout hides <main> for a brand-new visitor until this has decided what to show.
  // A shared ?sheet=<id> link counts as a pick on any route.
  useEffect(() => {
    if (!hydrated) return;
    const urlSheet = validUrlSheet();
    if (urlSheet) setActiveSheet(urlSheet);
    document.documentElement.removeAttribute("data-first-run");
  }, [hydrated, path]);

  return ask ? <FirstSheet /> : children;
}

function FirstSheet() {
  return (
    <section className="page first" aria-labelledby="first-title">
      <header className="first-head">
        <h1 id="first-title" className="page-title">
          which sheet are you working through?
        </h1>
        <p className="detail-meta">
          It opens every time you come back. Switch from the sheet menu at the top whenever you like; a problem that
          appears in two sheets is ticked once and counts in both.
        </p>
      </header>
      <ul className="first-list">
        {SHEETS.map((sh) => (
          <li key={sh.id}>
            <button
              type="button"
              className="first-row"
              onClick={() => {
                setActiveSheet(sh.id);
                window.scrollTo({ top: 0 });
              }}
            >
              <SheetShape sheet={sh} />
              <span className="first-text">
                <span className="first-name">{sh.short}</span>
                <span className="first-about">{sh.about}</span>
                <span className="first-meta tnum">
                  {sh.total} problems · {sh.steps.length} {sh.steps.length === 1 ? "step" : "steps"}
                  {sh.platforms.length > 0 && <> · {sh.platforms.slice(0, 3).join(", ")}</>}
                </span>
              </span>
              <span className="first-go">
                open
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

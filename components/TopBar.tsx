"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment } from "react";
import { UNIQUE_PROBLEMS } from "@/lib/sheet";
import { isDue, useStore } from "@/lib/store";
import { Account } from "./Account";
import { Finder } from "./Finder";
import { SHEETLESS_PATHS, useFirstRun } from "./FirstSheet";
import { Shortcuts } from "./Shortcuts";
import { LogoMark } from "./Logo";
import { askForSheetList } from "./Welcome";

/**
 * First the two places problems come from, then, past a rule, the views over everything you've solved.
 * A sheet's own views (map, problems) are in the row below, with the sheet picker (SheetBar).
 */
const NAV = [
  { href: "/", label: "sheets", paths: ["/", "/problems"] },
  { href: "/companies", label: "companies", paths: ["/companies"] },
  { href: "/revise", label: "revise", paths: ["/revise"], split: true },
  { href: "/log", label: "log", paths: ["/log"] },
];

export function TopBar() {
  const path = usePathname();
  const s = useStore();
  const now = Date.now();
  const due = UNIQUE_PROBLEMS.filter((p) => isDue(s.solved[p.key], now)).length;
  const firstRun = useFirstRun();
  const router = useRouter();

  /** Before a sheet is picked, a sheet view answers by opening the tutorial at its sheet list. */
  function askForSheet() {
    askForSheetList();
    if (SHEETLESS_PATHS.includes(path) && path !== "/welcome") router.push("/");
  }

  return (
    <header className="topbar">
      <Link href="/" className="brand" aria-label="all-AC, home">
        <LogoMark className="brand-mark" />
        all-AC
      </Link>
      <nav className="topnav" aria-label="Views">
        {NAV.map((n) => {
          const active = n.paths.includes(path);
          const rule = n.split && <span className="topnav-rule" aria-hidden />;
          if (firstRun && !SHEETLESS_PATHS.includes(n.href))
            return (
              <Fragment key={n.href}>
                {rule}
                <button
                  type="button"
                  className="topnav-link"
                  aria-disabled="true"
                  aria-label={`${n.label}: pick a sheet first`}
                  title="Pick a sheet first"
                  onClick={askForSheet}
                >
                  {n.label}
                </button>
              </Fragment>
            );
          return (
            <Fragment key={n.href}>
              {rule}
              <Link href={n.href} aria-current={active ? "page" : undefined} className="topnav-link">
                {n.label}
                {n.href === "/revise" && due > 0 && (
                  <span
                    className="topnav-count"
                    aria-label={`${due} due across all sheets`}
                    title={`${due} revisits due across all your sheets`}
                  >
                    {String(due).padStart(2, "0")}
                  </span>
                )}
              </Link>
            </Fragment>
          );
        })}
      </nav>
      <Finder disabled={firstRun} />
      <Shortcuts />
      <Account />
    </header>
  );
}

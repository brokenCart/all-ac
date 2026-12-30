"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { UNIQUE_PROBLEMS } from "@/lib/sheet";
import { isDue, useStore } from "@/lib/store";
import { Account } from "./Account";
import { Finder } from "./Finder";
import { SHEETLESS_PATHS, useFirstRun } from "./FirstSheet";
import { SheetPicker } from "./SheetPicker";
import { Shortcuts } from "./Shortcuts";
import { LogoMark } from "./Logo";
import { askForSheetList } from "./Welcome";

const NAV = [
  { href: "/", label: "map" },
  { href: "/problems", label: "problems" },
  { href: "/companies", label: "companies" },
  { href: "/revise", label: "revise" },
  { href: "/log", label: "log" },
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
          const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
          if (firstRun && !SHEETLESS_PATHS.includes(n.href))
            return (
              <button
                key={n.href}
                type="button"
                className="topnav-link"
                aria-disabled="true"
                aria-label={`${n.label}: pick a sheet first`}
                title="Pick a sheet first"
                onClick={askForSheet}
              >
                {n.label}
              </button>
            );
          return (
            <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} className="topnav-link">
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
          );
        })}
      </nav>
      <SheetPicker />
      <Finder disabled={firstRun} />
      <Shortcuts />
      <Account />
    </header>
  );
}

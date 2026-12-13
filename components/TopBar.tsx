"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UNIQUE_PROBLEMS } from "@/lib/sheet";
import { isDue, useStore } from "@/lib/store";
import { Account } from "./Account";
import { Finder } from "./Finder";
import { SHEETLESS_PATHS, useFirstRun } from "./FirstSheet";
import { SheetPicker } from "./SheetPicker";
import { LogoMark } from "./Logo";

const NAV = [
  { href: "/", label: "map" },
  { href: "/problems", label: "problems" },
  { href: "/revise", label: "revise" },
  { href: "/log", label: "log" },
];

export function TopBar() {
  const path = usePathname();
  const s = useStore();
  const now = Date.now();
  const due = UNIQUE_PROBLEMS.filter((p) => isDue(s.solved[p.key], now)).length;
  const firstRun = useFirstRun();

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
              <span
                key={n.href}
                className="topnav-link"
                role="link"
                aria-disabled="true"
                title="Pick a sheet first"
              >
                {n.label}
              </span>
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
      <Account />
    </header>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SheetPicker } from "./SheetPicker";

const VIEWS = [
  { href: "/", label: "map" },
  { href: "/problems", label: "problems" },
];

/** The row under the top bar on the sheet pages: which sheet is open, and the two ways to look at it. */
export function SheetBar() {
  const path = usePathname();
  return (
    <div className="subbar">
      <SheetPicker />
      <nav className="subnav" aria-label="Sheet views">
        {VIEWS.map((v) => (
          <Link key={v.href} href={v.href} aria-current={path === v.href ? "page" : undefined} className="subnav-link">
            {v.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

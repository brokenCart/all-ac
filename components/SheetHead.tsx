"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SheetPicker } from "./SheetPicker";

const VIEWS = [
  { href: "/", label: "map" },
  { href: "/problems", label: "problems" },
];

/** The sheet pages' heading: the open sheet's name, which switches sheets, then its two views. */
export function SheetHead({ children }: { children?: React.ReactNode }) {
  const path = usePathname();
  return (
    <header className="page-head sheet-head">
      <h1>
        <SheetPicker />
      </h1>
      <nav className="seg" aria-label="Sheet views">
        {VIEWS.map((v) => (
          <Link key={v.href} href={v.href} aria-current={path === v.href ? "page" : undefined}>
            {v.label}
          </Link>
        ))}
      </nav>
      {children}
    </header>
  );
}

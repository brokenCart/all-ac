import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "page not found" };

export default function NotFound() {
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">page not found</h1>
        <p className="detail-meta">Nothing is at this address. The link may be old or mistyped.</p>
      </header>
      <Link href="/" className="btn">
        open the map
      </Link>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect } from "react";
import { RotateCcw } from "lucide-react";

/** A view that failed to draw. Progress lives in storage, not in the view, so trying again is safe. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="page" role="alert">
      <header className="page-head">
        <h1 className="page-title">this page broke</h1>
        <p className="detail-meta">Your saved progress isn&apos;t affected. Try again, or go to another view.</p>
      </header>
      <div className="page-actions">
        <button type="button" className="btn" onClick={() => retry()}>
          <RotateCcw size={13} strokeWidth={1.75} aria-hidden /> try again
        </button>
        <Link href="/" className="btn">
          open the map
        </Link>
      </div>
    </div>
  );
}

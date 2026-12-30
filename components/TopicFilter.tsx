"use client";

import { useState } from "react";
import type { Problem } from "@/lib/sheet";

export interface Topic {
  /** For the address: "dynamic-programming". */
  id: string;
  /** As the problems' tags spell it. */
  name: string;
}

/** Topics shown before "all" is pressed; on phones the stylesheet shows half of them. */
const SHOWN = 12;

/** Every topic in a list of problems, the ones with most problems first. */
export function topicsOf(problems: Problem[]): Topic[] {
  const counts = new Map<string, number>();
  for (const p of problems) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name]) => ({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), name }));
}

/**
 * A list's topics as tags, one open at a time. Their order is fixed; their counts follow the other
 * filters (`problems` is what those leave), so "solved" shows how many of each topic are solved.
 */
export function TopicFilter({
  topics,
  problems,
  open,
  onOpen,
}: {
  topics: Topic[];
  problems: Problem[];
  open: Topic | undefined;
  onOpen: (id: string | null) => void;
}) {
  const [all, setAll] = useState(false);
  if (!topics.length) return null;
  const counts = new Map<string, number>();
  for (const p of problems) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  // An open topic from further down the list still shows when the list is folded.
  const shown = all ? topics : topics.filter((t, i) => i < SHOWN || t === open);
  return (
    <div className="topics" role="group" aria-label="Topic" data-all={all || undefined}>
      {shown.map((t) => (
        <button
          key={t.id}
          type="button"
          className="chip topic"
          aria-pressed={t === open}
          data-none={!counts.get(t.name) || undefined}
          onClick={() => onOpen(t === open ? null : t.id)}
        >
          {t.name.toLowerCase()} <span className="chip-meta tnum">{counts.get(t.name) ?? 0}</span>
        </button>
      ))}
      {topics.length > SHOWN / 2 && (
        <button
          type="button"
          className="btn btn-quiet topics-all"
          data-few={topics.length <= SHOWN || undefined}
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? "fewer topics" : `all ${topics.length} topics`}
        </button>
      )}
    </div>
  );
}

"use client";

import { usePathname, useRouter, type useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { X } from "lucide-react";
import type { Band, Problem } from "@/lib/sheet";
import { isDue, noteOf, type State } from "@/lib/store";

type Status = "all" | "todo" | "solved" | "due" | "noted";
const STATUSES: [Status, string][] = [
  ["all", "any status"],
  ["todo", "to do"],
  ["solved", "solved"],
  ["due", "revise due"],
  ["noted", "noted"],
];

export type Params = Pick<ReturnType<typeof useSearchParams>, "get" | "toString">;

/** Text that updates on every keystroke, so it is held here and mirrored to the URL. */
export function useUrlText(urlQ: string) {
  const [q, setQ] = useState(urlQ);
  const [prevUrlQ, setPrevUrlQ] = useState(urlQ);
  if (urlQ !== prevUrlQ) {
    setPrevUrlQ(urlQ);
    if (urlQ !== q && urlQ !== q.trim()) setQ(urlQ);
  }
  return [q, setQ] as const;
}

/**
 * A problem table's filters: text, level and status. They live in the address (?q=&level=&status=),
 * so leaving the page and coming back, reloading or sharing the link keeps them. So does the page of the
 * list (?page=), which goes back to the first when a filter changes. `pinned` params are written
 * along with every change and survive clearing (the companies page's company).
 */
export function useProblemFilters(params: Params, bands: Pick<Band, "id" | "label">[], pinned: Record<string, string | null> = {}) {
  const router = useRouter();
  const path = usePathname();
  const [q, setQState] = useUrlText(params.get("q") ?? "");

  const bandParam = params.get("level") ?? "all";
  const band = bands.some((b) => b.id === bandParam) ? bandParam : "all";
  const statusParam = params.get("status");
  const status: Status = STATUSES.some(([id]) => id === statusParam) ? (statusParam as Status) : "all";

  function hrefOf(next: URLSearchParams, patch: Record<string, string | null>): string {
    for (const [k, v] of Object.entries({ page: null, ...pinned, ...patch })) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    const qs = next.toString();
    return qs ? `${path}?${qs}` : path;
  }
  const go = (next: URLSearchParams, patch: Record<string, string | null>) =>
    router.replace(hrefOf(next, patch), { scroll: false });
  const setParam = (patch: Record<string, string | null>) => go(new URLSearchParams(params.toString()), patch);

  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  return {
    q,
    band,
    status,
    bands,
    page: Math.max(1, Math.floor(Number(params.get("page"))) || 1),
    pageHref: (n: number) => hrefOf(new URLSearchParams(params.toString()), { page: n > 1 ? String(n) : null }),
    filtered: terms.length > 0 || band !== "all" || status !== "all",
    setParam,
    setQ(v: string) {
      setQState(v);
      setParam({ q: v.trim() ? v : null });
    },
    clear() {
      setQState("");
      go(new URLSearchParams(), {});
    },
    matches(p: Problem, s: State, now: number): boolean {
      const e = s.solved[p.key];
      if (band !== "all" && p.band !== band) return false;
      if (status === "todo" && e) return false;
      if (status === "solved" && !e) return false;
      if (status === "due" && !isDue(e, now)) return false;
      if (status === "noted" && !noteOf(s, p.key)) return false;
      if (!terms.length) return true;
      const hay = `#${p.n} ${p.name} ${p.section} ${p.tags.join(" ")} ${noteOf(s, p.key)}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    },
  };
}

/** A text filter with a clear button; Escape clears it, then leaves it. */
export function FilterField({
  label,
  placeholder,
  value,
  onChange,
  onEnter,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  onEnter?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <label className="field">
      <span className="sr-only">{label}</span>
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onEnter?.();
          else if (e.key === "Escape") {
            if (value) onChange("");
            else inputRef.current?.blur();
          }
        }}
        placeholder={placeholder}
      />
      {value && (
        <button
          type="button"
          className="input-clear"
          aria-label={`Clear: ${label.toLowerCase()}`}
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
        >
          <X size={13} strokeWidth={1.75} aria-hidden />
        </button>
      )}
    </label>
  );
}

export function ProblemFilters({
  f,
  filtered = f.filtered,
  children,
}: {
  f: ReturnType<typeof useProblemFilters>;
  /** Whether anything is filtered, when the page adds filters of its own (as `children`). */
  filtered?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="filters" role="search">
      <FilterField
        label="Filter by name or number"
        placeholder="filter by name, topic, note or #number"
        value={f.q}
        onChange={f.setQ}
      />
      {f.bands.length > 0 && (
        <div className="seg" role="group" aria-label="Level">
          {[{ id: "all", label: "all" }, ...f.bands].map((b) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={f.band === b.id}
              onClick={() => f.setParam({ level: b.id === "all" ? null : b.id })}
            >
              {b.label}
            </button>
          ))}
        </div>
      )}
      <div className="seg" role="group" aria-label="Status">
        {STATUSES.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={f.status === id}
            onClick={() => f.setParam({ status: id === "all" ? null : id })}
          >
            {label}
          </button>
        ))}
      </div>
      {children}
      {filtered && (
        <button type="button" className="btn btn-quiet" onClick={f.clear}>
          <X size={13} strokeWidth={1.75} aria-hidden /> clear filters
        </button>
      )}
    </div>
  );
}

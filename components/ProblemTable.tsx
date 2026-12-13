"use client";

import { Archive, BookOpen, Check, ExternalLink, Play, RotateCcw } from "lucide-react";
import { ENTRIES_BY_KEY, articleBackup, articleHref, getSheet, levelLabel, levelTone, type Problem } from "@/lib/sheet";
import { daysUntil, isDue, markRevised, REVISIT_DAYS, toggleRevisit, toggleSolved, type State } from "@/lib/store";

export interface Group {
  title: string;
  problems: Problem[];
}

function RevisitCell({ p, s, now }: { p: Problem; s: State; now: number }) {
  const e = s.solved[p.key];
  if (!e) return <span className="faint" aria-label="not solved yet">—</span>;
  if (!e.revisit) {
    return (
      <button type="button" className="chip chip-offer" onClick={() => toggleRevisit(p.key)} title="Shaky? Bring it back in 3, 7 and 21 days.">
        <RotateCcw size={12} strokeWidth={1.75} aria-hidden />
        revisit
      </button>
    );
  }
  const stage = `${e.revisit.stage + 1}/${REVISIT_DAYS.length}`;
  if (isDue(e, now)) {
    return (
      <button type="button" className="chip chip-due" onClick={() => markRevised(p.key)}>
        <Check size={12} strokeWidth={2} aria-hidden />
        mark revised <span className="chip-meta">{stage}</span>
      </button>
    );
  }
  const days = daysUntil(e.revisit.due, now);
  return (
    <button
      type="button"
      className="chip chip-quiet"
      onClick={() => toggleRevisit(p.key)}
      aria-label={`Revisit ${stage} due in ${days} ${days === 1 ? "day" : "days"}. Click to cancel.`}
      title="Click to cancel this revisit"
    >
      in {days}d <span className="chip-meta">{stage}</span>
    </button>
  );
}

export function ProblemTable({
  groups,
  s,
  highlight,
  showStep = false,
  emptyText,
}: {
  groups: Group[];
  s: State;
  highlight?: number | null;
  showStep?: boolean;
  emptyText: string;
}) {
  const now = Date.now();
  const count = groups.reduce((n, g) => n + g.problems.length, 0);
  if (count === 0) return <p className="empty">{emptyText}</p>;

  return (
    <table className="ptable">
      <thead>
        <tr>
          <th scope="col" className="c-status">
            <span className="sr-only">solved</span>
          </th>
          <th scope="col" className="c-num">no.</th>
          <th scope="col">problem</th>
          <th scope="col" className="c-diff">level</th>
          <th scope="col" className="c-links">links</th>
          <th scope="col" className="c-rev">revisit</th>
        </tr>
      </thead>
      {groups.map((g, gi) =>
        g.problems.length === 0 ? null : (
          <tbody key={g.title || gi}>
            {g.title && (
              <tr className="group-row">
                <th scope="rowgroup" colSpan={6}>
                  {g.title.toLowerCase()}
                  <span className="group-count">
                    {g.problems.filter((p) => s.solved[p.key]).length}/{g.problems.length}
                  </span>
                </th>
              </tr>
            )}
            {g.problems.map((p) => {
              const done = !!s.solved[p.key];
              return (
                <tr
                  key={`${p.sheetId}:${p.n}`}
                  id={showStep ? `p-${p.sheetId}-${p.n}` : `p-${p.n}`}
                  data-done={done || undefined}
                  data-hl={highlight === p.n || undefined}
                >
                  <td className="c-status">
                    <button
                      type="button"
                      className="tick"
                      aria-pressed={done}
                      aria-label={done ? `Mark #${p.n} ${p.name} as not solved` : `Mark #${p.n} ${p.name} as solved`}
                      onClick={() => toggleSolved(p.key)}
                    >
                      {done && <Check size={12} strokeWidth={2.5} aria-hidden />}
                    </button>
                  </td>
                  <td className="c-num">#{p.n}</td>
                  <td className="c-name">
                    {p.practice ? (
                      <a href={p.practice} target="_blank" rel="noreferrer" className="pname">
                        {p.name}
                      </a>
                    ) : articleHref(p) ? (
                      <a href={articleHref(p)!} target="_blank" rel="noreferrer" className="pname">
                        {p.name}
                      </a>
                    ) : (
                      <span className="pname">{p.name}</span>
                    )}
                    <AlsoIn p={p} />
                    {showStep && (
                      <span className="psub">
                        {getSheet(p.sheetId).short} · step {String(p.step).padStart(2, "0")} · {p.section.toLowerCase()}
                      </span>
                    )}
                  </td>
                  <td className={`c-diff ${levelLabel(p) ? `d-${levelTone(p)}` : "faint"}`}>
                    {levelLabel(p) || (
                      <>
                        <span aria-hidden>—</span>
                        <span className="sr-only">no level</span>
                      </>
                    )}
                  </td>
                  <td className="c-links">
                    <LinkSlot
                      href={p.practice}
                      wide
                      label={`Practice ${p.name} on ${p.platform ?? "the platform"}`}
                      title={`Practice on ${p.platform ?? "the platform"}`}
                      off="No practice link in the sheet"
                    >
                      <ExternalLink size={13} strokeWidth={1.75} aria-hidden />
                      <span aria-hidden>{p.platform ?? "practice"}</span>
                    </LinkSlot>
                    <LinkSlot
                      href={articleHref(p)}
                      label={`${p.articleRelated ? "Related page" : p.articleKind === "practice" ? "Editorial page" : "Article"} for ${p.name}${p.article ? "" : " (Internet Archive copy)"}`}
                      title={
                        p.articleRelated
                          ? "Related page (the original article is gone)"
                          : p.article
                            ? p.articleKind === "practice"
                              ? "Editorial / problem page on takeUforward"
                              : "Article"
                            : "Article, Internet Archive copy (gone from the original site)"
                      }
                      off="No article in the sheet"
                    >
                      <BookOpen size={13} strokeWidth={1.75} aria-hidden />
                    </LinkSlot>
                    <LinkSlot
                      href={articleBackup(p)}
                      label={`Internet Archive copy of the ${p.articleRelated ? "related page" : "article"} for ${p.name}`}
                      title="Internet Archive copy, in case the live page breaks"
                      off={
                        p.articleArchive
                          ? "The article link already opens the Internet Archive copy"
                          : "No archived copy of an article"
                      }
                    >
                      <Archive size={13} strokeWidth={1.75} aria-hidden />
                    </LinkSlot>
                    <LinkSlot href={p.video} label={`Video for ${p.name}`} title="Video" off="No video in the sheet">
                      <Play size={13} strokeWidth={1.75} aria-hidden />
                    </LinkSlot>
                  </td>
                  <td className="c-rev">
                    <RevisitCell p={p} s={s} now={now} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        ),
      )}
    </table>
  );
}

/** Where else this problem is listed: ticking it here ticks it there too. */
function AlsoIn({ p }: { p: Problem }) {
  const others = (ENTRIES_BY_KEY.get(p.key) ?? []).filter((e) => e !== p);
  const here = others.filter((e) => e.sheetId === p.sheetId).map((e) => `#${e.n}`);
  const sheets = [...new Set(others.filter((e) => e.sheetId !== p.sheetId).map((e) => getSheet(e.sheetId).short))];
  const parts = [...(here.length ? [`same as ${here.join(", ")}`] : []), ...(sheets.length ? [`also in ${sheets.join(", ")}`] : [])];
  return parts.length ? <span className="psub">{parts.join(" · ")}</span> : null;
}

/**
 * One link in the links column. Always rendered so every row has the same four slots; with no URL it
 * shows dimmed and inert, and its tooltip says why.
 */
function LinkSlot({
  href,
  label,
  title,
  off,
  wide,
  children,
}: {
  href: string | null;
  label: string;
  title: string;
  off: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const cls = `ilink${wide ? " ilink-wide" : " ilink-icon"}`;
  if (href)
    return (
      <a href={href} target="_blank" rel="noreferrer" className={cls} aria-label={label} title={title}>
        {children}
      </a>
    );
  return (
    <span className={`${cls} ilink-off`} title={off} role="link" aria-disabled="true" aria-label={off}>
      {children}
    </span>
  );
}

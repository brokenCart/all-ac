"use client";

import { useRouter } from "next/navigation";
import { SHEETS, UNIQUE_PROBLEMS, type Sheet } from "@/lib/sheet";
import { setActiveSheet, type State } from "@/lib/store";
import { useActiveSheet } from "@/lib/useSheet";
import { Padded } from "./Padded";

/** Unique problems solved anywhere: each problem once however many sheets list it, plus off-sheet solves. */
export function uniqueSolved(s: State): number {
  return UNIQUE_PROBLEMS.filter((p) => s.solved[p.key]).length + s.extras.length;
}

/** Solves per platform, most first: sheet problems by their practice link, off-sheet solves by theirs. */
function byPlatform(s: State): [string, number][] {
  const counts = new Map<string, number>();
  const add = (k: string) => counts.set(k, (counts.get(k) ?? 0) + 1);
  let unlinked = 0;
  for (const p of UNIQUE_PROBLEMS) if (s.solved[p.key]) (p.platform ? add(p.platform) : unlinked++);
  for (const x of s.extras) add(x.platform);
  const out = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  // Problems the sheet lists without a judge link (article only) go last, named for what they are.
  return unlinked ? [...out, ["no judge link", unlinked]] : out;
}

/** A sheet's silhouette (one row per step, one dot per problem) with the solved problems lit. */
function LitShape({ sheet, s }: { sheet: Sheet; s: State }) {
  return (
    <span className="lshape" data-wrap={sheet.steps.some((st) => st.problems.length > 60) || undefined} aria-hidden>
      {sheet.steps.map((st) => (
        <span key={st.n} className="lshape-row">
          {st.problems.map((p) => (
            <span key={`${p.sheetId}:${p.n}`} data-on={s.solved[p.key] ? "" : undefined} />
          ))}
        </span>
      ))}
    </span>
  );
}

/**
 * Standing across everything: the unique count, where those solves happened, and the lit shape of
 * every sheet with at least one solve, so one tick showing up in several sheets is visible in real use.
 */
export function Overall({ s }: { s: State }) {
  const router = useRouter();
  const current = useActiveSheet();
  const total = uniqueSolved(s);
  const platforms = byPlatform(s);
  const started = SHEETS.map((sh) => ({
    sh,
    n: sh.problems.filter((p) => s.solved[p.key]).length,
  })).filter(({ n }) => n > 0);

  return (
    <section className="overall" aria-labelledby="overall-h">
      <div className="overall-head">
        <h2 id="overall-h" className="label">
          solved everywhere
        </h2>
        <p className="overall-count">
          <Padded n={total} width={3} />
          <span className="overall-of">unique problems</span>
        </p>
        {platforms.length > 0 && (
          <ul className="overall-platforms" aria-label="By platform">
            {platforms.map(([name, n]) => (
              <li key={name}>
                <span className="dim">{name}</span> <span className="tnum">{n}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {started.length > 0 && (
        <ul className="overall-sheets">
          {started.map(({ sh, n }) => {
            const isCurrent = sh.id === current.id;
            return (
              <li key={sh.id}>
                <button
                  type="button"
                  className="overall-sheet"
                  data-current={isCurrent || undefined}
                  aria-label={`${sh.short}${isCurrent ? " (open now)" : ""}: ${n} of ${sh.total} solved. Open its map`}
                  onClick={() => {
                    setActiveSheet(sh.id);
                    router.push("/");
                  }}
                >
                  <LitShape sheet={sh} s={s} />
                  <span className="overall-name">{sh.short}</span>
                  <span className="tnum">
                    <span className="amber">{n}</span>
                    <span className="dim">/{sh.total}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

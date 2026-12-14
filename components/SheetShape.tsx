import type { Sheet } from "@/lib/sheet";

/** Dots per line: a step longer than this (A2OJ's 100- and 200-problem ladders) wraps onto more lines. */
const LINE = 58; // 58 × 5px pitch fits the 290px column of the sheet list

/**
 * The sheet's dot map in miniature: one row per step, one 3px dot per problem.
 * Lets a sheet be recognised by its shape (A2Z's long rows, CP-31's even block) before it is opened.
 * A step that doesn't fit one line wraps, and the steps then sit a little further apart so each one
 * still reads as one block.
 */
export function SheetShape({ sheet }: { sheet: Sheet }) {
  let i = 0;
  const wraps = sheet.steps.some((st) => st.problems.length > LINE);
  return (
    <span className="shape" data-wrap={wraps || undefined} aria-hidden>
      {sheet.steps.map((st) => {
        const lines: number[] = [];
        for (let left = st.problems.length; left > 0; left -= LINE) lines.push(Math.min(left, LINE));
        return (
          <span key={st.n} className="shape-step">
            {lines.map((n, j) => (
              <span key={j} className="shape-row" style={{ "--n": n, "--i": i++ } as React.CSSProperties} />
            ))}
          </span>
        );
      })}
    </span>
  );
}

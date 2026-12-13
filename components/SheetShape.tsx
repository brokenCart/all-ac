import type { Sheet } from "@/lib/sheet";

/**
 * The sheet's dot map in miniature: one row per step, one 3px dot per problem.
 * Lets a sheet be recognised by its shape (A2Z's long rows, CP-31's even block) before it is opened.
 */
export function SheetShape({ sheet }: { sheet: Sheet }) {
  return (
    <span className="shape" aria-hidden>
      {sheet.steps.map((st, i) => {
        return (
          <span
            key={st.n}
            className="shape-row"
            style={{ "--n": st.problems.length, "--i": i } as React.CSSProperties}
          />
        );
      })}
    </span>
  );
}

/** What a mark stands for. Solved marks are lit, due ones (solved, revisit due) outlined, the rest unlit. */
type Size = 1 | 10 | 100;
type Look = "solved" | "due" | undefined;

function Mark({ of, s, fresh }: { of: Size; s?: Look; fresh?: boolean }) {
  return <span className="mark" data-of={of} data-s={s} data-new={fresh || undefined} />;
}

/** `n` problems as the fewest marks. `fresh` flashes the last one. */
function Count({ n, s, fresh = false }: { n: number; s?: Look; fresh?: boolean }) {
  if (!n) return null;
  const [hundreds, tens, ones] = [Math.floor(n / 100), Math.floor((n % 100) / 10), n % 10];
  const run = (count: number, of: Size, last: boolean) =>
    Array.from({ length: count }, (_, i) => <Mark key={`${of}-${i}`} of={of} s={s} fresh={fresh && last && i === count - 1} />);
  return (
    <span className="marks-group">
      {run(hundreds, 100, !tens && !ones)}
      {run(tens, 10, !ones)}
      {ones > 0 && <span className="marks-ones">{run(ones, 1, true)}</span>}
    </span>
  );
}

/**
 * A list as counting marks: a square is 100 problems, a bar 10 and a dot 1. Solved ones come first,
 * then those due for a revisit (if `due` is given; they're part of `solved`), then what's left. So it
 * says how many are solved, not which.
 */
export function Marks({
  solved = 0,
  due = 0,
  total,
  fresh,
}: {
  solved?: number;
  due?: number;
  total: number;
  /** One was just solved. */
  fresh?: boolean;
}) {
  return (
    <span className="marks" aria-hidden>
      <Count n={solved - due} s="solved" fresh={fresh} />
      <Count n={due} s="due" />
      <Count n={total - solved} />
    </span>
  );
}

/** What the marks on this page mean: leave out the ones it can't show. */
export function MarksKey({ hundreds = true, due = false }: { hundreds?: boolean; due?: boolean }) {
  return (
    <ul className="marks-key" aria-label="Key">
      <li>
        <Mark of={1} /> 1 problem
      </li>
      <li>
        <Mark of={10} /> 10
      </li>
      {hundreds && (
        <li>
          <Mark of={100} /> 100
        </li>
      )}
      <li>
        <Mark of={10} s="solved" /> solved
      </li>
      {due && (
        <li>
          <Mark of={10} s="due" /> revise due
        </li>
      )}
    </ul>
  );
}

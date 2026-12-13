"use client";

/**
 * A count zero-padded to `width` digits, with the padding set in the unlit dot colour: the column keeps
 * its width, but "022" reads as 22 and an empty sheet as 0, not as a zeroed odometer.
 */
export function Padded({ n, width }: { n: number; width: number }) {
  const digits = String(n);
  const lead = Math.max(0, width - digits.length);
  return (
    <span className="tnum" aria-label={digits}>
      {lead > 0 && (
        <span className="pad-lead" aria-hidden>
          {"0".repeat(lead)}
        </span>
      )}
      <span aria-hidden>{digits}</span>
    </span>
  );
}

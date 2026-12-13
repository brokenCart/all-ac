/**
 * all ac mark: a 3×3 field of the map's square dots, eight lit, the last one still to do.
 * Drawn on the same 1:2 dot-to-gap rhythm as the dot map. Decorative; the wordmark carries the name.
 */
const CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export function LogoMark({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden
      focusable="false"
      shapeRendering="crispEdges"
    >
      {CELLS.map((i) => (
        <rect
          key={i}
          x={(i % 3) * 6}
          y={Math.floor(i / 3) * 6}
          width={4}
          height={4}
          fill={i === 8 ? "var(--dot-off)" : "var(--amber)"}
        />
      ))}
    </svg>
  );
}

/**
 * The all-AC mark as a loader: the 3×3 dot field lights one dot at a time, like a sheet filling in.
 * Fades in after a short delay so fast loads never flash it.
 */
const CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export function Loader({ className = "", label = "Loading" }: { className?: string; label?: string }) {
  return (
    <div className={`loader ${className}`} role="status">
      <span className="loader-grid" aria-hidden>
        {CELLS.map((i) => (
          <span key={i} style={{ "--i": i } as React.CSSProperties} />
        ))}
      </span>
      <span className="sr-only">{label}</span>
    </div>
  );
}

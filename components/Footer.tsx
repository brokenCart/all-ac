import Link from "next/link";
import { GithubMark } from "./BrandIcons";

export const REPO_URL = "https://github.com/brokenCart/all-ac";
const AUTHOR_URL = "https://github.com/brokenCart";

// A sparkling heart drawn in the map's square dots: a 7×6 pixel heart and a four-point glint.
const HEART = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
const GLINT = [
  [17, 0],
  [16, 1],
  [17, 1],
  [18, 1],
  [17, 2],
];

function PixelHeart() {
  return (
    <svg
      className="foot-heart"
      width={20}
      height={16}
      viewBox="0 0 20 16"
      aria-hidden
      focusable="false"
      shapeRendering="crispEdges"
    >
      {HEART.flatMap((row, y) =>
        [...row].map((c, x) =>
          c === "X" ? <rect key={`${x}-${y}`} x={x * 2} y={y * 2 + 4} width={2} height={2} fill="var(--amber)" /> : null,
        ),
      )}
      {GLINT.map(([x, y]) => (
        <rect key={`g${x}-${y}`} className="foot-glint" x={x} y={y} width={1} height={1} fill="var(--ink)" />
      ))}
    </svg>
  );
}

export function Footer() {
  return (
    <footer className="site-foot">
      <p className="foot-made">
        made with <PixelHeart />
        <span className="sr-only">love</span> by{" "}
        <a href={AUTHOR_URL} target="_blank" rel="noreferrer">
          brokenCart
        </a>
      </p>
      <span className="foot-links">
        <Link href="/welcome">tutorial</Link>
        <Link href="/privacy">privacy</Link>
        <Link href="/terms">terms</Link>
        <a className="foot-repo" href={REPO_URL} target="_blank" rel="noreferrer">
          <GithubMark size={14} />
          <span className="foot-repo-text">all-AC on GitHub</span>
        </a>
      </span>
    </footer>
  );
}

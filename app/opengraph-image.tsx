import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/**
 * The card WhatsApp, Slack, X and the like show under a shared link. Drawn once at build time.
 * The name and tagline stay inside the middle 630px: WhatsApp's small preview crops to a centred square.
 */
export const alt = "all-AC: tick once, counts everywhere";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// CSS variables don't reach this renderer; these match :root in globals.css.
const BG = "#0b0a08";
const INK = "#e9e3d5";
const DIM = "#948d80";
const AMBER = "#f2a516";
const DOT_OFF = "#3d3830";

/** Lit dots per row, out of ROW: a sheet part-way through, as the map draws it. */
const LIT = [35, 32, 24, 19, 11, 4];
const ROW = 35;

function Dots({ count, lit, dot, gap }: { count: number; lit: number; dot: number; gap: number }) {
  return (
    <div style={{ display: "flex", gap }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} style={{ width: dot, height: dot, background: i < lit ? AMBER : DOT_OFF }} />
      ))}
    </div>
  );
}

export default async function Image() {
  const departureMono = await readFile(
    join(process.cwd(), "node_modules/@fontsource/departure-mono/files/departure-mono-latin-400-normal.woff"),
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "88px 0 80px",
          background: BG,
          fontFamily: "Departure Mono",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 36 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
            {/* LogoMark: eight lit, the last one still to do */}
            <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
              {[3, 3, 2].map((lit, i) => (
                <Dots key={i} count={3} lit={lit} dot={22} gap={11} />
              ))}
            </div>
            <div style={{ fontSize: 110, lineHeight: 1, color: INK }}>all-AC</div>
          </div>
          <div style={{ fontSize: 33, lineHeight: 1.2, color: DIM }}>tick once, counts everywhere</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {LIT.map((lit, i) => (
            <Dots key={i} count={ROW} lit={lit} dot={20} gap={10} />
          ))}
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Departure Mono", data: departureMono, style: "normal", weight: 400 }] },
  );
}

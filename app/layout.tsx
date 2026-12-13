import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import "@fontsource/departure-mono/400.css";
import "./globals.css";
import { TopBar } from "@/components/TopBar";
import { FirstRunGate } from "@/components/FirstSheet";
import { STORAGE_KEY } from "@/lib/storageKey";

export const metadata: Metadata = {
  title: { default: "all ac", template: "%s · all ac" },
  description: "Every DSA problem you've solved, across every sheet and platform. Tick once, it counts everywhere.",
  applicationName: "all ac",
};

export const viewport: Viewport = {
  themeColor: "#0b0a08",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistMono.variable} suppressHydrationWarning>
      <head>
        {/* Brand-new visitor: keep the default sheet's map hidden until the first-sheet question renders. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var r=localStorage.getItem(${JSON.stringify(STORAGE_KEY)});var s=r&&JSON.parse(r);var e=!s||(!s.activeSheet&&!Object.keys(s.solved||{}).length&&!(s.extras||[]).length);if(e&&!location.pathname.startsWith("/log"))document.documentElement.setAttribute("data-first-run","")}catch(e){}`,
          }}
        />
      </head>
      <body>
        <a className="skip" href="#main">
          skip to content
        </a>
        <TopBar />
        <main id="main">
          <FirstRunGate>{children}</FirstRunGate>
        </main>
      </body>
    </html>
  );
}

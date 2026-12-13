import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import "@fontsource/departure-mono/400.css";
import "./globals.css";
import { TopBar } from "@/components/TopBar";
import { Loader } from "@/components/Loader";
import { FirstRunGate } from "@/components/FirstSheet";
import { Footer } from "@/components/Footer";
import { Notices } from "@/components/Notices";

export const metadata: Metadata = {
  title: { default: "all-AC", template: "%s · all-AC" },
  description: "Every DSA problem you've solved, across every sheet and platform. Tick once, it counts everywhere.",
  applicationName: "all-AC",
};

export const viewport: Viewport = {
  themeColor: "#0b0a08",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistMono.variable} suppressHydrationWarning>
      <head>
        {/* Pages are prebuilt with the default sheet and no progress. Until the app has read this
            browser's progress, hide the content so a returning user never sees the wrong sheet first.
            Without JavaScript the attribute is never set and the page shows as built. */}
        <script dangerouslySetInnerHTML={{ __html: `document.documentElement.setAttribute("data-booting","")` }} />
      </head>
      <body>
        <a className="skip" href="#main">
          skip to content
        </a>
        <TopBar />
        <Notices />
        <div className="boot-loader">
          <Loader label="Loading your progress" />
        </div>
        <main id="main">
          <FirstRunGate>{children}</FirstRunGate>
        </main>
        <Footer />
      </body>
    </html>
  );
}

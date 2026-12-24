import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import "@fontsource/departure-mono/400.css";
import "./globals.css";
import { TopBar } from "@/components/TopBar";
import { Loader } from "@/components/Loader";
import { FirstRunGate } from "@/components/FirstSheet";
import { Footer } from "@/components/Footer";
import { Notices } from "@/components/Notices";

/** Link previews need absolute image URLs. Vercel sets the variable to the project's production domain. */
const SITE_URL = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "all-ac.vercel.app"}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "all-AC", template: "%s · all-AC" },
  description: "Every DSA problem you've solved, across every sheet and platform. Tick once, it counts everywhere.",
  applicationName: "all-AC",
  // Title and description fall through from each page; the image is app/opengraph-image.tsx.
  openGraph: { type: "website", siteName: "all-AC" },
};

export const viewport: Viewport = {
  themeColor: "#0b0a08",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistMono.variable} suppressHydrationWarning>
      <head>
        {/* Pages are built in the browser once it has read this browser's progress (FirstRunGate);
            until then the frame that depends on progress is hidden and a loader shows. */}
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
          <noscript>
            <p className="page empty">all-AC keeps your progress in this browser and needs JavaScript to run.</p>
          </noscript>
        </main>
        <Footer />
      </body>
    </html>
  );
}

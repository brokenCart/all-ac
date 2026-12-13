import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "welcome",
};

export default function WelcomeLayout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "revise",
};

export default function ReviseLayout({ children }: { children: React.ReactNode }) {
  return children;
}

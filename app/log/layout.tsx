import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "log",
};

export default function LogLayout({ children }: { children: React.ReactNode }) {
  return children;
}

"use client";

import { useRouter } from "next/navigation";
import { Welcome } from "@/components/Welcome";
import { setActiveSheet } from "@/lib/store";

/** The first-run tutorial, replayable from the footer. Picking a sheet opens its map. */
export default function WelcomePage() {
  const router = useRouter();
  return (
    <Welcome
      onPick={(id) => {
        setActiveSheet(id);
        router.push("/");
      }}
    />
  );
}

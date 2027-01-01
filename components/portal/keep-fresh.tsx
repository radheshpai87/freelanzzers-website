"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Brings in new numbers while someone is looking. */
export function KeepFresh({ seconds = 20 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden && !document.querySelector("dialog[open]")) router.refresh(); }, seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}

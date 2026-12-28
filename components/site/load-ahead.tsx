"use client";

import { useEffect } from "react";

/** Once the page is up, fetches the pictures further down one after the other, so they are there before you scroll to them. */
export function LoadAhead() {
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;
    let stop = false;
    const begin = async () => {
      for (const img of document.querySelectorAll<HTMLImageElement>("main img[loading=lazy]")) {
        if (stop) return;
        if (img.complete && img.naturalWidth) continue;
        img.loading = "eager";
        // One at a time leaves room for whatever the visitor clicks.
        await new Promise<void>((done) => { img.addEventListener("load", () => done(), { once: true }); img.addEventListener("error", () => done(), { once: true }); setTimeout(done, 4000); });
      }
    };
    if (document.readyState === "complete") void begin();
    else addEventListener("load", begin, { once: true });
    return () => { stop = true; removeEventListener("load", begin); };
  }, []);
  return null;
}

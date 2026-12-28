"use client";

import { useEffect } from "react";

/** Once the page is up, fetches the pictures further down in order, so they are there before you scroll to them. */
export function LoadAhead() {
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;
    let stop = false;
    const begin = () => {
      const waiting = [...document.querySelectorAll<HTMLImageElement>("main img[loading=lazy]")].filter((img) => !(img.complete && img.naturalWidth));
      const next = async () => {
        for (let img = waiting.shift(); img && !stop; img = waiting.shift()) {
          const picture = img;
          await new Promise<void>((done) => {
            for (const event of ["load", "error"]) picture.addEventListener(event, () => done(), { once: true });
            setTimeout(done, 4000);
            picture.loading = "eager";
          });
        }
      };
      // Four at a time: one is too slow when the server is far away, and all at once would hold up what the visitor clicks.
      for (let i = 0; i < 4; i++) void next();
    };
    if (document.readyState === "complete") begin();
    else addEventListener("load", begin, { once: true });
    return () => { stop = true; removeEventListener("load", begin); };
  }, []);
  return null;
}

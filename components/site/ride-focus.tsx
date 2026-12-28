"use client";

import { useEffect, useRef } from "react";

/** Someone using the Tab key reaches services that are still off screen, so the ride moves to them. */
export function RideFocus() {
  const here = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const coast = here.current!.closest<HTMLElement>(".coast")!;
    const view = coast.querySelector<HTMLElement>(".coast-view")!;
    const go = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (getComputedStyle(view).position !== "sticky" || !target.matches(":focus-visible")) return;
      const stop = target.closest<HTMLElement>("[data-stop]");
      const n = Number(getComputedStyle(coast).getPropertyValue("--n"));
      const part = stop ? (50 + n * (Number(stop.dataset.stop) + 0.5)) / (6.5 * n + 50) : 0;
      scrollTo({ top: coast.offsetTop + part * (coast.offsetHeight - innerHeight) });
    };
    coast.addEventListener("focusin", go);
    return () => coast.removeEventListener("focusin", go);
  }, []);
  return <span ref={here} hidden />;
}

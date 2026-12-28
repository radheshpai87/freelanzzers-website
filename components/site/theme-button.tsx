"use client";

import { useRef } from "react";
import { flushSync } from "react-dom";
import { useTheme } from "next-themes";

/** A window onto the sea. The sun sets into it, the moon comes up, and the new light spreads from here. */
export function ThemeButton({ className = "" }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const button = useRef<HTMLButtonElement>(null);
  const change = () => {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return setTheme(next);
    const { left, top, width, height } = button.current!.getBoundingClientRect();
    const [x, y] = [left + width / 2, top + height / 2];
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(() => flushSync(() => setTheme(next))).ready.then(() => {
      document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] }, { duration: 650, easing: "cubic-bezier(.5,0,.2,1)", pseudoElement: "::view-transition-new(root)" });
    }).catch(() => { /* Another change started first. The theme is already right. */ });
  };
  return (
    <button ref={button} type="button" onClick={change} aria-label="Switch between day and night colours" className={`porthole ${className}`}>
      <span className="porthole-sun" /><span className="porthole-moon" />
      <svg viewBox="0 0 96 16" className="porthole-sea" preserveAspectRatio="none" aria-hidden="true"><path d="M0 5q6-5 12 0t12 0 12 0 12 0 12 0 12 0 12 0 12 0V16H0z" /></svg>
    </button>
  );
}

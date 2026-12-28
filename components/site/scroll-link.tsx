"use client";

import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { scrollToSection } from "@/components/smooth-scroll";

/** Scrolls to a section of the home page from anywhere, without leaving a # in the address. */
export function ScrollLink({ to, className, children, onGo }: { to: string; className?: string; children: ReactNode; onGo?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <button
      type="button"
      className={`cursor-pointer ${className ?? ""}`}
      onClick={() => {
        onGo?.();
        if (pathname === "/") scrollToSection(to);
        else router.push(`/?scroll=${to}`);
      }}
    >
      {children}
    </button>
  );
}

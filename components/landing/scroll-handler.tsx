"use client";

import { useEffect } from "react";
import { scrollToSection } from "@/components/smooth-scroll";

export function ScrollHandler() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const scrollTarget = params.get("scroll");
    if (scrollTarget) {
      const timer = setTimeout(() => {
        scrollToSection(scrollTarget);
        window.history.replaceState(null, "", window.location.pathname);
      }, 150);
      return () => clearTimeout(timer);
    }
  }, []);

  return null;
}

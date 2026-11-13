"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Menu, X } from "lucide-react";

const navLinks = [
  { name: "Architecture", href: "/#architecture" },
  { name: "Promise", href: "/#promise" },
  { name: "Pricing", href: "/#pricing" },
  { name: "Digital Audit", href: "/audit" },
  { name: "Scope Calculator", href: "/calculator" },
  { name: "Launch Stage", href: "/launch" },
];

export function Navigation() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 px-4 transition-all duration-300 ${isScrolled ? "pt-4" : "pt-0"}`}>
      <nav
        className={`mx-auto max-w-[1400px] border-border transition-all duration-300 ${
          isScrolled || isMobileMenuOpen
            ? "rounded-full border bg-background/90 shadow-2xl shadow-black/10 dark:shadow-cyan-950/30 backdrop-blur-xl"
            : "border-b bg-background/80 backdrop-blur-md"
        }`}
      >
        <div className={`flex items-center justify-between px-6 lg:px-8 ${isScrolled ? "h-14" : "h-20"}`}>
          <a href="#" className="flex items-center gap-2.5" aria-label="FreeLanZZers home">
            <span className="flex h-9 w-9 items-center justify-center bg-transparent">
              <img
                src="/freelanzzers-emblem-dark.png"
                alt="FreeLanZZers logo"
                className="h-full w-full object-contain"
              />
            </span>
            <span className="font-display text-xl tracking-tight text-foreground transition-colors">FreeLanZZers</span>
            <span className="font-mono text-[10px] text-primary">TM</span>
          </a>

          <div className="hidden items-center gap-10 md:flex">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                className="text-sm text-muted-foreground transition-colors hover:text-primary"
              >
                {link.name}
              </a>
            ))}
          </div>

          <div className="hidden items-center gap-4 md:flex">
            <ThemeToggle />
            <a
              href="/launch"
              className="flex items-center gap-2 rounded-full border border-[#2bb5d6]/40 bg-[#071a2b] px-3.5 py-1.5 font-mono text-xs text-[#2bb5d6] transition-all hover:border-[#2bb5d6] hover:bg-[#2bb5d6]/10"
              title="Chief Guest Launch Remote Console"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#ffa24c] animate-ping" />
              <span>Stage Launch</span>
            </a>
            <Button
              asChild
              size="sm"
              className="rounded-full bg-[#ffa24c] px-5 font-semibold text-[#0d2942] transition-all hover:bg-[#ffb36d] hover:shadow-[0_0_18px_rgba(255,162,76,0.4)] hover:-translate-y-0.5"
            >
              <a href="/#pricing">Install your system</a>
            </Button>
          </div>

          <div className="flex items-center gap-3 md:hidden">
            <ThemeToggle />
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="rounded-full p-2 text-primary focus:outline-none hover:bg-primary/10 transition-colors"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div className="border-t border-border px-6 py-8 md:hidden">
            <div className="flex flex-col gap-6">
              {navLinks.map((link) => (
                <a
                  key={link.name}
                  href={link.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="font-display text-3xl text-foreground transition-colors hover:text-primary"
                >
                  {link.name}
                </a>
              ))}
              <div className="mt-4 flex flex-col gap-3">
                <Button asChild className="rounded-full bg-[#ffa24c] font-semibold text-[#0d2942] hover:bg-[#ffb36d]">
                  <a href="/#pricing" onClick={() => setIsMobileMenuOpen(false)}>
                    Install your system
                  </a>
                </Button>
              </div>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}

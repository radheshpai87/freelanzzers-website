"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { scrollToSection } from "@/components/smooth-scroll";
import { Menu, X } from "lucide-react";

type NavItem =
  | { name: string; type: "scroll"; sectionId: string }
  | { name: string; type: "route"; href: string };

const navItems: NavItem[] = [
  { name: "Architecture", type: "scroll", sectionId: "architecture" },
  { name: "Promise", type: "scroll", sectionId: "promise" },
  { name: "Pricing", type: "scroll", sectionId: "pricing" },
  { name: "Digital Audit", type: "route", href: "/audit" },
  { name: "Scope Calculator", type: "route", href: "/calculator" },
];

export function Navigation() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleNavClick = (item: NavItem) => {
    if (item.type === "scroll") {
      if (pathname === "/") {
        scrollToSection(item.sectionId);
      } else {
        router.push(`/?scroll=${item.sectionId}`);
      }
    } else {
      router.push(item.href);
    }
    setIsMobileMenuOpen(false);
  };

  const handleCtaClick = () => {
    if (pathname === "/") {
      scrollToSection("pricing");
    } else {
      router.push("/?scroll=pricing");
    }
    setIsMobileMenuOpen(false);
  };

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
          <Link href="/" className="flex items-center gap-2.5" aria-label="FreeLanZZers home">
            <span className="flex h-9 w-9 items-center justify-center bg-transparent">
              <img
                src="/freelanzzers-emblem-dark.png"
                alt="FreeLanZZers logo"
                className="h-full w-full object-contain"
              />
            </span>
            <span className="font-display text-xl tracking-tight text-foreground transition-colors">FreeLanZZers</span>
            <span className="font-mono text-[10px] text-primary">TM</span>
          </Link>

          {/* Desktop Nav Links (No # hashes, no bottom-left url preview on hover!) */}
          <div className="hidden items-center gap-10 md:flex">
            {navItems.map((item) => (
              item.type === "scroll" ? (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => handleNavClick(item)}
                  className="text-sm text-muted-foreground transition-colors hover:text-primary cursor-pointer select-none"
                >
                  {item.name}
                </button>
              ) : (
                <Link
                  key={item.name}
                  href={item.href}
                  className="text-sm text-muted-foreground transition-colors hover:text-primary"
                >
                  {item.name}
                </Link>
              )
            ))}
          </div>

          <div className="hidden items-center gap-5 md:flex">
            <ThemeToggle />
            <Button
              onClick={handleCtaClick}
              size="sm"
              className="rounded-full bg-[#ffa24c] px-5 font-semibold text-[#0d2942] transition-all hover:bg-[#ffb36d] hover:shadow-[0_0_18px_rgba(255,162,76,0.4)] hover:-translate-y-0.5 cursor-pointer"
            >
              Install your system
            </Button>
          </div>

          <div className="flex items-center gap-3 md:hidden">
            <ThemeToggle />
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="rounded-full p-2 text-primary focus:outline-none hover:bg-primary/10 transition-colors cursor-pointer"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="border-t border-border px-6 py-8 md:hidden">
            <div className="flex flex-col gap-6 text-left">
              {navItems.map((item) => (
                item.type === "scroll" ? (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => handleNavClick(item)}
                    className="font-display text-3xl text-foreground text-left transition-colors hover:text-primary cursor-pointer"
                  >
                    {item.name}
                  </button>
                ) : (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="font-display text-3xl text-foreground transition-colors hover:text-primary"
                  >
                    {item.name}
                  </Link>
                )
              ))}
              <div className="mt-4 flex flex-col gap-3">
                <Button
                  onClick={handleCtaClick}
                  className="rounded-full bg-[#ffa24c] font-semibold text-[#0d2942] hover:bg-[#ffb36d]"
                >
                  Install your system
                </Button>
              </div>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}

"use client";

import Link from "next/link";
import { scrollToSection } from "@/components/smooth-scroll";

export function FooterSection() {
  return (
    <footer className="border-t border-[#176fa6]/30 bg-[#0d2942] dark:bg-[#071a2b] text-[#eaf4f8] transition-colors duration-300">
      <div className="mx-auto max-w-[1400px] px-6 lg:px-12">
        <div className="grid gap-16 py-20 lg:grid-cols-[1.2fr_.8fr]">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center">
                <img
                  src="/freelanzzers-emblem-dark.png"
                  alt="FreeLanZZers logo"
                  className="h-full w-full object-contain"
                />
              </span>
              <p className="font-mono text-xs uppercase tracking-[0.28em] text-[#2bb5d6]">FreeLanZZers Technologies</p>
            </div>
            <h2 className="mt-6 max-w-xl text-4xl leading-[0.95] tracking-[-0.045em] md:text-6xl">Technology for businesses without a tech team.</h2>
            <p className="mt-6 max-w-sm text-sm leading-relaxed text-[#b5d2e0]">Student-powered digital transformation connecting local businesses across Mangaluru &amp; Kannur with websites, WhatsApp automation, and QR commerce.</p>
          </div>
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            <div>
              <h3 className="mb-5 font-mono text-xs uppercase tracking-[0.2em] text-[#2bb5d6]">System</h3>
              <ul className="space-y-4 text-sm text-[#b5d2e0]">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection("architecture")}
                    className="transition-colors hover:text-[#2bb5d6] cursor-pointer"
                  >
                    Three Engines
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection("promise")}
                    className="transition-colors hover:text-[#2bb5d6] cursor-pointer"
                  >
                    Guarantee
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection("pricing")}
                    className="transition-colors hover:text-[#2bb5d6] cursor-pointer"
                  >
                    Pricing Tiers
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="mb-5 font-mono text-xs uppercase tracking-[0.2em] text-[#2bb5d6]">Platform</h3>
              <ul className="space-y-4 text-sm text-[#b5d2e0]">
                <li>
                  <Link href="/audit" className="transition-colors hover:text-[#2bb5d6]">
                    Free Digital Audit
                  </Link>
                </li>
                <li>
                  <Link href="/calculator" className="transition-colors hover:text-[#2bb5d6]">
                    Scope Calculator
                  </Link>
                </li>
                <li>
                  <Link href="/launch" className="transition-colors hover:text-[#2bb5d6]">
                    Launch Ceremony
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="mb-5 font-mono text-xs uppercase tracking-[0.2em] text-[#2bb5d6]">Company</h3>
              <ul className="space-y-4 text-sm text-[#b5d2e0]">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection("promise")}
                    className="transition-colors hover:text-[#2bb5d6] cursor-pointer"
                  >
                    About FreeLanZZers
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection("architecture")}
                    className="transition-colors hover:text-[#2bb5d6] cursor-pointer"
                  >
                    Mangaluru &amp; Kannur
                  </button>
                </li>
                <li>
                  <Link href="/calculator" className="transition-colors hover:text-[#2bb5d6]">
                    Developer Network
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-5 py-8 text-xs text-[#8bb1c7] sm:flex-row sm:items-center border-t border-[#176fa6]/20">
          <p>© 2026 FreeLanZZers Technologies. Founding Team: Muhammed Shameer · Humraz Afsal · Safwan M</p>
          <div className="flex items-center gap-6">
            <span>Phase 1: Mangaluru &amp; Kannur</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

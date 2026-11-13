"use client";

import { ArrowUpRight } from "lucide-react";

const footerLinks = {
  System: [
    { name: "Three Engines", href: "#architecture" },
    { name: "Guarantee", href: "#promise" },
    { name: "Pricing Tiers", href: "#pricing" },
  ],
  Platform: [
    { name: "Free Digital Audit", href: "/audit" },
    { name: "Scope Calculator", href: "/calculator" },
    { name: "Launch Ceremony", href: "/launch" },
    { name: "Scout Network", href: "#" },
  ],
  Company: [
    { name: "About FreeLanZZers", href: "#" },
    { name: "Mangaluru & Kannur", href: "#" },
    { name: "Developer Network", href: "#" },
  ],
};

export function FooterSection() {
  return (
    <footer className="border-t border-[#176fa6]/30 bg-[#0d2942] dark:bg-[#071a2b] text-[#eaf4f8] transition-colors duration-300">
      <div className="mx-auto max-w-[1400px] px-6 lg:px-12">
        <div className="grid gap-12 border-b border-[#176fa6]/30 py-16 lg:grid-cols-[1.1fr_2fr] lg:py-24">
          <div>
            <div className="mb-6 flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center bg-transparent">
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
            {Object.entries(footerLinks).map(([title, links]) => (
              <div key={title}>
                <h3 className="mb-5 font-mono text-xs uppercase tracking-[0.2em] text-[#2bb5d6]">{title}</h3>
                <ul className="space-y-4">
                  {links.map((link) => (
                    <li key={link.name}>
                      <a href={link.href} className="text-sm text-[#b5d2e0] transition-colors hover:text-[#2bb5d6]">
                        {link.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col justify-between gap-5 py-8 text-xs text-[#8bb1c7] sm:flex-row sm:items-center">
          <p>© 2026 FreeLanZZers Technologies. Founding Team: Muhammed Shameer · Humraz Afsal · Safwan M</p>
          <div className="flex items-center gap-6">
            <span className="font-mono text-[11px] text-[#2bb5d6]">Mangaluru &amp; Kannur • Phase 1</span>
            <span className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#f58a24] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#f58a24]" />
              </span>
              Systems operational
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/site/logo";
import { ScrollLink } from "@/components/site/scroll-link";
import { SoonLink } from "@/components/site/soon-link";
import { ThemeButton } from "@/components/site/theme-button";
import { Turntable } from "@/components/site/turntable";
import { SERVICES } from "@/lib/catalog";

const items = [
  { name: "Our work", href: "/work" },
  { name: "Prices", href: "/calculator" },
  { name: "Join us", to: "join" },
];
/** The word rolls over like a price flap. */
const Roll = ({ children }: { children: string }) => <span className="roll"><span>{children}</span><span aria-hidden="true">{children}</span></span>;

export function Navigation() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const header = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    const away = (e: Event) => { if (!header.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("keydown", key);
    addEventListener("pointerdown", away);
    addEventListener("focusin", away);
    return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", away); removeEventListener("focusin", away); };
  }, [open]);

  const links = (className: string) =>
    items.map((i) =>
      i.to ? <ScrollLink key={i.name} to={i.to} onGo={close} className={className}><Roll>{i.name}</Roll></ScrollLink>
        : <Link key={i.name} href={i.href!} onClick={close} aria-current={pathname === i.href ? "page" : undefined} className={className}><Roll>{i.name}</Roll></Link>,
    );

  return (
    <header ref={header} className="island-wrap">
      <nav className="island" aria-label="Main">
        <div className="flex h-16 items-center gap-1 pl-5 pr-2.5">
          <Link href="/" onClick={close} className="mr-auto flex items-center gap-2.5 lg:mr-6" aria-label="FreeLanZZers home">
            <Logo /><span className="text-[17px] font-semibold tracking-tight">FreeLanZZers</span>
          </Link>
          <button ref={trigger} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="island-more" className="island-link order-last lg:order-none">
            <span className="hidden items-center gap-2 lg:flex"><Roll>Solutions</Roll><span className={`island-plus ${open ? "is-open" : ""}`} aria-hidden="true" /></span>
            <span className="flex items-center gap-2 lg:hidden"><span className="sr-only">{open ? "Close menu" : "Open menu"}</span><span className={`island-plus !h-5 !w-5 ${open ? "is-open" : ""}`} aria-hidden="true" /></span>
          </button>
          <div className="hidden items-center lg:flex">{links("island-link")}</div>
          <ThemeButton className="lg:ml-auto" />
          <Link href="/audit" onClick={close} className="cta ml-2 hidden !px-5 !py-2.5 !text-sm sm:inline-flex">Free consultation</Link>
        </div>
        <div id="island-more" className={`island-more ${open ? "is-open" : ""}`} inert={!open}>
          <div className="min-h-0 overflow-hidden">
            <ul className="grid grid-cols-3 gap-x-1 px-3 pb-3 lg:grid-cols-6">
              {SERVICES.map((s) => (
                <li key={s.slug}><SoonLink href={`/services/${s.slug}`} onClick={close} className="island-thing">
                  {open && <Turntable slug={s.slug} eager small className="turn-hover" />}<span>{s.name}</span>
                </SoonLink></li>
              ))}
            </ul>
            <div className="flex flex-col border-t border-border px-5 pb-6 pt-4 text-3xl font-medium tracking-[-.04em] lg:hidden">
              {links("py-1.5 text-left")}
              <Link href="/audit" onClick={close} className="py-1.5 text-left sm:hidden"><Roll>Free consultation</Roll></Link>
            </div>
          </div>
        </div>
        <span className="island-trail" aria-hidden="true"><img src="/coast/scooter.webp" alt="" width={675} height={554} /></span>
      </nav>
    </header>
  );
}

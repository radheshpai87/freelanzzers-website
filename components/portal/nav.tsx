"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function PortalNav({ base, items }: { base: string; items: { name: string; path: string; badge?: number }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Portal" className="-mx-1 flex gap-1 overflow-x-auto px-1 lg:flex-col">
      {items.map((i) => {
        // On a subdomain the browser shows /leads while the app may report /scout/leads.
        const here = pathname.replace(/^\/(scout|dev|hq)(?=\/|$)/, "") || "/";
        const on = here === (i.path || "/");
        return (
          <Link key={i.path} href={`${base}${i.path}` || "/"} aria-current={on ? "page" : undefined}
            className={`flex items-center justify-between gap-3 whitespace-nowrap rounded-xl px-4 py-2.5 text-[15px] transition-colors ${on ? "bg-[#8dbccb] font-semibold text-[#071a2b]" : "text-[#b3c8d2] hover:bg-[#3b7393]/40 hover:text-white"}`}>
            {i.name}
            {!!i.badge && <span className="rounded-full bg-[#e3b48a] px-2 text-xs font-semibold leading-5 text-[#17334a]">{i.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

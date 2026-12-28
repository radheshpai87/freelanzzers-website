import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { FooterSection } from "@/components/landing/footer-section";
import { Navigation } from "@/components/landing/navigation";
import { LoadAhead } from "@/components/site/load-ahead";
import { seo } from "@/lib/seo";
import { WORK } from "@/lib/work";

export const metadata = seo({ title: "Live demos: billing, restaurant & clinic apps | FreeLanZZers", path: "/work", image: "work", description: "Open and try the billing, restaurant and clinic solutions we set up, and visit websites we made for businesses in Mangaluru and Kannur. No sign-up needed." });

export default function WorkPage() {
  return (
    <>
      <Navigation />
      <main className="overflow-x-clip">
        <LoadAhead />
        <div className="relative bg-[var(--sky)] pb-20 pt-40 lg:pb-28 lg:pt-52">
          <h1 className="wrap text-[clamp(3.5rem,11vw,12rem)] font-medium leading-[.86] tracking-[-.06em]" style={{ fontStretch: "112%" }}>Go on,<br />open them.</h1>
          <img src="/coast/plane.webp" alt="" width={703} height={209} className="fly-in absolute bottom-10 right-[8vw] w-[clamp(7rem,20vw,20rem)]" />
        </div>
        <ul className="wrap space-y-24 py-24 lg:space-y-40 lg:py-36">
          {WORK.map((w, i) => {
            const inside = (
              <>
                <span className={`${i % 2 ? "from-right lg:order-2" : "from-left"} block`}><span className="sheet shadow-[0_34px_60px_-34px_rgba(18,42,60,.55)]"><img src={`/work/${w.slug}.webp`} srcSet={`/work/${w.slug}-800.webp 800w, /work/${w.slug}.webp 1280w`} sizes="(max-width: 1023px) 60vw, 56vw" alt={`${w.name}, ${w.kind.toLowerCase()}`} width={1280} height={800} loading={i ? "lazy" : "eager"} decoding="async" className="aspect-[16/10] w-full object-cover object-top" /></span></span>
                <div>
                  <span className="block text-lg text-muted-foreground">{w.kind}</span>
                  <h2 className="mt-1 text-[clamp(2.4rem,4.6vw,4.8rem)] font-medium leading-[.95] tracking-[-.055em]">{w.name}</h2>
                  <span className="mt-4 block max-w-sm text-lg leading-relaxed text-muted-foreground">{w.text}{w.live && " A real business uses it, so please don't send test bookings."}</span>
                  <span className="cta mt-7">{w.action} <ArrowUpRight className="h-4 w-4" /></span>
                </div>
              </>
            );
            const cls = "grid items-center gap-7 lg:grid-cols-[1.5fr_1fr] lg:gap-16" + (i % 2 ? " lg:grid-cols-[1fr_1.5fr]" : "");
            return <li key={w.slug} id={w.slug}>{w.url ? <a href={w.url} target="_blank" rel="noopener" className={cls}>{inside}</a> : <Link href="/audit" className={cls}>{inside}</Link>}</li>;
          })}
        </ul>
      </main>
      <FooterSection />
    </>
  );
}

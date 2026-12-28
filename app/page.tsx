import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FooterSection } from "@/components/landing/footer-section";
import { Navigation } from "@/components/landing/navigation";
import { ScrollHandler } from "@/components/landing/scroll-handler";
import { JsonLd } from "@/components/site/json-ld";
import { Coast } from "@/components/site/coast";
import { JoinPanels } from "@/components/site/join-panels";
import { LoadAhead } from "@/components/site/load-ahead";
import { CUSTOM_WORK, SERVICES } from "@/lib/catalog";
import { seo, SITE, siteUrl } from "@/lib/seo";
import { CONTACT } from "@/lib/site";
import { WORK } from "@/lib/work";

export const metadata = seo({
  title: "AI advice for local businesses in Mangaluru | FreeLanZZers", path: "/",
  description: "An AI consultancy for shops, restaurants and clinics in Mangaluru and Kannur. Tell us the problem: we advise you, set up the solution and look after it.",
});
const COMPANY = {
  "@type": "ProfessionalService", "@id": `${SITE}/#company`, name: "FreeLanZZers", legalName: "FreeLanZZers Technologies", url: SITE, logo: `${SITE}/freelanzzers-emblem-dark.webp`, image: `${SITE}/og/home.jpg`,
  description: "AI consultancy for shops, restaurants and clinics. We find what slows a business down, then set up and look after the solution.", priceRange: "₹₹", currenciesAccepted: "INR",
  areaServed: ["Mangaluru", "Dakshina Kannada", "Kannur", "Kozhikode"].map((name) => ({ "@type": "City", name })),
  founder: ["Muhammed Shameer", "Humraz Afsal", "Safwan M"].map((name) => ({ "@type": "Person", name })),
  ...(CONTACT.phone && { telephone: CONTACT.phone }), ...(CONTACT.email && { email: CONTACT.email }),
  hasOfferCatalog: { "@type": "OfferCatalog", name: "Solutions", itemListElement: SERVICES.map((s) => ({ "@type": "Offer", url: siteUrl(`/services/${s.slug}`), itemOffered: { "@type": "Service", name: s.title } })) },
};

const STEPS = ["We listen", "We advise", "Agree in writing", "We set it up", "You test it", "We look after it"];

function Demo({ w }: { w: (typeof WORK)[number] }) {
  const inside = (
    <>
      <span className="sheet shadow-[0_26px_44px_-26px_rgba(18,42,60,.5)]"><img src={`/work/${w.slug}.webp`} srcSet={`/work/${w.slug}-800.webp 800w, /work/${w.slug}.webp 1280w`} sizes="(max-width: 639px) 50vw, (max-width: 1023px) 46vw, 36vw" alt="" width={1280} height={800} loading="lazy" decoding="async" className="aspect-[16/10] w-full object-cover object-top" /></span>
      <span className="mt-4 flex items-baseline justify-between gap-4 text-lg"><span className="font-medium">{w.name}</span><span className="text-foreground/75">{w.kind}</span></span>
    </>
  );
  return <li className="w-[74vw] shrink-0 sm:w-[46vw] lg:w-[36vw]">{w.url ? <a href={w.url} target="_blank" rel="noopener" className="block">{inside}</a> : <Link href="/work" className="block">{inside}</Link>}</li>;
}

export default function Home() {
  return (
    <>
      <JsonLd data={COMPANY} />
      <JsonLd data={{ "@type": "WebSite", name: "FreeLanZZers", url: SITE, inLanguage: "en-IN", publisher: { "@id": `${SITE}/#company` } }} />
      <Navigation />
      <main className="overflow-x-clip">
        <ScrollHandler />
        <LoadAhead />
        <Coast />

        <section className="overflow-clip bg-[var(--sand)] py-24 lg:py-32">
          <div className="wrap flex flex-wrap items-end justify-between gap-8">
            <h2 className="big">More than advice.</h2>
            <Link href="/work" className="cta">All our work <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="mt-14 space-y-10 lg:mt-20 lg:space-y-14">
            <ul className="row-left swipe flex gap-6 px-5 md:w-max lg:gap-10">{WORK.slice(0, 3).map((w) => <Demo key={w.slug} w={w} />)}</ul>
            <ul className="row-right swipe flex gap-6 px-5 md:w-max lg:gap-10">{WORK.slice(3).map((w) => <Demo key={w.slug} w={w} />)}</ul>
          </div>
        </section>

        <section id="promise" className="wrap py-28 lg:py-44">
          <h2 className="text-[min(12.2vw,11rem)] font-medium leading-[.92] tracking-[-.06em]" style={{ fontStretch: "112%" }}>
            <span className="from-left block">Pay half.</span>{" "}
            <span className="from-right block text-right text-link">Watch it work.</span>{" "}
            <span className="from-left block">Pay the rest.</span>
          </h2>
          <p className="mx-auto mt-14 max-w-xl text-center text-xl leading-relaxed text-muted-foreground lg:mt-20">The second half is due only after 10 real sales go through your system.</p>
        </section>

        <section id="process" className="scroll-mt-28 overflow-x-clip pb-28 lg:pb-40">
          <h2 className="sr-only">How we work</h2>
          <div className="relative h-20" aria-hidden="true">
            <span className="absolute inset-x-0 bottom-3 border-t-2 border-dashed border-foreground/25" />
            <img src="/coast/plane.webp" alt="" width={703} height={209} loading="lazy" className="cross-page absolute bottom-0 left-0 w-28 lg:w-36" />
          </div>
          <ol className="wrap mt-8 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-6">
            {STEPS.map((name, i) => <li key={name}><span className="text-lg text-link">{i + 1}</span><p className="mt-1 text-2xl font-medium leading-tight tracking-[-.03em]">{name}</p></li>)}
          </ol>
        </section>

        <section className="bg-[var(--sky)] py-24 lg:py-36">
          <div className="wrap">
            <h2 className="big">What else could run itself?</h2>
            <ul className="mt-10 flex flex-wrap gap-3 lg:mt-14 lg:gap-4">
              {CUSTOM_WORK.map((c, i) => <li key={c.name} className={`${i % 2 ? "from-right" : "from-left"} rounded-full bg-card px-6 py-3.5 text-xl font-medium tracking-[-.02em] lg:px-9 lg:py-5 lg:text-3xl`}>{c.name}</li>)}
            </ul>
            <Link href="/audit" className="cta mt-10 lg:mt-14">Free consultation <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </section>

        <JoinPanels />
      </main>
      <FooterSection />
    </>
  );
}

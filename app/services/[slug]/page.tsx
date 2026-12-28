import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { FooterSection } from "@/components/landing/footer-section";
import { Navigation } from "@/components/landing/navigation";
import { Bill } from "@/components/site/bill";
import { SoonLink } from "@/components/site/soon-link";
import { Turntable } from "@/components/site/turntable";
import { JsonLd } from "@/components/site/json-ld";
import { seo, SITE, siteUrl } from "@/lib/seo";
import { findService, inr, perDay, SERVICES, yearOne } from "@/lib/catalog";

const TITLES = { pos: "Billing & POS solution", supermarket: "Supermarket solution", restaurant: "Restaurant solution", clinic: "Clinic solution", website: "Business websites", seo: "Local SEO & automation" };

type Props = { params: Promise<{ slug: string }> };
export const generateStaticParams = () => SERVICES.map((s) => ({ slug: s.slug }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = findService((await params).slug);
  return s ? seo({ title: `${TITLES[s.slug]} from ${inr(s.monthly)}/month | FreeLanZZers`, path: `/services/${s.slug}`, image: s.slug, description: `${s.short} ${inr(s.monthly)} a month after ${inr(s.startup)} to start. Set up in Mangaluru and Kannur.` }) : {};
}

export default async function ServicePage({ params }: Props) {
  const s = findService((await params).slug);
  if (!s) notFound();
  return (
    <main className="min-h-screen overflow-x-clip">
      <JsonLd data={{
        "@type": "Service", name: s.title, serviceType: s.name, description: s.short, url: siteUrl(`/services/${s.slug}`), image: `${SITE}/og/${s.slug}.jpg`,
        areaServed: ["Mangaluru", "Kannur"].map((name) => ({ "@type": "City", name })), provider: { "@type": "ProfessionalService", "@id": `${SITE}/#company`, name: "FreeLanZZers", url: SITE },
        offers: { "@type": "Offer", priceCurrency: "INR", url: siteUrl(`/services/${s.slug}`), priceSpecification: [
          { "@type": "UnitPriceSpecification", name: "Start-up", price: s.startup, priceCurrency: "INR", valueAddedTaxIncluded: false },
          { "@type": "UnitPriceSpecification", name: "Monthly", price: s.monthly, priceCurrency: "INR", unitCode: "MON", valueAddedTaxIncluded: false },
        ] },
      }} />
      <JsonLd data={{ "@type": "BreadcrumbList", itemListElement: [["Home", SITE], [s.name, siteUrl(`/services/${s.slug}`)]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) }} />
      <Navigation />
      <section className="bg-[var(--sky)] pt-24">
        <div className="wrap grid items-center gap-8 pb-14 pt-14 lg:grid-cols-[1.4fr_.6fr] lg:pt-16">
          <div className="lg:py-10">
            <h1 className="text-[clamp(2.8rem,6.4vw,6rem)] font-medium leading-[.95] tracking-[-.055em]">{s.title}</h1>
            <p className="mt-7 max-w-2xl text-xl leading-relaxed text-foreground/85">{s.short}</p>
            <p className="mt-3 text-muted-foreground">For {s.who.charAt(0).toLowerCase() + s.who.slice(1)}.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/audit" className="cta">Free consultation <ArrowRight className="h-4 w-4" /></Link>
              <Link href={`/calculator?for=${s.slug}`} className="cta-quiet">Work out the price</Link>
            </div>
          </div>
          <Turntable slug={s.slug} eager className="mx-auto w-full max-w-[26rem]" />
        </div>
      </section>

      <section className="py-20 lg:py-28">
        <div className="wrap grid gap-16 lg:grid-cols-[1.35fr_.65fr]">
          <div>
            <h2 className="text-4xl font-medium tracking-[-.04em] sm:text-5xl">Why it helps</h2>
            <ul className="mt-8 grid gap-x-10 sm:grid-cols-2">
              {s.why.map((w) => <li key={w} className="border-t border-border py-5 text-lg leading-relaxed">{w}</li>)}
            </ul>
            <h2 className="mt-16 text-4xl font-medium tracking-[-.04em] sm:text-5xl">Everything in the plan</h2>
            <ul className="mt-8 grid gap-x-10 gap-y-4 sm:grid-cols-2">
              {s.includes.map((f) => <li key={f} className="flex gap-3 text-[17px]"><Check className="mt-1.5 h-4 w-4 shrink-0 text-link" />{f}</li>)}
            </ul>
            <h2 className="mt-16 text-4xl font-medium tracking-[-.04em] sm:text-5xl">Add when you need it</h2>
            <dl className="mt-6">
              {s.addOns.map((a) => (
                <div key={a.id} className="flex items-baseline justify-between gap-6 border-b border-border py-4 text-[17px]">
                  <dt>{a.name}</dt><dd className="shrink-0 tabular-nums">{inr(a.price)} <span className="text-sm text-muted-foreground">{a.per === "month" ? "a month" : "once"}</span></dd>
                </div>
              ))}
            </dl>
            {s.note && <p className="mt-5 text-[15px] text-muted-foreground">{s.note}</p>}
          </div>
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Bill
              title={s.name}
              lines={[
                { label: "Start-up amount", note: "Once, covers first 12 months", amount: s.startup },
                { label: "Monthly bill × 12", note: `${inr(s.monthly)} a month`, amount: s.monthly * 12 },
              ]}
              total={{ label: "First year", note: `About ${inr(perDay(s))} a day`, amount: yearOne(s) }}
              foot="Prices exclude GST. Hardware, payment-gateway fees, WhatsApp API charges and domain renewal at actual cost."
            />
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-card py-16">
        <nav aria-label="Other solutions" className="wrap flex flex-wrap items-center gap-3">
          <span className="mr-2 text-muted-foreground">Other solutions</span>
          {SERVICES.filter((o) => o.slug !== s.slug).map((o) => <SoonLink key={o.slug} href={`/services/${o.slug}`} className="cta-quiet !py-2.5">{o.name}</SoonLink>)}
        </nav>
      </section>
      <section className="wrap py-24 lg:py-32">
        <h2 className="text-4xl font-medium tracking-[-.04em] sm:text-5xl">Good to know</h2>
        <div className="mt-8 border-t border-border">
          {[
            ["What does it cost?", `${inr(s.startup)} to start, then ${inr(s.monthly)} a month, before GST. The first year comes to ${inr(yearOne(s))}. The monthly amount covers hosting, updates, backups and support.`],
            ["Is this the right answer for my business?", "That is what the free consultation is for. We look at how you work first. If something simpler would do, we will say so."],
            ["When do I pay?", "Half of the start-up amount when we begin. The other half is due only after 10 real sales have gone through your system."],
            ["Do I need new hardware?", "We check what you already have on the first visit. If you need a scanner, printer or tablet, you pay its actual cost."],
            ["Where do you work?", "In Mangaluru, Dakshina Kannada, Kannur and Kozhikode. We set it up with you and train your staff."],
          ].map(([q, a]) => <details key={q} className="group border-b border-border"><summary className="flex cursor-pointer items-center justify-between gap-6 py-5 text-xl font-medium tracking-[-.02em]">{q}<span className="island-plus group-open:rotate-[135deg]" aria-hidden="true" /></summary><p className="max-w-2xl pb-6 text-lg leading-relaxed text-muted-foreground">{a}</p></details>)}
        </div>
      </section>
      <FooterSection />
    </main>
  );
}

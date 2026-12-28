import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RideFocus } from "@/components/site/ride-focus";
import { SoonLink } from "@/components/site/soon-link";
import { Turntable } from "@/components/site/turntable";
import { inr, SERVICES } from "@/lib/catalog";

const Pic = ({ name, w, h, className, eager }: { name: string; w: number; h: number; className: string; eager?: boolean }) => (
  <picture className="contents">
    <source media="(max-width: 767px)" srcSet={`/coast/${name}-small.webp`} />
    <img src={`/coast/${name}.webp`} alt="" width={w} height={h} loading={eager ? "eager" : "lazy"} decoding="async" className={className} />
  </picture>
);
/** Close to us, so it rushes by. It crosses the middle between two stops and never hides one. */
const Palm = ({ after, flip }: { after: number; flip?: boolean }) => (
  <span className="absolute bottom-0 block w-[46vw]" style={{ left: `calc((1.6 * (50 + var(--n) * ${after + 1}) + 27) * 1vw)`, transform: flip ? "scaleX(-1)" : undefined }}><Pic name="palm" w={628} h={499} className="w-full" /></span>
);

/**
 * The first screen and the price list: a ride along the coast. Scrolling down moves the shore sideways, and each layer
 * moves at its own speed. It is all CSS (see "The coast" in globals.css), so nothing runs while the page is still.
 * Without scroll timelines, or with reduced motion, the same content is a normal page.
 */
export function Coast() {
  return (
    <section className="coast" aria-label="Problems we solve and what it costs">
      <span id="solutions" className="coast-start" /><span id="pricing" className="coast-start" />
      <RideFocus />
      <div className="coast-view">
        <div className="coast-sky" aria-hidden="true">
          <span className="coast-sun" />
          <div className="coast-clouds">
            <Pic name="cloud" w={731} h={379} eager className="absolute left-[46vw] top-[13svh] w-[15vw] min-w-28" />
            <Pic name="cloud" w={731} h={379} className="absolute left-[92vw] top-[31svh] w-[9vw] min-w-20" />
            <Pic name="cloud" w={731} h={379} className="absolute left-[128vw] top-[9svh] w-[17vw] min-w-32" />
            <Pic name="cloud" w={731} h={379} className="absolute left-[176vw] top-[27svh] w-[11vw] min-w-24" />
          </div>
        </div>
        <div className="coast-sea" aria-hidden="true">
          <div className="coast-boats">
            <Pic name="boat" w={757} h={432} eager className="absolute bottom-[26%] left-[40vw] w-[11vw] min-w-24" />
            <Pic name="lighthouse" w={403} h={666} className="absolute bottom-[64%] left-[122vw] h-[21svh] w-auto" />
            <Pic name="boat" w={757} h={432} className="absolute bottom-[8%] left-[150vw] w-[15vw] min-w-32" />
            <Pic name="boat" w={757} h={432} className="absolute bottom-[44%] left-[196vw] w-[8vw] min-w-20" />
          </div>
        </div>

        <div className="coast-land">
          <div className="coast-sand" aria-hidden="true">
            <svg className="absolute bottom-[calc(100%-1px)] left-0 h-[2.6svh] w-full" preserveAspectRatio="none"><defs><pattern id="shore" width="420" height="90" patternUnits="userSpaceOnUse"><path d="M0 14C70 2 140 2 210 12S350 24 420 14V90H0z" fill="var(--sand)" /></pattern></defs><rect width="100%" height="100%" fill="url(#shore)" /></svg>
            <span className="coast-road"><Pic name="scooter" w={675} h={554} className="coast-passing cross-page" /></span>
          </div>
          <div className="coast-hello">
            <h1 className="font-medium">AI advice<br />for local<br />businesses.</h1>
            <p>We are an AI consultancy in Mangaluru and Kannur. Tell us what slows you down. We find the answer and set it up.</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/audit" className="cta">Free consultation <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/work" className="cta-quiet bg-background/60">See our work</Link>
            </div>
          </div>
          <div className="coast-town" aria-hidden="true">
            <Pic name="house" w={777} h={732} eager className="absolute bottom-[9%] right-[1%] w-[42%]" />
            <Pic name="palm" w={628} h={499} eager className="absolute bottom-[13%] left-[-4%] w-[42%]" />
            <Pic name="shop" w={843} h={639} eager className="absolute bottom-0 left-[14%] w-[56%]" />
          </div>
          <ul className="coast-stops">
            {SERVICES.map((s, i) => (
              <li key={s.slug} className="coast-stop" style={{ "--i": i } as React.CSSProperties} data-stop={i}>
                <h2 className="coast-name font-medium"><SoonLink href={`/services/${s.slug}`}>{s.problem}</SoonLink></h2>
                <p className="coast-price"><strong>{s.name}</strong><br />{inr(s.monthly)} a month <span aria-hidden="true">·</span> {inr(s.startup)} to start</p>
                <Turntable slug={s.slug} className="coast-thing" />
              </li>
            ))}
            <li className="coast-stop coast-end" style={{ "--i": 6 } as React.CSSProperties} data-stop={6}>
              <h2 className="coast-name font-medium">Something else?</h2>
              <p className="coast-price">Ask us. The first talk is free. Prices are before GST, with hardware, payment and WhatsApp fees at actual cost.</p>
              <Link href="/audit" className="cta">Free consultation <ArrowRight className="h-4 w-4" /></Link>
            </li>
          </ul>
        </div>

        <div className="coast-front" aria-hidden="true"><Palm after={0} /><Palm after={2} flip /><Palm after={4} /></div>
        <div className="coast-plane" aria-hidden="true"><Pic name="plane" w={703} h={209} eager className="fly-in" /></div>
        <div className="coast-scooter" aria-hidden="true"><Pic name="scooter" w={675} h={554} eager className="ride-in" /></div>
      </div>
    </section>
  );
}

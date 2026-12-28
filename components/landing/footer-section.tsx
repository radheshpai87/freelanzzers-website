import { Logo } from "@/components/site/logo";
import { PortalLink, SoonLink } from "@/components/site/soon-link";
import { ScrollLink } from "@/components/site/scroll-link";
import { SERVICES } from "@/lib/catalog";
import { CONTACT, portalUrl } from "@/lib/site";

const link = "text-left text-[#b3c8d2] transition-colors hover:text-white";

export function FooterSection() {
  return (
    <footer className="overflow-x-clip bg-[#17334a] text-[#edf2f3] dark:bg-[#0a1620]">
      <div className="relative h-36 bg-[var(--sky)] lg:h-52" aria-hidden="true">
        <img src="/coast/boat.webp" alt="" width={757} height={432} loading="lazy" className="cross-page absolute bottom-2 left-0 w-40 lg:w-64" />
        <svg className="absolute inset-x-0 -bottom-px h-7 w-full fill-[#17334a] dark:fill-[#0a1620]"><defs><pattern id="swell" width="180" height="28" patternUnits="userSpaceOnUse"><path d="M0 14q45-18 90 0t90 0v14H0z" /></pattern></defs><rect width="100%" height="28" fill="url(#swell)" /></svg>
      </div>
      <div className="wrap">
        <div className="grid gap-12 pb-20 pt-14 lg:grid-cols-[1.2fr_1.8fr]">
          <div>
            <div className="flex items-center gap-3"><Logo onDark className="h-7" /><span className="text-xl font-semibold tracking-tight">FreeLanZZers</span></div>
            <p className="mt-8 max-w-[13ch] text-4xl font-medium leading-[1.02] tracking-[-.04em] lg:text-5xl">AI advice, next door.</p>
            {(CONTACT.phone || CONTACT.email) && (
              <p className="mt-6 space-y-1">
                {CONTACT.phone && <a href={`tel:${CONTACT.phone}`} className={`block ${link}`}>{CONTACT.phone}</a>}
                {CONTACT.email && <a href={`mailto:${CONTACT.email}`} className={`block ${link}`}>{CONTACT.email}</a>}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-10 text-[15px] sm:grid-cols-3">
            <nav aria-label="Solutions">
              <h2 className="mb-4 font-semibold">Solutions</h2>
              <ul className="space-y-3">{SERVICES.map((s) => <li key={s.slug}><SoonLink href={`/services/${s.slug}`} className={link}>{s.name}</SoonLink></li>)}</ul>
            </nav>
            <nav aria-label="Get started">
              <h2 className="mb-4 font-semibold">Get started</h2>
              <ul className="space-y-3">
                <li><SoonLink href="/work" className={link}>Our work</SoonLink></li>
                <li><SoonLink href="/audit" className={link}>Free consultation</SoonLink></li>
                <li><SoonLink href="/calculator" className={link}>Work out a price</SoonLink></li>
                <li><ScrollLink to="pricing" className={link}>All prices</ScrollLink></li>
                <li><ScrollLink to="process" className={link}>How we work</ScrollLink></li>
              </ul>
            </nav>
            <nav aria-label="Work with us">
              <h2 className="mb-4 font-semibold">Work with us</h2>
              <ul className="space-y-3">
                <li><PortalLink href={portalUrl("scout")} className={link}>Scout portal</PortalLink></li>
                <li><PortalLink href={portalUrl("dev")} className={link}>Developer portal</PortalLink></li>
                <li><SoonLink href="/launch" className={link}>Launch ceremony</SoonLink></li>
              </ul>
            </nav>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-3 py-7 text-sm text-[#a3bac6] sm:flex-row">
          <p>© 2026 FreeLanZZers Technologies. Founded by Muhammed Shameer, Humraz Afsal and Safwan M.</p>
          <p><SoonLink href="/privacy" className="underline-offset-4 hover:underline">Privacy</SoonLink> · Mangaluru &amp; Kannur</p>
        </div>
      </div>
    </footer>
  );
}

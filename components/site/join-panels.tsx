import { ArrowRight, ArrowUpRight } from "lucide-react";
import { PortalLink } from "@/components/site/soon-link";
import { Turntable } from "@/components/site/turntable";
import { TIERS } from "@/lib/rules";
import { portalUrl } from "@/lib/site";

/** The two ways to work with us: on the home page, and filling the screen on /join. */
export function JoinPanels({ page = false }: { page?: boolean }) {
  const panel = `flex flex-col items-start px-5 sm:px-8 lg:px-14 ${page ? "pt-14 lg:pt-36" : "pt-20 lg:pt-28"}`;
  return (
    <section className={`grid overflow-clip lg:grid-cols-2 ${page ? "lg:min-h-svh" : ""}`}>
      <article className={`${panel} bg-[#3b6f8c] text-white ${page ? "!pt-32 lg:!pt-36" : ""}`}>
        <h2 className="big">Know a shop?</h2>
        <p className="mt-5 max-w-sm text-xl leading-relaxed">Introduce its owner to us and earn {TIERS[0].commission} to {TIERS[2].commission}% when they sign up.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <PortalLink href={portalUrl("scout", "/join")} className="inline-flex items-center gap-2.5 rounded-full bg-white px-6 py-3.5 text-[15px] font-medium text-[#17334a] transition-colors hover:bg-[#e3b48a]">Be a scout <ArrowRight className="h-4 w-4" /></PortalLink>
          <PortalLink href={portalUrl("scout", "/demo")} className="rounded-full border border-white/60 px-6 py-3.5 text-[15px] font-medium transition-colors hover:bg-white/10">Try it first</PortalLink>
        </div>
        <img src="/coast/scooter.webp" alt="" width={675} height={554} loading={page ? "eager" : "lazy"} className={`${page ? "w-[min(70%,25rem,38svh)] pb-6 pt-8" : "from-left w-[min(70%,25rem)] pb-10 pt-14"} mt-auto self-end`} />
      </article>
      <article className={`${panel} bg-[#a9cad4] text-[#17334a]`}>
        <h2 className="big">Know some code?</h2>
        <p className="mt-5 max-w-sm text-xl leading-relaxed">Help us build the answers. See the pay before you take the work.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <PortalLink href={portalUrl("dev", "/join")} className="inline-flex items-center gap-2.5 rounded-full bg-[#17334a] px-6 py-3.5 text-[15px] font-medium text-white transition-colors hover:bg-[#2d6886]">Join with GitHub <ArrowUpRight className="h-4 w-4" /></PortalLink>
          <PortalLink href={portalUrl("dev", "/demo")} className="rounded-full border border-[#17334a]/50 px-6 py-3.5 text-[15px] font-medium transition-colors hover:bg-white/30">Try it first</PortalLink>
        </div>
        <span className={`${page ? "w-[min(80%,28rem,42svh)]" : "from-right w-[min(80%,28rem)]"} mt-auto self-end pt-6`}><Turntable slug="website" eager={page} /></span>
      </article>
    </section>
  );
}

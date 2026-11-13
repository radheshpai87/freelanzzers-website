import { Metadata } from "next";
import { Navigation } from "@/components/landing/navigation";
import { PricingSection } from "@/components/landing/pricing-section";
import { FooterSection } from "@/components/landing/footer-section";
import { Button } from "@/components/ui/button";
import { ArrowRight, ReceiptIndianRupee, ShieldCheck, CheckCircle2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Commercial Pricing & Packages • FreeLanZZers",
  description: "Transparent unit economics for local businesses: WhatsApp Cash Engine, Full Triad Retail OS, and Enterprise Commerce Suite with 10-transaction delivery lock.",
};

export default function PricingPage() {
  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <Navigation />

      {/* Header Banner */}
      <section className="relative isolate pt-32 pb-16 border-b border-border bg-[#071a2b]">
        <div className="mx-auto max-w-[1400px] px-6 lg:px-12">
          <div className="max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-[#0d2942]/60 px-4 py-1.5 font-mono text-xs uppercase tracking-widest text-primary">
              <ReceiptIndianRupee className="h-3.5 w-3.5" />
              <span>Transparent Turnkey Packages</span>
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-6xl md:text-7xl">
              Predictable Pricing. <br />
              <span className="text-[#ffa24c]">Zero Monthly Traps.</span>
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-[#b5d2e0]">
              Choose the package that fits your current operational scale. Every package is protected by our 50/50 milestone payment and 10-transaction live delivery guarantee.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Button asChild className="rounded-full bg-[#ffa24c] px-6 py-5 font-semibold text-[#0d2942] hover:bg-[#ffb36d]">
                <a href="/calculator">
                  Calculate Custom Scope <ArrowRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
              <Button asChild variant="outline" className="rounded-full border-border text-white hover:bg-white/5">
                <a href="/audit">Free Digital Audit</a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Pricing Cards Section */}
      <PricingSection />

      {/* Custom Scope CTA */}
      <section className="py-20 border-t border-border bg-[#05131f]">
        <div className="mx-auto max-w-[1400px] px-6 lg:px-12 text-center">
          <div className="mx-auto max-w-2xl">
            <h2 className="text-3xl font-bold text-white sm:text-4xl">Need a Custom Module?</h2>
            <p className="mt-4 text-[#b5d2e0] text-sm sm:text-base leading-relaxed">
              Use our interactive Scope Calculator to select specific features like WhatsApp cloud ordering, Google Maps 5-km optimization, or in-store tablet kiosks.
            </p>
            <div className="mt-8">
              <Button asChild size="lg" className="rounded-full bg-[#ffa24c] px-8 py-6 font-semibold text-[#0d2942] hover:bg-[#ffb36d]">
                <a href="/calculator">
                  Launch Scope Calculator <ArrowRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <FooterSection />
    </div>
  );
}

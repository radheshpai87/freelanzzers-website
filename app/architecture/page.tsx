import { Metadata } from "next";
import { Navigation } from "@/components/landing/navigation";
import { FeaturesSection } from "@/components/landing/features-section";
import { FooterSection } from "@/components/landing/footer-section";
import { Button } from "@/components/ui/button";
import { ArrowRight, Layers, MapPin, MessageSquare, QrCode, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Commercial Architecture • FreeLanZZers",
  description: "Explore the Three Commercial Engines: Local Discovery, Direct Conversion, and Repeat Retention for modern regional businesses.",
};

export default function ArchitecturePage() {
  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <Navigation />
      
      {/* Hero Header */}
      <section className="relative isolate pt-32 pb-16 border-b border-border bg-[#071a2b]">
        <div className="mx-auto max-w-[1400px] px-6 lg:px-12">
          <div className="max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-[#0d2942]/60 px-4 py-1.5 font-mono text-xs uppercase tracking-widest text-primary">
              <Layers className="h-3.5 w-3.5" />
              <span>Full Triad System Architecture</span>
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-6xl md:text-7xl">
              Three Engines. <br />
              <span className="text-primary">Zero Aggregator Friction.</span>
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-[#b5d2e0]">
              Instead of passive digital business cards, FreeLanZZers deploys an end-to-end commercial operating system tailored specifically for businesses without an in-house engineering team.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Button asChild className="rounded-full bg-[#ffa24c] px-6 py-5 font-semibold text-[#0d2942] hover:bg-[#ffb36d]">
                <a href="/calculator">
                  Estimate Your Scope <ArrowRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
              <Button asChild variant="outline" className="rounded-full border-border text-white hover:bg-white/5">
                <a href="/pricing">View Pricing Tiers</a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Triad Breakdown Cards */}
      <section className="py-20 border-b border-border bg-background">
        <div className="mx-auto max-w-[1400px] px-6 lg:px-12">
          <div className="grid gap-8 md:grid-cols-3">
            <div className="rounded-2xl border border-border bg-[#071a2b] p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0d2942] border border-primary/30 text-primary">
                <MapPin className="h-6 w-6" />
              </div>
              <h2 className="mt-6 text-2xl font-bold text-white">1. Discovery Engine</h2>
              <p className="mt-3 text-sm text-[#b5d2e0] leading-relaxed">
                Dominates the 5-km Google Maps pack with optimized local SEO, structured schema tags, and fast mobile storefronts so nearby customers find you before your competitors.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-[#071a2b] p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0d2942] border border-[#ffa24c]/30 text-[#ffa24c]">
                <QrCode className="h-6 w-6" />
              </div>
              <h2 className="mt-6 text-2xl font-bold text-white">2. Conversion Engine</h2>
              <p className="mt-3 text-sm text-[#b5d2e0] leading-relaxed">
                Direct in-store QR code menus and automated WhatsApp Cloud bots that route inquiries into orders without paying 20-30% middleman fees.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-[#071a2b] p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0d2942] border border-primary/30 text-primary">
                <MessageSquare className="h-6 w-6" />
              </div>
              <h2 className="mt-6 text-2xl font-bold text-white">3. Retention Engine</h2>
              <p className="mt-3 text-sm text-[#b5d2e0] leading-relaxed">
                Automated customer re-engagement, broadcast reminders, and repeat incentives delivered straight to WhatsApp where open rates consistently exceed 90%.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Interactive Features Section */}
      <FeaturesSection />

      <FooterSection />
    </div>
  );
}

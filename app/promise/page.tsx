import { Metadata } from "next";
import { Navigation } from "@/components/landing/navigation";
import { CommercialPromiseSection } from "@/components/landing/commercial-promise-section";
import { FooterSection } from "@/components/landing/footer-section";
import { Button } from "@/components/ui/button";
import { ArrowRight, ShieldCheck, CheckCircle2, TrendingUp, Users, HeartHandshake } from "lucide-react";

export const metadata: Metadata = {
  title: "Commercial Promise & Guarantees • FreeLanZZers",
  description: "Learn about the FreeLanZZers 10-Transaction Delivery Lock Guarantee, 0% Aggregator Commission, and student engineer quality assurance.",
};

export default function PromisePage() {
  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <Navigation />

      {/* Header Banner */}
      <section className="relative isolate pt-32 pb-16 border-b border-border bg-[#071a2b]">
        <div className="mx-auto max-w-[1400px] px-6 lg:px-12">
          <div className="max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-[#0d2942]/60 px-4 py-1.5 font-mono text-xs uppercase tracking-widest text-primary">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Milestone-Guaranteed Delivery</span>
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-6xl md:text-7xl">
              We Don&apos;t Get Paid <br />
              <span className="text-[#ffa24c]">Until Your System Works.</span>
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-[#b5d2e0]">
              Most web agencies take payment and disappear. FreeLanZZers is built on performance accountability: 50% upfront to start, and the remaining 50% only after your system registers 10 verified live customer transactions.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Button asChild className="rounded-full bg-[#ffa24c] px-6 py-5 font-semibold text-[#0d2942] hover:bg-[#ffb36d]">
                <a href="/pricing">
                  Choose Your Tier <ArrowRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
              <Button asChild variant="outline" className="rounded-full border-border text-white hover:bg-white/5">
                <a href="/audit">Run Free Digital Audit</a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Three Pillars */}
      <section className="py-20 border-b border-border bg-background">
        <div className="mx-auto max-w-[1400px] px-6 lg:px-12">
          <div className="grid gap-8 md:grid-cols-3">
            <div className="rounded-2xl border border-border bg-[#071a2b] p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0d2942] border border-primary/30 text-primary">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h2 className="mt-6 text-2xl font-bold text-white">10-Transaction Lock</h2>
              <p className="mt-3 text-sm text-[#b5d2e0] leading-relaxed">
                You pay 50% to initiate the project. The final 50% is due only when 10 real customers scan your QR, order through your WhatsApp bot, or complete a transaction through your direct storefront.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-[#071a2b] p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0d2942] border border-[#ffa24c]/30 text-[#ffa24c]">
                <TrendingUp className="h-6 w-6" />
              </div>
              <h2 className="mt-6 text-2xl font-bold text-white">0% Commission Cut</h2>
              <p className="mt-3 text-sm text-[#b5d2e0] leading-relaxed">
                Third-party aggregators extract 20% to 30% from every single sale. FreeLanZZers connects your business directly to UPI QR codes and WhatsApp, meaning 100% of revenue stays in your bank account.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-[#071a2b] p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0d2942] border border-primary/30 text-primary">
                <Users className="h-6 w-6" />
              </div>
              <h2 className="mt-6 text-2xl font-bold text-white">Student Talent + QA</h2>
              <p className="mt-3 text-sm text-[#b5d2e0] leading-relaxed">
                Solutions are engineered by vetted emerging student developers from regional tech campuses and supervised by central technical architects to ensure clean, battle-tested code.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Commercial Promise Section */}
      <CommercialPromiseSection />

      <FooterSection />
    </div>
  );
}

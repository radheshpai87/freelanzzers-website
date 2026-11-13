"use client";

import { useState } from "react";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { Button } from "@/components/ui/button";
import { 
  Check, 
  Clock, 
  ShieldCheck, 
  TrendingUp, 
  ArrowRight, 
  ReceiptIndianRupee 
} from "lucide-react";

interface FeatureOption {
  id: string;
  name: string;
  minPrice: number;
  maxPrice: number;
  days: number;
  impact: string;
  category: string;
}

const featureOptions: FeatureOption[] = [
  {
    id: "website",
    name: "Modern Next.js Website & Mobile Storefront",
    minPrice: 12000,
    maxPrice: 18000,
    days: 7,
    impact: "+40% local credibility & search traffic",
    category: "Foundation",
  },
  {
    id: "whatsapp",
    name: "WhatsApp Cloud Order Bot & Instant Inquiries",
    minPrice: 15000,
    maxPrice: 25000,
    days: 6,
    impact: "Recovers 85% of missed call & social inquiries",
    category: "Conversion",
  },
  {
    id: "catalog",
    name: "Interactive QR Catalog & Zero-Print Menus",
    minPrice: 8000,
    maxPrice: 14000,
    days: 4,
    impact: "Saves ₹6,000/quarter on menu reprint costs",
    category: "Storefront",
  },
  {
    id: "ordering",
    name: "Direct Online Ordering & UPI Flow (0% Fee)",
    minPrice: 25000,
    maxPrice: 40000,
    days: 10,
    impact: "Reclaims 20-30% aggregator commission margin",
    category: "Commerce",
  },
  {
    id: "dashboard",
    name: "Centralized Sales, Order & Inventory Dashboard",
    minPrice: 30000,
    maxPrice: 50000,
    days: 12,
    impact: "Eliminates ~14 hours of manual ledger bookkeeping",
    category: "Operations",
  },
  {
    id: "ai",
    name: "AI Business Assistant & Local Query Resolution",
    minPrice: 20000,
    maxPrice: 35000,
    days: 8,
    impact: "24/7 automated resolution in local language",
    category: "Automation",
  },
  {
    id: "seo",
    name: "Google Maps 5-km Pack & Catchment SEO",
    minPrice: 10000,
    maxPrice: 15000,
    days: 5,
    impact: "Ranks in top 3 Google local pack for nearby searches",
    category: "Visibility",
  },
];

export default function CalculatorPage() {
  const [selectedIds, setSelectedIds] = useState<string[]>(["website", "whatsapp"]);
  const [isBooked, setIsBooked] = useState(false);
  const [contactInfo, setContactInfo] = useState("");

  const toggleFeature = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedFeatures = featureOptions.filter((f) => selectedIds.includes(f.id));

  const totalMin = selectedFeatures.reduce((acc, f) => acc + f.minPrice, 0);
  const totalMax = selectedFeatures.reduce((acc, f) => acc + f.maxPrice, 0);
  const maxDays = selectedFeatures.length > 0 ? Math.max(...selectedFeatures.map((f) => f.days)) + Math.floor(selectedFeatures.length * 1.5) : 0;
  const advanceMin = Math.round(totalMin * 0.5);
  const finalMin = totalMin - advanceMin;

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactInfo.trim()) return;
    setIsBooked(true);
  };

  return (
    <main className="min-h-screen bg-background text-foreground">
      <Navigation />

      <section className="relative pt-36 pb-24 px-6 lg:px-12 border-b border-border">
        <div className="mx-auto max-w-[1400px]">
          {/* Eyebrow */}
          <div className="mb-4 inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
            <ReceiptIndianRupee className="h-3.5 w-3.5 text-[#f58a24]" />
            Scope &amp; ROI Calculator • Unit Economics
          </div>

          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-foreground max-w-3xl">
            Configure your commercial system scope.
          </h1>
          <p className="mt-4 text-base sm:text-lg text-muted-foreground max-w-2xl">
            Select the modules you actually need. Review live estimates for development timelines, investment tiers, and our 10-transaction delivery guarantee.
          </p>

          <div className="mt-12 grid gap-10 lg:grid-cols-[1.1fr_.9fr]">
            {/* Feature Checkboxes */}
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2 font-mono text-xs uppercase text-muted-foreground">
                <span>Select Components</span>
                <span>{selectedIds.length} of {featureOptions.length} Selected</span>
              </div>

              {featureOptions.map((feature) => {
                const isChecked = selectedIds.includes(feature.id);
                return (
                  <div
                    key={feature.id}
                    onClick={() => toggleFeature(feature.id)}
                    className={`group flex items-start justify-between gap-4 rounded-2xl border p-4 sm:p-5 transition-all cursor-pointer ${
                      isChecked
                        ? "border-primary bg-primary/5 shadow-sm"
                        : "border-border bg-card hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                          isChecked
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-muted-foreground/40 bg-background group-hover:border-primary"
                        }`}
                      >
                        {isChecked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                            {feature.name}
                          </span>
                          <span className="hidden sm:inline-block rounded bg-muted px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                            {feature.category}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground flex items-center gap-1.5">
                          <TrendingUp className="h-3 w-3 text-emerald-500 shrink-0" />
                          <span>{feature.impact}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono text-xs font-bold text-foreground">
                        ₹{(feature.minPrice / 1000).toFixed(0)}k–₹{(feature.maxPrice / 1000).toFixed(0)}k
                      </div>
                      <div className="font-mono text-[10px] text-muted-foreground mt-0.5">
                        ~{feature.days} days
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Scope Summary Card */}
            <div className="flex flex-col justify-between rounded-3xl border border-primary/20 bg-card p-6 sm:p-8 shadow-2xl">
              <div>
                <div className="flex items-center justify-between border-b border-border pb-5 mb-6">
                  <div>
                    <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                      Configured Scope
                    </div>
                    <h3 className="text-xl font-bold text-foreground mt-0.5">
                      {selectedIds.length === 0 ? "No Modules Selected" : `${selectedIds.length} Modules Included`}
                    </h3>
                  </div>
                  <div className="rounded-full bg-emerald-500/10 px-3 py-1 font-mono text-xs font-semibold text-emerald-500 border border-emerald-500/20 flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Central QA Checked
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="rounded-2xl border border-border bg-background p-4">
                    <div className="flex items-center gap-2 text-xs font-mono uppercase text-muted-foreground">
                      <ReceiptIndianRupee className="h-3.5 w-3.5 text-primary" />
                      Investment Band
                    </div>
                    <div className="mt-2 font-mono text-2xl sm:text-3xl font-extrabold text-foreground">
                      {selectedIds.length === 0 ? "₹0" : `₹${totalMin.toLocaleString()}–₹${totalMax.toLocaleString()}`}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border bg-background p-4">
                    <div className="flex items-center gap-2 text-xs font-mono uppercase text-muted-foreground">
                      <Clock className="h-3.5 w-3.5 text-[#f58a24]" />
                      Estimated Delivery
                    </div>
                    <div className="mt-2 font-mono text-2xl sm:text-3xl font-extrabold text-foreground">
                      {selectedIds.length === 0 ? "0 days" : `${maxDays} Days`}
                    </div>
                  </div>
                </div>

                {/* 10-Transaction Guarantee Box */}
                <div className="rounded-2xl border border-[#ffa24c]/40 bg-[#ffa24c]/5 p-5 mb-6">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#ffa24c]">
                    <ShieldCheck className="h-4 w-4" />
                    FreeLanZZers 10-Transaction Guarantee
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    Pay 50% advance (≈ ₹{advanceMin.toLocaleString()}) to begin build. The remaining 50% (≈ ₹{finalMin.toLocaleString()}) is payable only after your installed system successfully records 10 verified live customer transactions.
                  </p>
                </div>

                <div className="space-y-2 border-t border-border pt-4 text-xs font-mono">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Student Developer Assignment:</span>
                    <span className="text-foreground font-semibold">Matched &amp; Supervised</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Code Quality Review:</span>
                    <span className="text-foreground font-semibold">Central Tech Lead QA</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Source Code &amp; IP:</span>
                    <span className="text-emerald-500 font-semibold">100% Business Owned</span>
                  </div>
                </div>
              </div>

              <div className="mt-8 border-t border-border pt-6">
                {isBooked ? (
                  <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-center font-mono text-xs text-emerald-600 dark:text-emerald-400">
                    Scope locked! A FreeLanZZers tech lead will contact you on {contactInfo} to review technical specifications.
                  </div>
                ) : (
                  <form onSubmit={handleBook} className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Enter Phone or Email to Lock Scope..."
                      value={contactInfo}
                      onChange={(e) => setContactInfo(e.target.value)}
                      className="flex-1 rounded-2xl border border-border bg-background px-4 py-3.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none font-mono"
                    />
                    <Button
                      type="submit"
                      disabled={selectedIds.length === 0}
                      className="rounded-2xl bg-[#ffa24c] px-6 py-3.5 text-xs font-bold text-[#0d2942] hover:bg-[#ffb36d] transition-all shadow-[0_0_16px_rgba(255,162,76,0.3)] shrink-0"
                    >
                      Lock Proposal <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                    </Button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <FooterSection />
    </main>
  );
}

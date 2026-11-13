"use client";

import { useState } from "react";
import { Navigation } from "@/components/landing/navigation";
import { FooterSection } from "@/components/landing/footer-section";
import { Button } from "@/components/ui/button";
import { 
  Building2, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  ArrowRight,
  UtensilsCrossed,
  Scissors,
  ShoppingBag,
  Stethoscope,
  Dumbbell,
  Wrench,
  ShieldCheck
} from "lucide-react";

const categories = [
  { id: "cafe", name: "Cafe & Restaurant", icon: UtensilsCrossed },
  { id: "salon", name: "Salon & Spa", icon: Scissors },
  { id: "retail", name: "Retail Store", icon: ShoppingBag },
  { id: "clinic", name: "Clinic & Healthcare", icon: Stethoscope },
  { id: "gym", name: "Gym & Fitness", icon: Dumbbell },
  { id: "service", name: "Local Service", icon: Wrench },
];

export default function AuditPage() {
  const [selectedCategory, setSelectedCategory] = useState("cafe");
  const [businessName, setBusinessName] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [isScanned, setIsScanned] = useState(false);
  const [phoneSubmitted, setPhoneSubmitted] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState("");

  const handleScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) return;
    setIsScanning(true);
    setTimeout(() => {
      setIsScanning(false);
      setIsScanned(true);
    }, 700);
  };

  return (
    <main className="min-h-screen bg-background text-foreground">
      <Navigation />

      <section className="relative pt-36 pb-24 px-6 lg:px-12 border-b border-border">
        <div className="mx-auto max-w-[1200px]">
          {/* Eyebrow */}
          <div className="mb-4 inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-[#f58a24]" />
            Free Business Digital Audit • Mangaluru &amp; Kannur
          </div>

          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-foreground max-w-3xl">
            Audit your local business presence in 60 seconds.
          </h1>
          <p className="mt-4 text-base sm:text-lg text-muted-foreground max-w-2xl">
            See where you are losing customer discovery on Google Maps, dropping orders on WhatsApp, or surrendering margin to delivery aggregators.
          </p>

          {/* Audit Form Container */}
          <div className="mt-12 rounded-3xl border border-border bg-card p-6 sm:p-10 shadow-2xl">
            {/* Step 1: Industry */}
            <div className="mb-6">
              <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground mb-3">
                1. Select Industry Discipline
              </label>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.id);
                        setIsScanned(false);
                      }}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
                        selectedCategory === cat.id
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-background text-muted-foreground hover:bg-muted border border-border"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Name Input */}
            <form onSubmit={handleScan} className="flex flex-col sm:flex-row gap-3 mb-8">
              <div className="relative flex-1">
                <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Enter business name (e.g. Coastal Roastery, City Dental)..."
                  className="w-full rounded-2xl border border-border bg-background pl-11 pr-4 py-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                />
              </div>
              <Button
                type="submit"
                disabled={isScanning}
                className="rounded-2xl bg-[#ffa24c] px-7 py-3.5 text-sm font-semibold text-[#0d2942] hover:bg-[#ffb36d] shadow-[0_0_20px_rgba(255,162,76,0.3)] transition-all shrink-0"
              >
                {isScanning ? "Scanning Digital Footprint..." : "Generate Diagnostic"}
              </Button>
            </form>

            {/* Diagnostic Results */}
            {isScanned ? (
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6 sm:p-8 animate-in fade-in duration-300">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-5 mb-6">
                  <div>
                    <div className="text-xs font-mono uppercase text-muted-foreground tracking-wider">
                      Preliminary Audit For
                    </div>
                    <h3 className="text-xl font-bold text-foreground mt-0.5">{businessName}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono uppercase text-muted-foreground">Readiness:</span>
                    <span className="font-mono text-sm font-bold text-[#f58a24] bg-background px-3 py-1 rounded-full border border-border">
                      52 / 100
                    </span>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 mb-8">
                  <div className="flex items-start gap-3 rounded-xl border border-border bg-background p-3.5">
                    <AlertTriangle className="h-4 w-4 text-[#f58a24] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold text-foreground">Google 5-km Maps Visibility</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">Missing structured catalog and review automation triggers.</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 rounded-xl border border-border bg-background p-3.5">
                    <AlertTriangle className="h-4 w-4 text-[#f58a24] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold text-foreground">WhatsApp Instant Order Bot</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">Inquiries handled manually; customers drop off during busy periods.</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 rounded-xl border border-border bg-background p-3.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold text-foreground">Direct Commission-Free UPI</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">Eligible for direct payment deep-links to save 20-30% aggregator cut.</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 rounded-xl border border-border bg-background p-3.5">
                    <AlertTriangle className="h-4 w-4 text-[#f58a24] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold text-foreground">Digital Counter QR Experience</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">Static physical printed materials require costly periodic reprints.</div>
                    </div>
                  </div>
                </div>

                {phoneSubmitted ? (
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-center text-xs font-mono text-emerald-600 dark:text-emerald-400">
                    Full customized PDF audit report dispatched to {phoneNumber}! A local scout will connect with you.
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                    <input
                      type="tel"
                      required
                      placeholder="Enter WhatsApp or Phone for Complete PDF Report..."
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      className="w-full sm:flex-1 rounded-xl border border-border bg-background px-4 py-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary font-mono"
                    />
                    <Button
                      onClick={() => {
                        if (phoneNumber.trim()) setPhoneSubmitted(true);
                      }}
                      className="w-full sm:w-auto rounded-xl bg-primary text-primary-foreground font-semibold text-xs px-5 py-3 hover:bg-primary/90"
                    >
                      Receive Detailed PDF Audit (Free)
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-background/50 p-8 text-center text-muted-foreground text-xs font-mono">
                Type your business name above to generate your instant digital gap diagnostic.
              </div>
            )}
          </div>
        </div>
      </section>

      <FooterSection />
    </main>
  );
}

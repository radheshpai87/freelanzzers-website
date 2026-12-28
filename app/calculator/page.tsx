import { Suspense } from "react";
import { FooterSection } from "@/components/landing/footer-section";
import { Navigation } from "@/components/landing/navigation";
import { BillBuilder } from "@/components/site/bill-builder";
import { BillFromLink } from "@/components/site/bill-from-link";
import { seo } from "@/lib/seo";

export const metadata = seo({ title: "Price calculator for shops & clinics | FreeLanZZers", path: "/calculator", image: "calculator", description: "Pick billing, restaurant, clinic, website or SEO, add what you need and see the exact start-up and monthly price in rupees before you talk to anyone." });

export default function CalculatorPage() {
  return (
    <main className="min-h-screen overflow-x-clip">
      <Navigation />
      <section className="wrap pb-28 pt-32 lg:pt-36">
        <h1 className="big">Build your bill.</h1>
        <p className="mb-14 mt-5 max-w-xl text-lg text-muted-foreground">Know what you need? Pick it and add extras. The price you see is the brochure price, worked out for your first year.</p>
        <Suspense fallback={<BillBuilder first="pos" />}><BillFromLink /></Suspense>
      </section>
      <FooterSection />
    </main>
  );
}

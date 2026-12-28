import { FooterSection } from "@/components/landing/footer-section";
import { Navigation } from "@/components/landing/navigation";
import { BillBuilder } from "@/components/site/bill-builder";
import { findService } from "@/lib/catalog";
import { seo } from "@/lib/seo";

export const metadata = seo({ title: "Price calculator for shops & clinics | FreeLanZZers", path: "/calculator", image: "calculator", description: "Pick billing, restaurant, clinic, website or SEO, add what you need and see the exact start-up and monthly price in rupees before you talk to anyone." });

export default async function CalculatorPage({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const first = findService(String((await searchParams).for ?? ""))?.slug ?? "pos";
  return (
    <main className="min-h-screen overflow-x-clip">
      <Navigation />
      <section className="wrap pb-28 pt-32 lg:pt-36">
        <h1 className="big">Build your bill.</h1>
        <p className="mb-14 mt-5 max-w-xl text-lg text-muted-foreground">Know what you need? Pick it and add extras. The price you see is the brochure price, worked out for your first year.</p>
        <BillBuilder key={first} first={first} />
      </section>
      <FooterSection />
    </main>
  );
}

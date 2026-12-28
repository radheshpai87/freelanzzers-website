import { FooterSection } from "@/components/landing/footer-section";
import { Navigation } from "@/components/landing/navigation";
import { Audit } from "@/components/site/audit";
import { seo } from "@/lib/seo";

export const metadata = seo({ title: "Free digital audit for your shop | FreeLanZZers", path: "/audit", image: "audit", description: "Answer eight quick questions and see what your shop, restaurant or clinic is missing online and at the counter. Free, with nothing to pay until you agree." });

export default function AuditPage() {
  return (
    <main className="min-h-screen overflow-x-clip">
      <Navigation />
      <section className="wrap pb-28 pt-32 lg:pt-36">
        <h1 className="big">How open is<br />your business?</h1>
        <p className="mb-14 mt-5 max-w-xl text-lg text-muted-foreground">Eight yes-or-no questions. You see the result here, without giving us your number.</p>
        <Audit />
      </section>
      <FooterSection />
    </main>
  );
}

import { FooterSection } from "@/components/landing/footer-section";
import { Navigation } from "@/components/landing/navigation";
import { Audit } from "@/components/site/audit";
import { seo } from "@/lib/seo";

export const metadata = seo({ title: "Free AI consultation for your business | FreeLanZZers", path: "/audit", image: "audit", description: "Answer eight quick questions, see what is holding your shop, restaurant or clinic back, then talk to us for free. Nothing to pay until you agree." });

export default function AuditPage() {
  return (
    <main className="min-h-screen overflow-x-clip">
      <Navigation />
      <section className="wrap pb-28 pt-32 lg:pt-36">
        <h1 className="big">What slows<br />you down?</h1>
        <p className="mb-14 mt-5 max-w-xl text-lg text-muted-foreground">Your free consultation starts here: eight yes-or-no questions. You see the result without giving us your number.</p>
        <Audit />
      </section>
      <FooterSection />
    </main>
  );
}

import { FooterSection } from "@/components/landing/footer-section";
import { Navigation } from "@/components/landing/navigation";
import { JoinPanels } from "@/components/site/join-panels";
import { TIERS } from "@/lib/rules";
import { seo } from "@/lib/seo";

export const metadata = seo({ title: "Join us as a scout or developer | FreeLanZZers", path: "/join", image: "scout", description: `Introduce local businesses and earn ${TIERS[0].commission} to ${TIERS[2].commission}%, or build solutions for them and see the pay before you take the work.` });

export default function JoinPage() {
  return (
    <>
      <Navigation />
      <main>
        <h1 className="sr-only">Join us</h1>
        <JoinPanels page />
      </main>
      <FooterSection />
    </>
  );
}

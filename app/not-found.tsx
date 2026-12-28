import Link from "next/link";
import { Navigation } from "@/components/landing/navigation";

export const metadata = { title: "Page not found | FreeLanZZers", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[var(--sky)] px-6 text-center">
      <Navigation />
      <div className="relative z-10 pb-[28vh]"><h1 className="text-[clamp(3rem,9vw,8rem)] font-medium leading-[.9] tracking-[-.06em]">Lost at sea.</h1><p className="mt-5 text-lg">That page is not here.</p><Link href="/" className="cta mt-7">Back to shore</Link></div>
      <div className="absolute inset-x-0 bottom-0 h-[30vh] bg-[var(--sea)]" aria-hidden="true"><img src="/coast/boat.webp" alt="" width={757} height={432} className="ride-in absolute bottom-[45%] left-[38%] w-64 max-w-[50vw]" /></div>
    </main>
  );
}

import { FooterSection } from "@/components/landing/footer-section";
import { Navigation } from "@/components/landing/navigation";
import { seo } from "@/lib/seo";
import { CONTACT } from "@/lib/site";

export const metadata = seo({ title: "Privacy | FreeLanZZers", path: "/privacy", description: "What FreeLanZZers keeps about clients, scouts and developers, why we keep it, who else sees it and how to have it deleted." });

const PARTS: [string, string[]][] = [
  ["If you ask us for a quote", ["We keep your name, business, place, phone number or email, and what you told us you need. We use it to reply, prepare your quote and do the work.", "A scout may give us your number. We ask them to get your permission first."]],
  ["If you become a client", ["We also keep your bills, payment references and questions. We never see your card or UPI PIN.", "If you write to our WhatsApp number, we keep your message with your project so we can answer it. Reply STOP and we send nothing more there."]],
  ["If you join as a scout", ["We keep your name, email, mobile number, the businesses you introduce, your UPI ID and your payouts."]],
  ["If you apply as a developer", ["We keep your name, email, mobile number, skills and resume.", "With your permission we read your public GitHub profile and public projects: names, descriptions, languages, activity and the start of each readme. We do not ask for access to private code, and we do not keep the access GitHub gives us.", "Only our team can open your resume. Once you are approved, other approved developers see your name, GitHub, skills and best work.", "If we decline your application, we delete your resume and GitHub details straight away."]],
  ["If you sign in with Google or GitHub", ["We receive your name, email address and account number from them. Nothing else, and we cannot post or change anything."]],
  ["Who else handles it", ["Companies that run parts of our service: hosting, email, WhatsApp for messages, Razorpay for online payments, and AI services (Groq, NVIDIA, and Claude by Anthropic), which help us draft replies and sort applications. We remove phone numbers and email addresses before anything goes to them.", "NVIDIA may keep what it receives for a time and use it to improve its AI. Ask us if you do not want your project handled this way.", "We do not sell your details, and we do not show adverts."]],
  ["Cookies", ["One cookie keeps you signed in to a portal. Your browser also remembers whether you chose day or night colours. There are no advertising cookies."]],
  ["See it, change it, delete it", ["You can ask us for a copy of what we keep, to correct it, or to delete it. We may have to keep bills and payout records for as long as tax law requires."]],
];

export default function Privacy() {
  return (
    <>
      <Navigation />
      <main className="wrap pb-28 pt-40 lg:pt-52">
        <h1 className="big">Privacy</h1>
        <p className="mt-5 text-lg text-muted-foreground">Last changed 2 January 2027</p>
        <div className="mt-14 max-w-3xl space-y-12">
          {PARTS.map(([title, lines]) => <section key={title}><h2 className="text-2xl font-medium tracking-[-.03em]">{title}</h2>{lines.map((l) => <p key={l} className="mt-3 text-lg leading-relaxed text-foreground/85">{l}</p>)}</section>)}
          <section><h2 className="text-2xl font-medium tracking-[-.03em]">Contact</h2><p className="mt-3 text-lg leading-relaxed text-foreground/85">{CONTACT.email ? <>Write to <a href={`mailto:${CONTACT.email}`} className="text-link underline underline-offset-4">{CONTACT.email}</a>.</> : "Use the form on our free audit page, or write to the person you already talk to."}</p></section>
        </div>
      </main>
      <FooterSection />
    </>
  );
}

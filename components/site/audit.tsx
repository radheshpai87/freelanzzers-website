"use client";

import Link from "next/link";
import { useState } from "react";
import { EnquiryForm } from "@/components/site/enquiry-form";
import { findService, inr, type ServiceSlug } from "@/lib/catalog";
import { CATEGORIES } from "@/lib/site";

const COUNTER: Record<string, ServiceSlug> = { "Restaurant or cafe": "restaurant", "Supermarket or grocery": "supermarket", Clinic: "clinic" };

/** `fix` is the solution that answers a "no". "counter" means the billing system for that type of business. */
const QUESTIONS: { q: string; area: string; gap: string; fix: ServiceSlug | "counter" }[] = [
  { q: "Does your shop show up when you search its type on Google Maps nearby?", area: "Google Maps", gap: "People nearby are finding other shops first.", fix: "seo" },
  { q: "Are your timings, phone and photos on Google up to date?", area: "Google profile", gap: "Wrong or missing details send customers elsewhere.", fix: "seo" },
  { q: "Do you have a website that works well on a phone?", area: "Website", gap: "Customers who look you up have nowhere to land.", fix: "website" },
  { q: "Can customers see your menu, products or services with prices online?", area: "Catalogue", gap: "People have to call or visit just to know what you offer.", fix: "website" },
  { q: "Can customers order or book without calling you?", area: "Ordering and booking", gap: "Every missed call can be a missed sale.", fix: "counter" },
  { q: "Do you make bills on a system instead of by hand?", area: "Billing", gap: "Hand-written bills are slow and hard to check later.", fix: "counter" },
  { q: "Do you know today's sales and low stock without counting?", area: "Reports and stock", gap: "Shortages and leaks stay hidden until it is late.", fix: "counter" },
  { q: "Do you ask happy customers for a Google review?", area: "Reviews", gap: "Few reviews make a good shop look unknown.", fix: "seo" },
];

export function Audit() {
  const [category, setCategory] = useState("");
  const [answers, setAnswers] = useState<(boolean | null)[]>(QUESTIONS.map(() => null));
  const answered = answers.filter((a) => a !== null).length;
  const done = category && answered === QUESTIONS.length;
  const good = answers.filter(Boolean).length;

  const fixFor = (f: ServiceSlug | "counter") => (f === "counter" ? (COUNTER[category] ?? "pos") : f);
  const gaps = QUESTIONS.filter((_, i) => answers[i] === false);
  const byFix = new Map<ServiceSlug, typeof QUESTIONS>();
  for (const g of gaps) byFix.set(fixFor(g.fix), [...(byFix.get(fixFor(g.fix)) ?? []), g]);
  const plan = [...byFix].sort((a, b) => b[1].length - a[1].length);

  return (
    <div className="grid gap-14 lg:grid-cols-[1.1fr_.9fr]">
      <div>
        <label className="block text-lg font-medium">What kind of business is it?
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="field mt-2">
            <option value="" disabled>Choose one</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <ol className="mt-8">
          {QUESTIONS.map((item, i) => (
            <li key={item.q} className="flex flex-col gap-3 border-t border-border py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
              <span id={`q${i}`} className="text-lg leading-snug">{item.q}</span>
              <span role="radiogroup" aria-labelledby={`q${i}`} className="flex shrink-0 gap-2">
                {[true, false].map((v) => (
                  <label key={String(v)} className={`cursor-pointer rounded-full border px-5 py-2 text-[15px] transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-link ${answers[i] === v ? "border-link bg-link font-medium text-background" : "border-border bg-card hover:border-link"}`}>
                    <input type="radio" name={`q${i}`} className="sr-only" checked={answers[i] === v} onChange={() => setAnswers((a) => a.map((x, j) => (j === i ? v : x)))} />
                    {v ? "Yes" : "No"}
                  </label>
                ))}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="lg:sticky lg:top-24 lg:self-start" aria-live="polite">
        {!done ? (
          <div className="rounded-3xl border border-dashed border-border p-10">
            <p className="text-6xl font-medium tracking-tight tabular-nums">{answered}<span className="text-muted-foreground"> / {QUESTIONS.length}</span></p>
            <p className="mt-3 text-muted-foreground">{category ? "Answer all eight to see your result." : "Choose your type of business and answer all eight to see your result."}</p>
          </div>
        ) : (
          <div className="settle rounded-3xl bg-[#17334a] p-7 text-[#eaf4f8] sm:p-9 dark:border dark:border-border">
            <p className="text-4xl font-medium tracking-tight">{good} of {QUESTIONS.length} in place</p>
            {plan.length === 0 ? <p className="mt-3 text-[#b3c8d2]">You are in good shape. If you want a second pair of eyes, send us your details below.</p> : (
              <>
                <p className="mt-2 text-[#b3c8d2]">Fix these first, in this order.</p>
                <ol className="mt-6">
                  {plan.map(([slug, items]) => {
                    const s = findService(slug)!;
                    return (
                      <li key={slug} className="border-t border-[#3b7393]/60 py-5">
                        <Link href={`/services/${slug}`} className="text-xl font-medium underline decoration-[#8dbccb] underline-offset-4 hover:text-[#8dbccb]">{s.name}</Link>
                        <span className="ml-2 text-sm text-[#b3c8d2]">{inr(s.startup)} + {inr(s.monthly)} a month</span>
                        <ul className="mt-2 space-y-1 text-[15px] text-[#d3e5ee]">{items.map((g) => <li key={g.area}><strong className="font-medium">{g.area}.</strong> {g.gap}</li>)}</ul>
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
          </div>
        )}
        {done && (
          <div className="settle mt-8">
            <h2 className="text-2xl font-medium tracking-tight">Talk it through, free</h2>
            <p className="mb-5 mt-2 text-muted-foreground">A person from our team looks at your business and tells you what they would change.</p>
            <EnquiryForm source="audit" category={category} service={plan[0]?.[0]} button="Ask for a free consultation"
              details={`Audit: ${good} of ${QUESTIONS.length} in place.${gaps.length ? ` Missing: ${gaps.map((g) => g.area).join(", ")}.` : ""}`} />
          </div>
        )}
      </div>
    </div>
  );
}

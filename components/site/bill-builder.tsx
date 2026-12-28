"use client";

import { useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { Bill, type BillLine } from "@/components/site/bill";
import { EnquiryForm } from "@/components/site/enquiry-form";
import { inr, SERVICES, type ServiceSlug } from "@/lib/catalog";

export function BillBuilder({ first }: { first: ServiceSlug }) {
  const [picked, setPicked] = useState<ServiceSlug[]>([first]);
  const [extra, setExtra] = useState<Record<string, number>>({});
  const chosen = SERVICES.filter((s) => picked.includes(s.slug));

  const addOns = chosen.flatMap((s) => s.addOns.map((a) => ({ ...a, key: `${s.slug}:${a.id}`, from: s.name, n: extra[`${s.slug}:${a.id}`] ?? 0 }))).filter((a) => a.n);
  const once = chosen.reduce((n, s) => n + s.startup, 0) + addOns.filter((a) => a.per === "once").reduce((n, a) => n + a.price * a.n, 0);
  const monthly = chosen.reduce((n, s) => n + s.monthly, 0) + addOns.filter((a) => a.per === "month").reduce((n, a) => n + a.price * a.n, 0);
  const total = once + monthly * 12;
  const times = (n: number) => (n > 1 ? ` × ${n}` : "");
  const lines: BillLine[] = [
    ...chosen.map((s) => ({ label: s.name, note: `Start-up amount, then ${inr(s.monthly)} a month`, amount: s.startup })),
    ...addOns.map((a) => ({ label: `${a.name}${times(a.n)}`, note: a.per === "month" ? "a month" : "once", amount: a.price * a.n })),
    { label: "To start", note: "Start-up amounts and one-time items", amount: once },
    { label: "Every month", amount: monthly },
  ];
  const set = (key: string, n: number) => setExtra((e) => ({ ...e, [key]: Math.max(0, Math.min(20, n)) }));

  const details = [
    ...chosen.map((s) => `${s.name}: ${inr(s.startup)} + ${inr(s.monthly)} a month`),
    ...addOns.map((a) => `${a.from}, ${a.name}${times(a.n)}: ${inr(a.price * a.n)} ${a.per === "month" ? "a month" : "once"}`),
    `First year: ${inr(total)} before GST`,
  ].join("\n");

  return (
    <div className="grid gap-14 lg:grid-cols-[1.35fr_.65fr]">
      <div>
        <h2 className="text-2xl font-medium tracking-tight">What do you need?</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {SERVICES.map((s) => {
            const on = picked.includes(s.slug);
            return (
              <button key={s.slug} type="button" aria-pressed={on} onClick={() => setPicked((p) => (on ? p.filter((x) => x !== s.slug) : [...p, s.slug]))}
                className={`flex cursor-pointer items-start gap-3.5 rounded-2xl border p-5 text-left transition-colors ${on ? "border-link bg-link/10" : "border-border bg-card hover:border-link/60"}`}>
                <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border ${on ? "border-link bg-link text-background" : "border-muted-foreground/60"}`}>{on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
                <span><span className="block text-lg font-medium leading-tight">{s.name}</span><span className="mt-1 block text-sm text-muted-foreground">{inr(s.startup)} + {inr(s.monthly)} a month</span></span>
              </button>
            );
          })}
        </div>

        {chosen.map((s) => (
          <fieldset key={s.slug} className="settle mt-10">
            <legend className="text-2xl font-medium tracking-tight">Extras for {s.name}</legend>
            {s.addOns.map((a) => {
              const key = `${s.slug}:${a.id}`;
              const n = extra[key] ?? 0;
              return (
                <div key={key} className="flex items-center justify-between gap-4 border-b border-border py-3.5">
                  <span>{a.name}<span className="block text-sm text-muted-foreground">{inr(a.price)} {a.per === "month" ? "a month" : "once"}</span></span>
                  {a.many ? (
                    <span className="flex shrink-0 items-center gap-1">
                      <button type="button" aria-label={`Fewer: ${a.name}`} disabled={!n} onClick={() => set(key, n - 1)} className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-border hover:border-link disabled:opacity-40"><Minus className="h-4 w-4" /></button>
                      <span className="w-8 text-center tabular-nums" aria-live="polite">{n}</span>
                      <button type="button" aria-label={`More: ${a.name}`} onClick={() => set(key, n + 1)} className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-border hover:border-link"><Plus className="h-4 w-4" /></button>
                    </span>
                  ) : (
                    <button type="button" role="switch" aria-checked={n > 0} aria-label={a.name} onClick={() => set(key, n ? 0 : 1)} className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors ${n ? "bg-link" : "bg-muted-foreground/40"}`}>
                      <span className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white transition-transform ${n ? "translate-x-5" : ""}`} />
                    </button>
                  )}
                </div>
              );
            })}
          </fieldset>
        ))}

        {chosen.length > 0 && (
          <div className="mt-14 border-t border-border pt-10">
            <h2 className="text-2xl font-medium tracking-tight">Send us this bill</h2>
            <p className="mb-6 mt-2 text-muted-foreground">We confirm it with you on a visit or a call. No payment now.</p>
            <EnquiryForm source="calculator" service={chosen[0].slug} details={details} button="Send my bill" />
          </div>
        )}
      </div>
      <div className="order-first lg:order-none">
        <div className="lg:sticky lg:top-24">
          {chosen.length ? (
            <Bill title="Your bill" lines={lines} total={{ label: "First year", note: `About ${inr(total / 365)} a day`, amount: total }} foot="Prices exclude GST. Pay half the start-up amount to begin and the rest after 10 live transactions." />
          ) : (
            <p className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">Choose at least one solution to print your bill.</p>
          )}
        </div>
      </div>
    </div>
  );
}

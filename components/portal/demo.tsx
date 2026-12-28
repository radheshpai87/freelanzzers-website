"use client";

/**
 * Both portals to play with, without an account. Everything lives in this browser tab:
 * nothing is sent to the server, so a visitor can never touch real leads, work or money.
 * The amounts come from the same rules as the real portals.
 */
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Empty, Field, Figure, Figures, Heading, Tag, Title } from "@/components/portal/ui";
import { Logo } from "@/components/site/logo";
import { ThemeButton } from "@/components/site/theme-button";
import { findService, inr, SERVICES, type ServiceSlug } from "@/lib/catalog";
import { commissionHalves, devPool, MIN_PAYOUT, split, tierFor, TIERS, withTds } from "@/lib/rules";

interface Money { label: string; amount: number }
interface Payout { net: number; tds: number; paid: boolean }

function useMoney(start: Money[], tds: number) {
  const [earned, setEarned] = useState(start);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [balance, setBalance] = useState(start.reduce((n, e) => n + e.amount, 0));
  return {
    earned, payouts, balance, tds,
    add: (label: string, amount: number) => { setEarned((e) => [{ label, amount }, ...e]); setBalance((b) => b + amount); },
    ask: () => { const p = withTds(balance, tds); setPayouts((x) => [{ net: p.net, tds: p.tds, paid: false }, ...x]); setBalance(0); },
    send: () => setPayouts((x) => x.map((p) => ({ ...p, paid: true }))),
  };
}
type Wallet = ReturnType<typeof useMoney>;

function Frame({ name, base, tabs, tab, setTab, steps, children }: { name: "Scout" | "Developer"; base: string; tabs: string[]; tab: string; setTab: (t: string) => void; steps: [string, boolean][]; children: ReactNode }) {
  const now = steps.findIndex(([, done]) => !done);
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="bg-[#17334a] px-5 py-5 text-[#edf2f3] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:py-7">
        <div className="mb-5 flex items-center justify-between lg:mb-9">
          <span className="flex items-center gap-2.5 text-lg font-semibold tracking-tight"><Logo onDark /> {name} demo</span>
          <Link href={`${base}/join`} className="text-sm underline underline-offset-4 lg:hidden">Join</Link>
        </div>
        <nav aria-label="Demo" className="-mx-1 flex gap-1 overflow-x-auto px-1 lg:flex-col">
          {tabs.map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} aria-current={t === tab ? "page" : undefined}
              className={`cursor-pointer whitespace-nowrap rounded-xl px-4 py-2.5 text-left text-[15px] transition-colors ${t === tab ? "bg-[#8dbccb] font-semibold text-[#071a2b]" : "text-[#b3c8d2] hover:bg-[#3b7393]/40 hover:text-white"}`}>{t}</button>
          ))}
        </nav>
        <div className="mt-auto hidden lg:block"><ThemeButton /></div>
      </aside>
      <main className="min-w-0 px-5 py-8 sm:px-10 lg:py-10">
        <div className="mx-auto max-w-5xl">
          <section aria-label="Things to try" className="mb-10 rounded-2xl bg-[#f3ecdd] px-6 py-5 text-[#17334a]">
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
              <p>{now < 0 ? <><strong className="font-semibold">That is the whole job.</strong> The real portal works the same way.</> : <>Made-up shops, real rates. Nothing here is saved or sent.</>}</p>
              <Link href={`${base}/join`} className="inline-flex items-center gap-2 rounded-full bg-[#17334a] px-5 py-2.5 text-sm font-medium text-[#f3ecdd] transition-colors hover:bg-[#2d6886]">Join for real <ArrowRight className="h-4 w-4" /></Link>
            </div>
            <ol className="mt-4 flex flex-wrap gap-x-7 gap-y-2 border-t border-dashed border-[#17334a]/35 pt-4 text-[15px]">
              {steps.map(([text, done], i) => (
                <li key={text} className={`flex items-center gap-2 ${done ? "text-[#17334a]/70" : i === now ? "font-semibold" : "text-[#17334a]/80"}`}>
                  <span className={`grid h-6 w-6 place-items-center rounded-full text-xs tabular-nums ${done ? "bg-[#17334a] text-[#f3ecdd]" : i === now ? "bg-[#e3b48a]" : "border border-[#17334a]/40"}`}>{done ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-label="Done" /> : i + 1}</span>{text}
                </li>
              ))}
            </ol>
          </section>
          {children}
        </div>
      </main>
    </div>
  );
}

const List = ({ children }: { children: ReactNode }) => <ul className="divide-y divide-border rounded-2xl border border-border bg-card">{children}</ul>;

function Earnings({ w }: { w: Wallet }) {
  const waiting = w.payouts.some((p) => !p.paid);
  return (
    <>
      <Title>Earnings</Title>
      <Figures>
        <Figure label="Your balance" value={inr(w.balance)} note={w.tds ? `${w.tds}% TDS comes off when it is paid` : undefined} />
        <Figure label="On its way" value={inr(w.payouts.filter((p) => !p.paid).reduce((n, p) => n + p.net, 0))} />
        <Figure label="Paid to you so far" value={inr(w.payouts.filter((p) => p.paid).reduce((n, p) => n + p.net, 0))} />
      </Figures>
      <div className="mt-7">
        {waiting ? <button type="button" className="cta" onClick={w.send}>Skip ahead: HQ sends it</button>
          : w.balance >= MIN_PAYOUT ? <button type="button" className="cta" onClick={w.ask}>Ask for my payout</button>
          : <p className="text-muted-foreground">You can ask for a payout from {inr(MIN_PAYOUT)}.</p>}
      </div>
      {w.payouts.length > 0 && (
        <>
          <Heading>Payouts</Heading>
          <List>{w.payouts.map((p, i) => <li key={w.payouts.length - i} className="flex items-center justify-between gap-3 px-6 py-4"><span><span className="text-lg font-medium tabular-nums">{inr(p.net)}</span>{p.tds > 0 && <span className="block text-sm text-muted-foreground">After {inr(p.tds)} TDS</span>}</span><Tag is={p.paid ? "paid" : "proposed"} text={p.paid ? "Paid to your UPI" : undefined} /></li>)}</List>
        </>
      )}
      <Heading>What you earned</Heading>
      <List>{w.earned.map((e, i) => <li key={w.earned.length - i} className="flex items-baseline justify-between gap-6 px-6 py-4"><span>{e.label}</span><span className="shrink-0 text-lg tabular-nums">{inr(e.amount)}</span></li>)}</List>
    </>
  );
}

/* Scouts --------------------------------------------------------------------- */

type Stage = "new" | "verified" | "quoted" | "won" | "live";
interface Lead { id: number; business: string; service: ServiceSlug; stage: Stage; percent?: number }
const NEXT: Record<Exclude<Stage, "live">, { to: Stage; button: string; says: string }> = {
  new: { to: "verified", button: "Skip ahead: we check it", says: "We are checking the details. This business is yours for 90 days." },
  verified: { to: "quoted", button: "Skip ahead: the quote is ready", says: "Checked. We are writing the quote." },
  quoted: { to: "won", button: "Skip ahead: they say yes and pay half", says: "The quote is with the owner. A short visit often closes it." },
  won: { to: "live", button: "Skip ahead: we hand over, they pay the rest", says: "We are building it. The first half of your commission is in your balance." },
};
const PAST = commissionHalves(10000, TIERS[0].commission);

export function ScoutDemo({ base }: { base: string }) {
  const [tab, setTab] = useState("Overview");
  const [leads, setLeads] = useState<Lead[]>([
    { id: 2, business: "Hill Road Cafe", service: "restaurant", stage: "quoted" },
    { id: 1, business: "Sunrise Bakery", service: "pos", stage: "live", percent: TIERS[0].commission },
  ]);
  const w = useMoney([{ label: "Sunrise Bakery, second half", amount: PAST[1] }, { label: "Sunrise Bakery, first half", amount: PAST[0] }], 2);
  const [logged, setLogged] = useState(false);
  const deals = leads.filter((l) => l.percent).length;
  const tier = tierFor(deals + 1);
  const next = TIERS.find((t) => t.from > deals + 1);
  const open = leads.filter((l) => l.stage !== "live");

  const move = (l: Lead) => {
    if (l.stage === "live") return;
    const to = NEXT[l.stage].to;
    const percent = l.percent ?? (to === "won" ? tier.commission : undefined);
    if (percent) {
      const [first, second] = commissionHalves(findService(l.service)!.startup, percent);
      w.add(`${l.business}, ${to === "won" ? "first" : "second"} half`, to === "won" ? first : second);
    }
    setLeads((x) => x.map((y) => (y.id === l.id ? { ...y, stage: to, percent } : y)));
  };
  const log = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setLeads((x) => [{ id: Date.now(), business: String(f.get("business")).trim() || "Your shop", service: f.get("service") as ServiceSlug, stage: "new" }, ...x]);
    setLogged(true);
    e.currentTarget.reset();
  };
  const cards = (items: Lead[]) => (
    <ul className="space-y-3">
      {items.map((l) => {
        const s = findService(l.service)!;
        const total = commissionHalves(s.startup, l.percent ?? tier.commission).reduce((a, b) => a + b);
        return (
          <li key={l.id} className="panel !py-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="text-xl font-medium tracking-tight">{l.business}</p><p className="mt-0.5 text-[15px] text-muted-foreground">{s.name}. {l.percent ? "Your commission" : "Worth"} {inr(total)}{l.percent ? "" : " to you"}, plus a share of the monthly bill.</p></div>
              <Tag is={l.stage} />
            </div>
            {l.stage !== "live" && <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4"><p className="max-w-md text-[15px]" aria-live="polite">{NEXT[l.stage].says}</p><button type="button" className="btn" onClick={() => move(l)}>{NEXT[l.stage].button}</button></div>}
          </li>
        );
      })}
    </ul>
  );

  return (
    <Frame name="Scout" base={base} tabs={["Overview", "My leads", "Earnings"]} tab={tab} setTab={setTab}
      steps={[["Log a business", logged], ["Follow it until they pay", deals > 1], ["Ask for your payout", w.payouts.length > 0]]}>
      {tab === "Overview" && (
        <>
          <Title side={<button type="button" className="cta" onClick={() => setTab("My leads")}>Log a business</button>}>Hello, scout</Title>
          <Figures>
            <Figure label="Your balance" value={inr(w.balance)} />
            <Figure label="Open leads" value={open.length} />
            <Figure label="Deals this quarter" value={deals} />
            <Figure label="Your next deal earns" value={`${tier.commission}%`} note={next ? `${next.commission}% from deal ${next.from} of the quarter` : "The highest rate"} />
          </Figures>
          <Heading>Open leads</Heading>
          {open.length ? cards(open) : <Empty>No open leads. Log another business.</Empty>}
        </>
      )}
      {tab === "My leads" && (
        <>
          <Title>My leads</Title>
          <form onSubmit={log} className="panel grid gap-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Business name"><input className="field" name="business" required maxLength={60} placeholder="Any made-up shop" /></Field>
            <Field label="What do they need?"><select className="field" name="service">{SERVICES.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select></Field>
            <button className="cta">Log it</button>
          </form>
          <Heading>All leads</Heading>
          {cards(leads)}
        </>
      )}
      {tab === "Earnings" && <Earnings w={w} />}
    </Frame>
  );
}

/* Developers ----------------------------------------------------------------- */

interface Job { id: number; shop: string; service: ServiceSlug; title: string; brief: string; skill: string; pay: number; days: number; stage: "open" | "doing" | "review" | "approved" }
const job = (id: number, shop: string, service: ServiceSlug, part: number, title: string, brief: string, skill: string, days: number, stage: Job["stage"] = "open"): Job =>
  ({ id, shop, service, title, brief, skill, days, stage, pay: split(devPool(findService(service)!.startup), [25, 45, 30])[part] });
const JOBS = [
  job(1, "a cafe", "restaurant", 0, "Set-up and branding", "Create the workspace from our template. Add the logo, colours and users.", "React", 3),
  job(2, "a clinic", "clinic", 1, "Data import and configuration", "Import patients and price list, set roles, and check totals against the clinic's own list.", "Node.js", 5),
  job(3, "a grocery", "supermarket", 2, "Full test and fixes", "Run every billing flow on a phone and a computer. Fix what fails.", "Testing", 3),
  job(4, "a salon", "website", 1, "Pages and booking form", "Build six pages from the approved design, with WhatsApp and booking buttons.", "Next.js", 5),
];
const DONE = job(5, "a bakery", "pos", 0, "Set-up and branding", "", "React", 3, "approved");
const CHECKS = ["Works on a phone and a computer", "Forms and buttons tested", "No passwords or keys in the code"];

export function DevDemo({ base }: { base: string }) {
  const [tab, setTab] = useState("Open work");
  const [jobs, setJobs] = useState<Job[]>([...JOBS, DONE]);
  const w = useMoney([{ label: `${DONE.title}, ${DONE.shop}`, amount: DONE.pay }], 0);
  const mine = jobs.filter((j) => j.stage === "doing" || j.stage === "review");
  const done = jobs.filter((j) => j.stage === "approved");
  const set = (id: number, stage: Job["stage"]) => setJobs((x) => x.map((j) => (j.id === id ? { ...j, stage } : j)));
  const busy = mine.filter((j) => j.stage === "doing").length >= 2;

  return (
    <Frame name="Developer" base={base} tabs={["Open work", "My work", "Earnings"]} tab={tab} setTab={setTab}
      steps={[["Take some work", mine.length > 0 || done.length > 1], ["Hand it in", mine.some((j) => j.stage === "review") || done.length > 1], ["Get it approved", done.length > 1], ["Ask for your payout", w.payouts.length > 0]]}>
      {tab === "Open work" && (
        <>
          <Title sub="The pay is shown before you take anything. You can have two going at a time.">Open work</Title>
          <ul className="grid gap-4 md:grid-cols-2">
            {jobs.filter((j) => j.stage === "open").map((j) => (
              <li key={j.id} className="panel flex flex-col">
                <div className="flex items-baseline justify-between gap-4"><p className="text-3xl font-medium tracking-tight tabular-nums">{inr(j.pay)}</p><p className="text-sm text-muted-foreground">{j.days} days</p></div>
                <p className="mt-4 text-xl font-medium tracking-tight">{j.title}</p>
                <p className="mt-1 text-[15px] text-muted-foreground">{findService(j.service)?.name} for {j.shop}. {j.skill}</p>
                <p className="mb-6 mt-3">{j.brief}</p>
                <button type="button" className="btn btn-main mt-auto self-start" disabled={busy} onClick={() => { set(j.id, "doing"); setTab("My work"); }}>{busy ? "Finish one first" : "Take this work"}</button>
              </li>
            ))}
          </ul>
        </>
      )}
      {tab === "My work" && (
        <>
          <Title>My work</Title>
          {mine.length === 0 ? <Empty>Nothing on your desk. Pick something from Open work.</Empty> : (
            <ul className="space-y-4">
              {mine.map((j) => (
                <li key={j.id} className="panel">
                  <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xl font-medium tracking-tight">{j.title}</p><p className="mt-0.5 text-[15px] text-muted-foreground">{findService(j.service)?.name} for {j.shop}. {inr(j.pay)}</p></div><Tag is={j.stage} /></div>
                  <p className="mt-4">{j.brief}</p>
                  {j.stage === "doing" ? (
                    <form className="mt-6 space-y-4 border-t border-border pt-6" onSubmit={(e) => { e.preventDefault(); set(j.id, "review"); }}>
                      <Field label="Link to your pull request or preview" hint="A sample is filled in for you"><input className="field" type="url" required defaultValue="https://example.com/pull/12" /></Field>
                      <fieldset className="grid gap-2 sm:grid-cols-2"><legend className="mb-2 text-sm font-medium">Tick each one when it is true</legend>{CHECKS.map((c) => <label key={c} className="flex gap-3 text-[15px]"><input type="checkbox" required className="mt-1 h-4 w-4 accent-[#3b7393]" />{c}</label>)}</fieldset>
                      <button className="btn btn-main">Hand in</button>
                    </form>
                  ) : (
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5"><p className="text-muted-foreground">Handed in. HQ is checking it.</p><button type="button" className="btn" onClick={() => { set(j.id, "approved"); w.add(`${j.title}, ${j.shop}`, j.pay); setTab("Earnings"); }}>Skip ahead: HQ approves it</button></div>
                  )}
                </li>
              ))}
            </ul>
          )}
          <Heading>Finished</Heading>
          <List>{done.map((j) => <li key={j.id} className="flex justify-between gap-4 px-6 py-4"><span>{j.title}<span className="block text-sm text-muted-foreground">{findService(j.service)?.name} for {j.shop}</span></span><span className="tabular-nums">{inr(j.pay)}</span></li>)}</List>
        </>
      )}
      {tab === "Earnings" && <Earnings w={w} />}
    </Frame>
  );
}

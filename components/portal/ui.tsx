import type { ReactNode } from "react";

const zone = { timeZone: "Asia/Kolkata" } as const;
export const day = (at: number) => new Date(at).toLocaleDateString("en-IN", { ...zone, day: "numeric", month: "short", year: "numeric" });
export const time = (at: number) => new Date(at).toLocaleString("en-IN", { ...zone, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export function ago(at: number) {
  const m = Math.floor((Date.now() - at) / 60_000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} days ago`;
}

export function Title({ children, side, sub }: { children: ReactNode; side?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-4xl font-medium tracking-[-.04em] sm:text-5xl">{children}</h1>{sub && <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{sub}</p>}</div>
      {side}
    </div>
  );
}
export const Heading = ({ children }: { children: ReactNode }) => <h2 className="mb-4 mt-12 text-2xl font-medium tracking-tight">{children}</h2>;
export const Empty = ({ children }: { children: ReactNode }) => <p className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-muted-foreground">{children}</p>;

const TONES = {
  go: "bg-[#8dbccb]/20 text-[#0d5876] dark:text-[#7fdcf0]", wait: "bg-[#f58a24]/20 text-[#8a4303] dark:text-[#ffc08a]", off: "bg-muted text-muted-foreground", bad: "bg-destructive/15 text-[#a32d33] dark:text-[#ff9a9a]",
};
const WORDS: Record<string, [string, keyof typeof TONES]> = {
  new: ["New", "wait"], verified: ["Checked", "go"], quoted: ["Quote ready", "go"], won: ["Won", "go"], lost: ["Closed", "off"],
  building: ["Building", "wait"], live: ["Live", "go"], cancelled: ["Cancelled", "bad"],
  open: ["Open", "off"], doing: ["In progress", "wait"], review: ["In review", "go"], changes: ["Needs changes", "bad"], approved: ["Approved", "go"],
  pending: ["Waiting for approval", "wait"], active: ["Active", "go"], paused: ["Paused", "off"], declined: ["Declined", "bad"],
  due: ["To pay", "wait"], checking: ["Being checked", "wait"], proposed: ["Being checked", "wait"], paid: ["Paid", "go"], done: ["Done", "go"], dismissed: ["Dismissed", "off"], failed: ["Failed", "bad"],
};
export function Tag({ is, text }: { is: string; text?: string }) {
  const [word, tone] = WORDS[is] ?? [is, "off"];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${TONES[tone]}`}>{text ?? word}</span>;
}

export function Figure({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return <div><dt className="text-[15px] text-muted-foreground">{label}</dt><dd className="mt-1 text-3xl font-medium tracking-tight tabular-nums">{value}</dd>{note && <dd className="mt-1 text-sm text-muted-foreground">{note}</dd>}</div>;
}
export const Figures = ({ children }: { children: ReactNode }) => <dl className="grid gap-x-8 gap-y-7 border-y border-border py-7 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">{children}</dl>;

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="block text-sm font-medium">{label}{hint && <span className="block font-normal text-muted-foreground">{hint}</span>}<span className="mt-1.5 block">{children}</span></label>;
}

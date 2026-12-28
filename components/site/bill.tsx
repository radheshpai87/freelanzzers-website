import { inr } from "@/lib/catalog";

export interface BillLine { label: string; amount: number; note?: string }

/** A printed shop bill. Give it a new `key` to print it again. */
export function Bill({ title, lines, total, foot, className = "" }: { title: string; lines: BillLine[]; total: BillLine; foot?: string; className?: string }) {
  return (
    <div className={`printing w-full drop-shadow-[0_18px_30px_rgba(7,26,43,.28)] ${className}`}>
      <div className="bill px-6 pb-9 pt-7 text-[13px] leading-snug">
        <p className="text-center text-sm font-bold">FreeLanZZers</p>
        <p className="mt-1 text-center text-[12px] text-[#17334a]/75">{title}</p>
        <dl className="mt-5 border-t border-dashed border-[#17334a]/40 pt-4">
          {lines.map((l) => (
            <div key={l.label} className="mb-3 flex items-baseline justify-between gap-4">
              <dt>
                {l.label}
                {l.note && <span className="block text-[11px] text-[#17334a]/70">{l.note}</span>}
              </dt>
              <dd className="shrink-0 tabular-nums">{inr(l.amount)}</dd>
            </div>
          ))}
          <div className="mt-4 flex items-baseline justify-between gap-4 border-y border-dashed border-[#17334a]/40 py-3 font-bold">
            <dt>
              {total.label}
              {total.note && <span className="block text-[11px] font-normal text-[#17334a]/70">{total.note}</span>}
            </dt>
            <dd className="shrink-0 text-xl tabular-nums">{inr(total.amount)}</dd>
          </div>
        </dl>
        {foot && <p className="mt-4 text-center text-[11px] text-[#17334a]/75">{foot}</p>}
      </div>
    </div>
  );
}

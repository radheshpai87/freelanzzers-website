import Link from "next/link";
import type { ReactNode } from "react";
import { clearNoticesAction, signOutAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { PortalNav } from "@/components/portal/nav";
import { Logo } from "@/components/site/logo";
import { ThemeButton } from "@/components/site/theme-button";
import { redirect } from "next/navigation";
import { portalBase } from "@/lib/server/auth";
import { hasGithub, notices, type User } from "@/lib/server/store";

const NAMES = { scout: "Scout", dev: "Developer", hq: "HQ" };

export async function Shell({ user, items, children }: { user: User; items: { name: string; path: string; badge?: number }[]; children: ReactNode }) {
  const base = await portalBase(user.role);
  if (user.role !== "hq" && !user.applied) redirect(`${base}/welcome`);
  const news = user.role === "hq" ? [] : notices(user.id);
  const finished = user.role === "dev" ? hasGithub(user.id) && user.skills !== "[]" : Boolean(user.about);
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="bg-[#17334a] px-5 py-5 text-[#eaf4f8] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-r lg:border-[#3b7393]/30 lg:py-7">
        <div className="mb-5 flex items-center justify-between lg:mb-9">
          <span className="flex items-center gap-2.5 text-lg font-semibold tracking-tight"><Logo onDark /> {NAMES[user.role]}</span>
          <ActionForm action={signOutAction} hidden={{ role: user.role }} className="lg:hidden"><Submit className="cursor-pointer text-sm text-[#b3c8d2]">Sign out</Submit></ActionForm>
        </div>
        <PortalNav base={base} items={items} />
        <div className="mt-auto hidden space-y-4 lg:block">
          <ThemeButton />
          <p className="truncate text-sm text-[#b3c8d2]">{user.name}</p>
          <ActionForm action={signOutAction} hidden={{ role: user.role }}><Submit className="cursor-pointer text-sm text-[#b3c8d2] underline-offset-4 hover:underline">Sign out</Submit></ActionForm>
        </div>
      </aside>
      <main className="min-w-0 px-5 py-8 sm:px-10 lg:py-12">
        <div className={`mx-auto ${user.role === "hq" ? "max-w-6xl" : "max-w-5xl"}`}>
          {user.status === "pending" && (
            <p className="mb-8 rounded-2xl bg-[#e3b48a] px-6 py-5 text-[#17334a]"><strong className="font-semibold">Your application is with HQ.</strong> We will email you when you are in. Look around until then.</p>
          )}
          {user.role !== "hq" && !finished && (
            <p className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-6 py-5"><span>{user.role === "dev" ? hasGithub(user.id) ? "Pick your skills so we can offer you work that fits." : "Connect your GitHub so you can take work." : "Tell us which businesses you know, so HQ can help you start."}</span><Link href={`${base}/profile`} className="btn">Add it, takes a minute</Link></p>
          )}
          {news.length > 0 && (
            <div className="mb-8 rounded-2xl border border-link/40 bg-card px-6 py-5">
              <ul className="space-y-2">{news.map((n) => <li key={n.id}>{n.text}</li>)}</ul>
              <form action={clearNoticesAction} className="mt-3"><input type="hidden" name="role" value={user.role} /><button className="cursor-pointer text-sm text-link underline-offset-4 hover:underline">Mark as read</button></form>
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}

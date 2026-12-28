import { profileAction, requestPayoutAction, resumeAction } from "@/app/portal-actions";
import { BestWork, ProviderButton, Skills, Trouble } from "@/components/portal/auth-pages";
import { ActionForm, Submit } from "@/components/portal/form";
import { day, Empty, Field, Figure, Figures, Heading, Tag, Title } from "@/components/portal/ui";
import { inr } from "@/lib/catalog";
import { requireUser } from "@/lib/server/auth";
import { all } from "@/lib/server/db";
import { githubOf, type Best } from "@/lib/server/github";
import { providerOn } from "@/lib/server/oauth";
import { balance, entries, paidTotal, payoutBlock, tdsPercent, userPayouts } from "@/lib/server/store";
import { CITIES } from "@/lib/site";

export async function EarningsPage({ role }: { role: "scout" | "dev" }) {
  const user = await requireUser(role);
  const due = balance(user.id);
  const blocked = payoutBlock(user);
  const tds = tdsPercent(role);
  const payouts = userPayouts(user.id);
  const coming = payouts.filter((p) => p.status === "proposed" || p.status === "approved").reduce((n, p) => n + p.net, 0);
  const list = entries(user.id);
  return (
    <>
      <Title>Earnings</Title>
      <Figures>
        <Figure label="Your balance" value={inr(due)} note={tds ? `${tds}% TDS comes off when it is paid` : undefined} />
        <Figure label="On its way" value={inr(coming)} />
        <Figure label="Paid to you so far" value={inr(paidTotal(user.id))} />
      </Figures>
      <ActionForm action={requestPayoutAction} hidden={{ role }} className="mt-7 flex flex-wrap items-center gap-4">
        {blocked ? <p className="text-muted-foreground">{blocked}</p> : <Submit className="cta">Ask for my payout</Submit>}
      </ActionForm>

      <Heading>Payouts</Heading>
      {payouts.length === 0 ? <Empty>No payouts yet. We also prepare one for you every month when your balance is ₹500 or more.</Empty> : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {payouts.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
              <span><span className="text-lg font-medium tabular-nums">{inr(p.net)}</span><span className="block text-sm text-muted-foreground">{day(p.created_at)}{p.tds ? ` · ${inr(p.gross)} less ${inr(p.tds)} TDS` : ""}{p.reference ? ` · Reference ${p.reference}` : ""}</span></span>
              <Tag is={p.status} text={p.status === "approved" ? "Approved, being sent" : undefined} />
            </li>
          ))}
        </ul>
      )}

      <Heading>What you earned</Heading>
      {list.length === 0 ? <Empty>{role === "scout" ? "Your first commission appears here when a client you introduced pays their advance." : "Your pay appears here as soon as your work is approved."}</Empty> : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {list.map((e) => (
            <li key={e.id} className="flex items-baseline justify-between gap-6 px-6 py-4"><span>{e.label}<span className="block text-sm text-muted-foreground">{day(e.created_at)}</span></span><span className={`shrink-0 text-lg tabular-nums ${e.amount < 0 ? "text-destructive" : ""}`}>{inr(e.amount)}</span></li>
          ))}
        </ul>
      )}
    </>
  );
}

export async function ProfilePage({ role, problem }: { role: "scout" | "dev"; problem?: string }) {
  const user = await requireUser(role);
  const profile = role === "dev" ? githubOf(user.id) : null;
  const linked = all<{ provider: string; login: string }>("SELECT provider, login FROM identities WHERE user_id = ?", user.id);
  return (
    <>
      <Title>Profile</Title>
      <Trouble problem={problem} />
      {(providerOn("github") || providerOn("google") || linked.length > 0) && (
        <div className="panel mb-5 max-w-2xl space-y-4">
          <h2 className="text-lg font-medium">Sign in with</h2>
          {(["github", "google"] as const).map((p) => {
            const on = linked.find((l) => l.provider === p);
            return on ? <p key={p} className="flex flex-wrap items-center justify-between gap-3"><span>{p === "github" ? "GitHub" : "Google"} <span className="break-all text-muted-foreground">{on.login}</span></span>{p === "github" && role === "dev" && providerOn(p) && <a href="/api/auth/github?role=dev" className="btn">Update my projects</a>}</p>
              : <ProviderButton key={p} provider={p} role={role}>Connect {p === "github" ? "GitHub" : "Google"}</ProviderButton>;
          })}
        </div>
      )}
      {role === "dev" && (
        <ActionForm action={resumeAction} className="panel mb-5 max-w-2xl space-y-4">
          <Field label="Resume" hint={user.resume ? "Choose another PDF to replace it" : "PDF, up to 4 MB. Only we can see it."}><input className="field" type="file" name="resume" accept="application/pdf,.pdf" required /></Field>
          <div className="flex flex-wrap items-center gap-4"><Submit>Upload</Submit>{user.resume && <a href={`/api/resume/${user.id}`} className="break-all text-link underline underline-offset-4">{user.resume}</a>}</div>
        </ActionForm>
      )}
      <ActionForm action={profileAction} hidden={{ role }} className="panel max-w-2xl space-y-5">
        <p><span className="text-lg font-medium">{user.name}</span><span className="block text-muted-foreground">{user.email}</span></p>
        <Field label="UPI ID" hint="Payouts go here, so check it twice"><input className="field" name="upi" defaultValue={user.upi} placeholder="name@bank" maxLength={80} /></Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Mobile number"><input className="field" name="phone" defaultValue={user.phone} maxLength={20} /></Field>
          <Field label="Based in"><select className="field" name="city" defaultValue={user.city}>{!user.city && <option value="">Choose one</option>}{CITIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        </div>
        {role === "dev" && <Skills chosen={JSON.parse(user.skills)} />}
        {profile && <><input type="hidden" name="picks" value="1" /><BestWork repos={profile.repos} chosen={(JSON.parse(user.best) as Best[]).map((b) => b.url)} /></>}
        <Field label={role === "scout" ? "Which businesses do you know, and how?" : "What have you built, and what do you want to learn?"}><textarea className="field" name="about" rows={3} defaultValue={user.about} maxLength={1000} /></Field>
        <Submit>Save</Submit>
        <p className="text-sm text-muted-foreground">PAN check: {user.pan_ok ? "done." : "not done yet. HQ will contact you before your first payout. Never type your PAN here."}</p>
      </ActionForm>
    </>
  );
}

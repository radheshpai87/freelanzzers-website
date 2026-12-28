import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { forgotAction, joinAction, passwordAction, setupAction, signInAction, welcomeAction } from "@/app/portal-actions";
import { ActionForm, Submit } from "@/components/portal/form";
import { Field } from "@/components/portal/ui";
import { Logo } from "@/components/site/logo";
import { TIERS } from "@/lib/rules";
import { currentUser, hqReady, portalBase, requireUser, setupCode } from "@/lib/server/auth";
import { githubOf, guessSkills, type GithubProfile, type Repo } from "@/lib/server/github";
import { mailOn } from "@/lib/server/messages";
import { providerOn, REASONS } from "@/lib/server/oauth";
import { hasGithub, type Role } from "@/lib/server/store";
import { publicUrl, SKILLS } from "@/lib/site";

const COPY: Record<Role, { title: string; text: string }> = {
  scout: { title: "Bring a shop. Earn.", text: "Introduce a business near you. We solve their problem, you earn." },
  dev: { title: "Real shops. Real pay.", text: "Show us your best work. Once you are in, pick your own." },
  hq: { title: "You decide.", text: "Leads, projects, people and payouts in one place." },
};
const PICTURE = { scout: ["/coast/scooter.webp", 675, 554], dev: ["/coast/shop.webp", 843, 639], hq: ["/coast/lighthouse.webp", 403, 666] } as const;

const GoogleMark = () => <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 01-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" /><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 01-10.7-3.8h-4v3.1A12 12 0 0012 24z" /><path fill="#FBBC05" d="M5.4 14.3a7.2 7.2 0 010-4.6V6.6h-4a12 12 0 000 10.8z" /><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8L20 3.2A12 12 0 001.4 6.6l4 3.1A7.2 7.2 0 0112 4.8z" /></svg>;
export const GithubMark = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 00-3.6 22.4c.6.1.8-.2.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.2-1.3-5.2-5.7 0-1.3.4-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 015.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.7.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.1v3.2c0 .4.2.7.8.6A11.5 11.5 0 0012 .5z" /></svg>;

/** Plain links, not forms: signing in works before any script has loaded. */
export function ProviderButton({ provider, role, children, main }: { provider: "google" | "github"; role: "scout" | "dev"; children: ReactNode; main?: boolean }) {
  if (!providerOn(provider)) return null;
  return <a href={`/api/auth/${provider}?role=${role}`} className={`${main ? "cta" : "cta-quiet"} w-full`}>{provider === "google" ? <GoogleMark /> : <GithubMark />} {children}</a>;
}
export const Trouble = ({ problem }: { problem?: string }) => (problem && REASONS[problem] ? <p role="alert" className="mb-6 rounded-2xl bg-destructive/12 px-5 py-4 text-[15px]">{REASONS[problem]}</p> : null);
const Or = ({ children }: { children: string }) => <p className="my-7 flex items-center gap-4 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">{children}</p>;

async function Page({ role, children }: { role: Role; children: ReactNode }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <div className="relative flex flex-col overflow-hidden bg-[var(--sky)] px-6 pb-52 pt-8 sm:px-12 sm:pb-64 lg:sticky lg:top-0 lg:h-screen lg:py-12">
        <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-b from-[var(--sea)] to-[var(--sea-deep)] sm:h-56 lg:h-[42%]" aria-hidden="true"><span className="absolute inset-x-0 bottom-0 h-1/2 bg-[var(--sand)]" /><img src={PICTURE[role][0]} alt="" width={PICTURE[role][1]} height={PICTURE[role][2]} className={`ride-in absolute bottom-[12%] h-[88%] w-auto max-w-none ${role === "scout" ? "left-[12%]" : "right-[8%]"}`} /></div>
        <a href={publicUrl("/")} className="relative flex items-center gap-2.5 self-start text-lg font-semibold tracking-tight"><Logo /> FreeLanZZers</a>
        <div className="relative mt-12 lg:mt-[9vh]">
          <p className="max-w-lg text-balance text-5xl font-medium leading-[.95] tracking-[-.055em] sm:text-7xl">{COPY[role].title}</p>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-foreground/85">{COPY[role].text}</p>
          {role !== "hq" && <Link href={`${await portalBase(role)}/demo`} className="cta-quiet mt-7 bg-background/60">Try it first <ArrowRight className="h-4 w-4" /></Link>}
        </div>
      </div>
      <div className="flex items-center px-6 py-12 sm:px-12"><div className="mx-auto w-full max-w-lg">{children}</div></div>
    </main>
  );
}
const H = ({ children }: { children: ReactNode }) => <h1 className="mb-7 text-3xl font-medium tracking-tight">{children}</h1>;
const Email = () => <Field label="Email"><input className="field" type="email" name="email" required autoComplete="email" maxLength={120} /></Field>;
const NewPassword = () => <Field label="Password" hint="At least 10 characters"><input className="field" type="password" name="password" required minLength={10} maxLength={200} autoComplete="new-password" /></Field>;
const linkClass = "text-link underline underline-offset-4";

export async function SignInPage({ role, problem }: { role: Role; problem?: string }) {
  const base = await portalBase(role);
  if (await currentUser(role)) redirect(base || "/");
  if (role === "hq" && !hqReady()) redirect(`${base}/setup`);
  return (
    <Page role={role}>
      <H>Sign in</H>
      <Trouble problem={problem} />
      {role !== "hq" && (providerOn("github") || providerOn("google")) && (
        <>
          <div className="space-y-3"><ProviderButton provider="github" role={role} main={role === "dev"}>Continue with GitHub</ProviderButton><ProviderButton provider="google" role={role}>Continue with Google</ProviderButton></div>
          <Or>or with a password</Or>
        </>
      )}
      <ActionForm action={signInAction} hidden={{ role }} className="space-y-5">
        <Email />
        <Field label="Password"><input className="field" type="password" name="password" required autoComplete="current-password" /></Field>
        <Submit className="cta w-full">Sign in</Submit>
      </ActionForm>
      <p className="mt-6 text-muted-foreground">
        {role !== "hq" && <>New here? <Link href={`${base}/join`} className={linkClass}>Create an account</Link>. </>}{!mailOn() && "Forgot your password? Ask HQ for a new link."}
      </p>
      {mailOn() && (
        <details className="mt-4">
          <summary className="cursor-pointer text-link">Forgot your password?</summary>
          <ActionForm action={forgotAction} hidden={{ role }} className="mt-4 space-y-4"><Email /><Submit className="btn">Email me a new link</Submit></ActionForm>
        </details>
      )}
    </Page>
  );
}

export async function JoinPage({ role }: { role: "scout" | "dev" }) {
  const base = await portalBase(role);
  if (await currentUser(role)) redirect(base || "/");
  return (
    <Page role={role}>
      <H>{role === "scout" ? "Join as a scout" : "Join as a developer"}</H>
      {role === "dev" ? (
        <>
          {providerOn("github") ? <ProviderButton provider="github" role="dev" main>Continue with GitHub</ProviderButton> : <p className="rounded-2xl bg-muted px-5 py-4">Joining opens soon. GitHub sign-in is still being set up.</p>}
          <ol className="mt-9 space-y-5 text-lg">
            {["We read your public projects. Never your code.", "You pick your best work and add a resume.", "We look, then email you when you are in."].map((t, i) => <li key={t} className="flex gap-4"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/40 text-sm font-medium">{i + 1}</span>{t}</li>)}
          </ol>
        </>
      ) : (<>
      {(providerOn("github") || providerOn("google")) && <><div className="space-y-3"><ProviderButton provider="google" role="scout" main>Continue with Google</ProviderButton><ProviderButton provider="github" role="scout">Continue with GitHub</ProviderButton></div><Or>or with your email</Or></>}
      <ActionForm action={joinAction} hidden={{ role }} className="space-y-5">
        <Field label="Full name"><input className="field" name="name" required maxLength={80} autoComplete="name" /></Field>
        <Field label="Mobile number"><input className="field" type="tel" name="phone" required autoComplete="tel" inputMode="tel" maxLength={20} /></Field>
        <Email />
        <NewPassword />
        <Terms role={role} />
        <Submit className="cta w-full">Create my account</Submit>
      </ActionForm></>)}
      <p className="mt-6 text-muted-foreground">Already with us? <Link href={`${base}/sign-in`} className={linkClass}>Sign in</Link></p>
    </Page>
  );
}

function Terms({ role }: { role: "scout" | "dev" }) {
  return (
    <>
        <details className="rounded-xl bg-muted/60 px-5 py-4 text-[15px]">
          <summary className="cursor-pointer font-medium">The terms, in {"six"} lines</summary>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted-foreground">
            {role === "scout" ? (
              <>
                <li>You are an independent partner, not an employee. No fixed hours.</li>
                <li>You earn {TIERS.map((t) => `${t.commission}%`).join(", ")} of the start-up amount depending on deals in the quarter: half when the client pays the advance, half after handover and full payment.</li>
                <li>A business you log first stays yours for 90 days.</li>
                <li>If a client is refunded before handover or within 30 days after it, that commission is taken back.</li>
                <li>Please do not send our clients elsewhere for 12 months after introducing them.</li>
              </>
            ) : (
              <>
                <li>You are an independent contributor, not an employee. No fixed hours.</li>
                <li>Pay is shown before you take the work, and added to your balance when it is approved.</li>
                <li>The finished work belongs to FreeLanZZers and its client.</li>
                <li>Client data stays private, and never goes into public code.</li>
                <li>Other approved developers can see your name, GitHub and best work. Only we can see your resume.</li>
              </>
            )}
            <li>Payouts start at ₹500, by UPI. Tax may be deducted, and we need your PAN before the first one.</li>
          </ul>
        </details>
        <label className="flex gap-3 text-[15px]"><input type="checkbox" name="agree" required className="mt-1 h-4 w-4 accent-[#3b7393]" /><span>I agree to these terms and the <a href={publicUrl("/privacy")} target="_blank" className={linkClass}>privacy page</a>.</span></label>
    </>
  );
}

/** One screen after the first sign-in with Google or GitHub. */
export async function WelcomePage({ role, problem }: { role: "scout" | "dev"; problem?: string }) {
  const user = await requireUser(role);
  const base = await portalBase(role);
  if (user.applied) redirect(base || "/");
  const profile = role === "dev" ? githubOf(user.id) : null;
  const connected = role === "scout" || hasGithub(user.id);
  return (
    <Page role={role}>
      <H>{connected ? `Hello, ${user.name.split(" ")[0]}` : "One more step"}</H>
      <Trouble problem={problem} />
      {!connected ? (
        <><p className="mb-6 text-lg text-muted-foreground">Developers need a GitHub account, so we can see what you have built.</p><ProviderButton provider="github" role="dev" main>Connect GitHub</ProviderButton>{!providerOn("github") && <p>GitHub sign-in is still being set up. Please come back soon.</p>}</>
      ) : (
        <ActionForm action={welcomeAction} hidden={{ role }} className="space-y-6">
          {role === "dev" && (profile ? <GithubSummary profile={profile} /> : <p className="rounded-2xl bg-muted px-5 py-4 text-[15px]">We could not read your projects just now. <a href="/api/auth/github?role=dev" className={linkClass}>Try again</a></p>)}
          {profile && <BestWork repos={profile.repos} chosen={profile.repos.filter((r) => r.pinned && !r.fork).slice(0, 3).map((r) => r.url)} />}
          {role === "dev" && <Field label="Your resume" hint="PDF, up to 4 MB. Only we can see it."><input className="field file:mr-4 file:rounded-full file:border-0 file:bg-foreground file:px-4 file:py-1.5 file:text-sm file:text-background" type="file" name="resume" accept="application/pdf,.pdf" required /></Field>}
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Full name"><input className="field" name="name" required maxLength={80} autoComplete="name" defaultValue={user.name} /></Field>
            <Field label="Mobile number"><input className="field" type="tel" name="phone" required autoComplete="tel" inputMode="tel" maxLength={20} /></Field>
          </div>
          {role === "dev" && <Skills chosen={guessSkills(profile)} />}
          <Terms role={role} />
          <Submit className="cta w-full">{role === "dev" ? "Send my application" : "Start"}</Submit>
        </ActionForm>
      )}
    </Page>
  );
}

export function GithubSummary({ profile }: { profile: GithubProfile }) {
  return (
    <div className="rounded-2xl bg-muted px-5 py-4">
      <p className="flex items-center gap-2.5 font-medium"><GithubMark /> {profile.login}</p>
      <p className="mt-2 text-[15px] text-muted-foreground">{profile.total} public projects · {profile.contributions} contributions this year · {profile.merged} merged pull requests</p>
      {profile.languages.length > 0 && <p className="mt-1 text-[15px] text-muted-foreground">{profile.languages.slice(0, 5).map((l) => `${l.name} ${l.percent}%`).join(" · ")}</p>}
    </div>
  );
}

export function BestWork({ repos, chosen }: { repos: Repo[]; chosen: string[] }) {
  if (!repos.length) return <p className="text-[15px] text-muted-foreground">You have no public projects yet. Tell us about your work in your resume.</p>;
  return (
    <fieldset>
      <legend className="text-sm font-medium">Your best work<span className="block font-normal text-muted-foreground">Choose up to three</span></legend>
      <div className="mt-2 max-h-80 space-y-2 overflow-y-auto rounded-2xl p-1">
        {repos.map((r) => (
          <label key={r.url} className="flex cursor-pointer gap-3.5 rounded-xl border border-border bg-card px-4 py-3 transition-colors has-[:checked]:border-link has-[:checked]:bg-primary/20 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-link">
            <input type="checkbox" name="best" value={r.url} defaultChecked={chosen.includes(r.url)} className="mt-1 h-4 w-4 shrink-0 accent-[#3b7393]" />
            <span className="min-w-0"><span className="break-words font-medium">{r.name}</span>{r.about && <span className="block break-words text-sm text-muted-foreground">{r.about}</span>}<span className="block text-sm text-muted-foreground">{[r.language, r.stars && `${r.stars} stars`, r.fork && "Copy of another project"].filter(Boolean).join(" · ")}</span></span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Skills({ chosen }: { chosen: string[] }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">Skills</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {SKILLS.map((s) => (
          <label key={s} className="cursor-pointer rounded-full border border-border bg-card px-3.5 py-1.5 text-sm transition-colors has-[:checked]:border-link has-[:checked]:bg-link has-[:checked]:text-background has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-link">
            <input type="checkbox" name="skills" value={s} defaultChecked={chosen.includes(s)} className="sr-only" />{s}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export async function PasswordPage({ role, token }: { role: Role; token: string }) {
  return (
    <Page role={role}>
      <H>Choose a new password</H>
      <ActionForm action={passwordAction} hidden={{ role, token }} className="space-y-5"><NewPassword /><Submit className="cta w-full">Save and sign in</Submit></ActionForm>
    </Page>
  );
}

export async function SetupPage() {
  if (hqReady()) redirect(`${await portalBase("hq")}/sign-in`);
  setupCode();
  return (
    <Page role="hq">
      <H>Set up HQ</H>
      <ActionForm action={setupAction} className="space-y-5">
        <Field label="Setup code" hint="On the server, in data/setup-code.txt"><input className="field" name="code" required autoComplete="off" /></Field>
        <Field label="Your name"><input className="field" name="name" required autoComplete="name" /></Field>
        <Email /><NewPassword />
        <Submit className="cta w-full">Create the first HQ account</Submit>
      </ActionForm>
    </Page>
  );
}

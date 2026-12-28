"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useState, type ReactNode } from "react";
import type { Result } from "@/app/portal-actions";

const Pending = createContext(false);
type Act = (prev: Result, form: FormData) => Promise<Result>;

export function ActionForm({ action, children, className, hidden = {} }: { action: Act; children: ReactNode; className?: string; hidden?: Record<string, string> }) {
  const [state, dispatch, pending] = useActionState(action, {});
  useEffect(() => {
    if (state.go) window.location.assign(state.go);
  }, [state.go]);
  return (
    <form
      className={className}
      // Not `action={dispatch}`: React would empty the form after an error, and people would have to type it all again.
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => dispatch(data));
      }}
    >
      {Object.entries(hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <Pending.Provider value={pending || Boolean(state.go)}>{children}</Pending.Provider>
      {state.error && <p role="alert" className="mt-3 basis-full text-[15px] text-destructive">{state.error}</p>}
      {state.ok && <p role="status" className="mt-3 basis-full whitespace-pre-wrap text-[15px] text-link">{state.ok}</p>}
      {state.link && <CopyBox text={fullLink(state.link)} />}
    </form>
  );
}

/** HQ hands out links to the other portals, which may live on another subdomain. */
function fullLink(path: string) {
  const [role, ...rest] = path.split("/");
  const { protocol, port, hostname: host } = window.location;
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN;
  if (root) return `https://${role}.${root}/${rest.join("/")}`;
  if (host.startsWith("hq.")) return `${protocol}//${role}.${host.slice(3)}${port ? `:${port}` : ""}/${rest.join("/")}`;
  return `${window.location.origin}/${path}`;
}

export function CopyBox({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="mt-3 flex basis-full items-center gap-3 rounded-xl border border-border bg-background p-3">
      <code className="min-w-0 flex-1 whitespace-pre-wrap break-words font-mono text-[13px]">{text}</code>
      <button type="button" className="btn shrink-0 self-start" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); }}>{done ? "Copied" : label}</button>
    </div>
  );
}

export function Submit({ children, className = "btn btn-main", confirm, name, value }: { children: ReactNode; className?: string; confirm?: string; name?: string; value?: string }) {
  const pending = useContext(Pending);
  return (
    <button className={className} name={name} value={value} disabled={pending} onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      {children}
    </button>
  );
}

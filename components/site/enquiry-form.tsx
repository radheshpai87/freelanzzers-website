"use client";

import { useState, type FormEvent } from "react";
import { CATEGORIES, CITIES } from "@/lib/site";

/** Sends an enquiry. Shows success only once the server says it has it. */
export function EnquiryForm({ source, service, details, category, button }: { source: "audit" | "calculator"; service?: string; details: string; category?: string; button: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setState("sending");
    setError("");
    try {
      const response = await fetch("/api/enquiry", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ category, ...form, source, service, details }),
      });
      if (response.ok) return setState("sent");
      setError((await response.json().catch(() => null))?.error ?? "We could not send that. Please try again.");
    } catch {
      setError("You seem to be offline. Please try again.");
    }
    setState("idle");
  }

  if (state === "sent")
    return (
      <div role="status" className="settle rounded-2xl border border-link/40 bg-card p-7">
        <p className="text-2xl font-medium tracking-tight">We have your details.</p>
        <p className="mt-2 text-muted-foreground">We will contact you to arrange a visit or a call. Nothing to pay until you agree to a written scope.</p>
      </div>
    );

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium">Business name<input name="business" required maxLength={100} autoComplete="organization" className="field mt-1.5" /></label>
      <label className="text-sm font-medium">Your name<input name="name" maxLength={80} autoComplete="name" className="field mt-1.5" /></label>
      <label className="text-sm font-medium">Phone or email<input name="contact" required maxLength={120} className="field mt-1.5" /></label>
      <label className="text-sm font-medium">Place<select name="city" className="field mt-1.5">{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
      {!category && <label className="text-sm font-medium sm:col-span-2">Type of business<select name="category" className="field mt-1.5">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px]" />
      {error && <p role="alert" className="text-destructive sm:col-span-2">{error}</p>}
      <button className="cta sm:col-span-2 sm:justify-self-start" disabled={state === "sending"}>{state === "sending" ? "Sending…" : button}</button>
    </form>
  );
}

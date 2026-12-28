/** Shown the moment a tab is clicked, while the server gathers its numbers. */
export default function Loading() {
  return (
    <div role="status" className="animate-pulse motion-reduce:animate-none">
      <span className="sr-only">Loading</span>
      <div className="h-12 w-56 rounded-xl bg-foreground/10" />
      <div className="mt-4 h-5 w-80 max-w-full rounded-lg bg-foreground/8" />
      <div className="mt-10 space-y-5">{[0, 1, 2].map((i) => <div key={i} className="h-32 rounded-2xl border border-border bg-card" />)}</div>
    </div>
  );
}

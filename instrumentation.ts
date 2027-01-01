/** Wakes the agents every few minutes, so due dates, reminders and monthly payouts happen without anyone clicking. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { resumeLink } = await import("./lib/server/wa-link");
  resumeLink();
  const minutes = Number(process.env.AGENTS_EVERY_MINUTES ?? 10);
  if (!(minutes > 0)) return;
  const g = globalThis as unknown as { __agentTimer?: NodeJS.Timeout };
  clearInterval(g.__agentTimer);
  const { runAgents } = await import("./lib/server/agents");
  g.__agentTimer = setInterval(() => void runAgents().catch((e) => console.error("[agents]", e)), minutes * 60_000);
  g.__agentTimer.unref();
}

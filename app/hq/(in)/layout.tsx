import { Shell } from "@/components/portal/shell";
import { pendingActions } from "@/lib/server/agents";
import { requireUser } from "@/lib/server/auth";
import { waitingMessages } from "@/lib/server/messages";
import { openTickets } from "@/lib/server/store";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("hq");
  return (
    <Shell user={user} items={[{ name: "Dashboard", path: "" }, { name: "Decisions", path: "/decisions", badge: pendingActions().length }, { name: "Inbox", path: "/inbox", badge: openTickets().length + waitingMessages().length }, { name: "WhatsApp", path: "/whatsapp" }, { name: "Leads", path: "/leads" }, { name: "Projects", path: "/projects" }, { name: "People", path: "/people" }, { name: "Mail", path: "/mail" }, { name: "Payouts", path: "/payouts" }, { name: "Agents", path: "/agents" }, { name: "Settings", path: "/settings" }]}>
      {children}
    </Shell>
  );
}

import { Shell } from "@/components/portal/shell";
import { requireUser } from "@/lib/server/auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Shell user={await requireUser("scout")} items={[{ name: "Overview", path: "" }, { name: "My leads", path: "/leads" }, { name: "Pitch kit", path: "/kit" }, { name: "Earnings", path: "/earnings" }, { name: "Profile", path: "/profile" }]}>
      {children}
    </Shell>
  );
}

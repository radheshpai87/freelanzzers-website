import { Shell } from "@/components/portal/shell";
import { requireUser } from "@/lib/server/auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Shell user={await requireUser("dev")} items={[{ name: "My work", path: "" }, { name: "Open work", path: "/work" }, { name: "Community", path: "/community" }, { name: "Earnings", path: "/earnings" }, { name: "Profile", path: "/profile" }]}>
      {children}
    </Shell>
  );
}

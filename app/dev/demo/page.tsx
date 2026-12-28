import { DevDemo } from "@/components/portal/demo";
import { portalBase } from "@/lib/server/auth";
export default async function Page() { return <DevDemo base={await portalBase("dev")} />; }

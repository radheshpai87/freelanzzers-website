import { ScoutDemo } from "@/components/portal/demo";
import { portalBase } from "@/lib/server/auth";
export default async function Page() { return <ScoutDemo base={await portalBase("scout")} />; }

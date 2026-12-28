import { WelcomePage } from "@/components/portal/auth-pages";
export default async function Page({ searchParams }: { searchParams: Promise<{ problem?: string }> }) { return <WelcomePage role="dev" problem={(await searchParams).problem} />; }

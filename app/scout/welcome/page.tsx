import { WelcomePage } from "@/components/portal/auth-pages";
export default async function Page({ searchParams }: { searchParams: Promise<{ problem?: string }> }) { return <WelcomePage role="scout" problem={(await searchParams).problem} />; }

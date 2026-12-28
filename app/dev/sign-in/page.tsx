import { SignInPage } from "@/components/portal/auth-pages";
export default async function Page({ searchParams }: { searchParams: Promise<{ problem?: string }> }) { return <SignInPage role="dev" problem={(await searchParams).problem} />; }

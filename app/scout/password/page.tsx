import { PasswordPage } from "@/components/portal/auth-pages";
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return <PasswordPage role="scout" token={String((await searchParams).token ?? "")} />;
}

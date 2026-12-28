import { ProfilePage } from "@/components/portal/member-pages";
export default async function Page({ searchParams }: { searchParams: Promise<{ problem?: string }> }) { return <ProfilePage role="dev" problem={(await searchParams).problem} />; }

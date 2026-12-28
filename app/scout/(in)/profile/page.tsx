import { ProfilePage } from "@/components/portal/member-pages";
export default async function Page({ searchParams }: { searchParams: Promise<{ problem?: string }> }) { return <ProfilePage role="scout" problem={(await searchParams).problem} />; }

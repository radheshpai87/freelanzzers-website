"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ComponentProps } from "react";

/** Stays true while someone moves between pages, so only the very first page waits. */
let settled = false;

/** True once the page has been up for a moment, or straight away when someone points at, touches or tabs to the link. */
function useNear() {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => { timer = setTimeout(() => { settled = true; setNear(true); }, settled ? 0 : 1500); };
    if (document.readyState === "complete") wait();
    else addEventListener("load", wait, { once: true });
    return () => { clearTimeout(timer); removeEventListener("load", wait); };
  }, []);
  const soon = () => setNear(true);
  return { near, on: { onPointerEnter: soon, onTouchStart: soon, onFocus: soon } };
}

/** A link that gets its page ready after the current one has finished loading, so it opens at once without slowing this one. */
export function SoonLink(props: ComponentProps<typeof Link>) {
  const { near, on } = useNear();
  const router = useRouter();
  const path = String(props.href);
  // Also for links in a closed menu, which Next.js itself would leave until they are seen. It asks only once per page.
  useEffect(() => { if (near) router.prefetch(path); }, [near, path, router]);
  return <Link {...props} prefetch={near ? null : false} {...on} />;
}

/** To a portal page. On the same address it opens without loading the site again; on a subdomain it is an ordinary link. */
export function PortalLink({ href, ...props }: Omit<ComponentProps<"a">, "href" | "ref"> & { href: string }) {
  const { near, on } = useNear();
  if (!href.startsWith("/")) return <a href={href} {...props} />;
  return <Link href={href} {...props} prefetch={near ? true : false} {...on} />;
}

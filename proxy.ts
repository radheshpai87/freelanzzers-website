import { NextResponse, type NextRequest } from "next/server";

const PORTALS = ["scout", "dev", "hq"];

/**
 * scout.freelanzzers.in, dev.freelanzzers.in and hq.freelanzzers.in are all this one app.
 * On a portal's subdomain every path belongs to that portal. Elsewhere it is reached as /scout, /dev or /hq,
 * and once a root domain is set those paths send people to the subdomain.
 */
export function proxy(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").toLowerCase().split(":")[0];
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN;
  const { pathname, search } = request.nextUrl;
  const headers = new Headers(request.headers);
  headers.delete("x-portal");

  const sub = host.split(".")[0];
  const portal = PORTALS.includes(sub) && (root ? host === `${sub}.${root}` : host.includes(".")) ? sub : null;
  if (portal) {
    headers.set("x-portal", portal);
    const url = request.nextUrl.clone();
    url.pathname = `/${portal}${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(url, { request: { headers } });
  }

  // One address for every page, so search engines do not see the site twice.
  if (root && host === `www.${root}`) return NextResponse.redirect(`https://${root}${pathname}${search}`, 308);

  const first = pathname.split("/")[1];
  if (root && host === root && PORTALS.includes(first))
    return NextResponse.redirect(`https://${first}.${root}${pathname.slice(first.length + 1) || "/"}${search}`);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/((?!_next/|api/|.*\\.[a-zA-Z0-9]+$).*)"] };

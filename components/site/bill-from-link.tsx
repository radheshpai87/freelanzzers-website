"use client";

import { useLayoutEffect, useState } from "react";
import { BillBuilder } from "@/components/site/bill-builder";
import { findService, type ServiceSlug } from "@/lib/catalog";

/**
 * Starts with the solution named in the address, as in /calculator?for=clinic.
 * Read after the page is there, so the ready-made page is kept and the bill does not appear twice.
 */
export function BillFromLink() {
  const [first, setFirst] = useState<ServiceSlug>("pos");
  useLayoutEffect(() => { setFirst(findService(new URLSearchParams(location.search).get("for") ?? "")?.slug ?? "pos"); }, []);
  return <BillBuilder key={first} first={first} />;
}

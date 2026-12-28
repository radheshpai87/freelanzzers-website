"use client";

import { useSearchParams } from "next/navigation";
import { BillBuilder } from "@/components/site/bill-builder";
import { findService } from "@/lib/catalog";

/** Starts with the solution named in the address, as in /calculator?for=clinic. Read here so the page itself can be ready in advance. */
export function BillFromLink() {
  const first = findService(useSearchParams().get("for") ?? "")?.slug ?? "pos";
  return <BillBuilder key={first} first={first} />;
}

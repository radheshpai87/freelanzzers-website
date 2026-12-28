import type { ServiceSlug } from "@/lib/catalog";

export interface Work {
  slug: string;
  name: string;
  kind: string;
  text: string;
  /** Leave out when nothing is public yet. */
  url?: string;
  action: string;
  service?: ServiceSlug;
  /** A real business uses it, so visitors should look but not place test orders. */
  live?: boolean;
}

/** Every product and site we can show. Pictures are in public/work/<slug>.webp. */
export const WORK: Work[] = [
  { slug: "counter", name: "CounterEngine", kind: "Billing and stock", text: "Bill a sale and watch the stock drop.", url: "https://pos.radhesh.me/try", action: "Try the counter", service: "pos" },
  { slug: "restro", name: "RestroEngine", kind: "Restaurant ordering", text: "Order as a guest. See it reach the kitchen.", url: "https://resto.radhesh.me/try", action: "Try the restaurant", service: "restaurant" },
  { slug: "clinic", name: "ClinicEngine", kind: "Clinic management", text: "Follow one visit, from booking to prescription.", url: "https://clinic.radhesh.me/aura", action: "Try the clinic", service: "clinic" },
  { slug: "juzo", name: "Juzo Cafe", kind: "Cafe website", text: "Walk into a cafe in Deralakatte, Mangaluru, and fill a tray.", url: "https://juzo.radhesh.me", action: "Visit the cafe", service: "website", live: true },
  { slug: "rasheeda", name: "Rasheeda Clinic", kind: "Clinic website and booking", text: "Online booking and a live queue for a family clinic in Kannur.", url: "https://rasheeda.in", action: "Visit the clinic", service: "clinic", live: true },
  { slug: "meridian", name: "Meridian Estates", kind: "3D property tour", text: "Lift the roof off a home and walk through it. A concept with sample listings.", action: "Ask for a walkthrough", service: "website" },
];

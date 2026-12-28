/** Everything we sell, from the 2026 client brochure. Prices are in rupees and exclude GST. */
export type ServiceSlug = "pos" | "supermarket" | "restaurant" | "clinic" | "website" | "seo";

export interface AddOn {
  id: string;
  name: string;
  price: number;
  per: "month" | "once";
  /** True when it makes sense to order more than one. */
  many?: boolean;
}

export interface Service {
  slug: ServiceSlug;
  /** What is painted on the shop's signboard. */
  sign: string;
  name: string;
  title: string;
  /** The problem an owner comes to us with, in their words. */
  problem: string;
  who: string;
  short: string;
  startup: number;
  monthly: number;
  why: string[];
  includes: string[];
  addOns: AddOn[];
  note?: string;
  /** Skills a project of this kind needs. Used to plan work for developers. */
  skills: string[];
}

export const SERVICES: Service[] = [
  {
    slug: "pos",
    sign: "Billing",
    name: "POS & Billing",
    title: "Billing & POS solution",
    problem: "Slow billing?",
    who: "Retail shops, medical stores, bakeries, service shops and wholesalers",
    short: "Scan, bill and collect in seconds. Stock counts itself down with every sale.",
    startup: 10000,
    monthly: 899,
    why: [
      "Fast, accurate billing with barcode and search, correct prices and taxes.",
      "Every sale updates stock, so you always know what is on the shelf.",
      "Separate sales, stock and restock reports that are easy to read.",
      "Staff roles and records of sensitive actions keep control with the owner.",
    ],
    includes: [
      "Counter billing, tax invoices and receipts",
      "Barcode and search billing, bill hold, discounts",
      "Product master with bulk import from Excel",
      "Live stock with low-stock alerts",
      "Cash, UPI / GPay, card and split payments",
      "Sales, stock and restock reports",
      "2 billing counters or devices",
      "5 staff logins",
      "Purchase entry and supplier tracking",
      "Customer records, credit accounts, loyalty points",
      "WhatsApp digital bills to customers",
      "Roles, permissions, shift opening and closing",
      "Returns, exchanges, estimates and quotations",
      "Remote training and WhatsApp support",
    ],
    addOns: [
      { id: "counter", name: "Extra billing counter", price: 199, per: "month", many: true },
      { id: "expiry", name: "Batch and expiry module", price: 299, per: "month" },
      { id: "branch", name: "Extra branch with stock transfer", price: 699, per: "month", many: true },
      { id: "visit", name: "Hardware installation visit", price: 800, per: "once", many: true },
    ],
    skills: ["React", "Node.js", "Database"],
  },
  {
    slug: "supermarket",
    sign: "Supermarket",
    name: "Supermarket",
    title: "Supermarket solution",
    problem: "Long queues?",
    who: "Grocery shops, minimarts and supermarkets",
    short: "Shorter queues: customers scan and pay on their own phone, and you approve at the exit.",
    startup: 18000,
    monthly: 1799,
    why: [
      "Shorter queues, because customers can scan and pay on their own phones.",
      "No need for a handheld scanner for every customer.",
      "Offers, coupons and loyalty bring customers back.",
      "Verification, random checks and exit controls follow your store policy.",
    ],
    includes: [
      "Counter POS billing with GST / tax invoices",
      "Product catalogue with barcode / SKU and bulk upload",
      "Live stock, low-stock alerts, expiry tracking",
      "Purchase entries and supplier records",
      "Sales, stock and restock reports",
      "2 billing counters",
      "Offers, coupons and bill-level discounts",
      "Customer records and loyalty points",
      "Phone self-checkout: 1 counter / pilot",
      "Cashier and supervisor approval dashboard",
      "WhatsApp digital bills",
      "On-site training and WhatsApp support",
    ],
    addOns: [
      { id: "counter", name: "Extra billing counter", price: 299, per: "month", many: true },
      { id: "delivery", name: "Home delivery module", price: 499, per: "month" },
      { id: "store", name: "Extra store (central catalogue, store-wise stock)", price: 999, per: "month", many: true },
    ],
    note: "A branded customer mobile app is quoted separately after discovery.",
    skills: ["React", "Node.js", "Database", "Mobile development"],
  },
  {
    slug: "restaurant",
    sign: "Restaurant",
    name: "Restaurant",
    title: "Restaurant solution",
    problem: "Missed orders?",
    who: "Cafes, bakeries, fast-food counters and restaurants",
    short: "Guests scan, order and pay from the table. The kitchen gets the ticket at once.",
    startup: 12000,
    monthly: 1199,
    why: [
      "Guests order and pay from their own phone, with no app to download.",
      "Orders go straight to the kitchen as tickets, with no manual copying.",
      "Table booking, takeaway and delivery open extra order channels.",
      "Every order, payment and cancellation is recorded and reportable.",
    ],
    includes: [
      "Digital menu with categories, variants, add-ons",
      "QR table ordering: guest scans, orders, pays",
      "Counter POS billing with tax invoices",
      "Cashier dashboard, cash confirmation, shift closing",
      "KOT auto-print to kitchen",
      "Daily sales and item reports",
      "30 tables / QR codes",
      "Table booking, waitlist, reminders",
      "Kitchen display and multi-station routing",
      "Takeaway, call and delivery orders",
      "Staff roles and activity records",
      "Remote training and WhatsApp support",
    ],
    addOns: [
      { id: "outlet", name: "Extra outlet", price: 799, per: "month", many: true },
      { id: "ai", name: "WhatsApp AI assistant", price: 699, per: "month" },
      { id: "recipes", name: "Inventory with recipe mapping", price: 399, per: "month" },
      { id: "printer", name: "Extra kitchen printer / station set-up", price: 300, per: "once", many: true },
    ],
    skills: ["React", "Node.js", "UI/UX"],
  },
  {
    slug: "clinic",
    sign: "Clinic",
    name: "Clinic",
    title: "Clinic solution",
    problem: "Lost records?",
    who: "Single-doctor to multi-doctor clinics",
    short: "Records, queue, prescriptions and billing in one place, with booking on WhatsApp.",
    startup: 12000,
    monthly: 1299,
    why: [
      "Replaces paper registers and manual billing with one organised system.",
      "Fewer missed appointments with confirmations and reminders.",
      "Every visit, vital, prescription and document is stored against the patient.",
      "Daily collection always matches the records.",
    ],
    includes: [
      "Patient registration, profiles, visit history, search",
      "Appointments, walk-ins and daily queue",
      "Consultation notes and follow-up tracking",
      "Prescription with smart autocomplete, print / PDF",
      "Billing, receipts, daily collection summary",
      "3 doctors",
      "6 staff logins",
      "Nurse workspace: vitals and ECG upload",
      "Medical certificate, fitness test, referral letters",
      "Appointment reminders on WhatsApp",
      "Reports: visits, revenue, no-shows",
      "Remote training and WhatsApp support",
    ],
    addOns: [
      { id: "doctor", name: "Extra doctor", price: 199, per: "month", many: true },
      { id: "ai", name: "WhatsApp AI booking assistant", price: 599, per: "month" },
      { id: "pharmacy", name: "Pharmacy module", price: 399, per: "month" },
      { id: "lab", name: "Lab module", price: 299, per: "month" },
      { id: "branch", name: "Extra branch", price: 999, per: "month", many: true },
    ],
    note: "Our clinic solution does not claim compliance with any healthcare standard.",
    skills: ["React", "Node.js", "Database"],
  },
  {
    slug: "website",
    sign: "Website",
    name: "Website",
    title: "Website & digital presence",
    problem: "No website?",
    who: "Local shops, clinics, restaurants and service businesses",
    short: "A quick, professional site that turns visitors into calls, chats and bookings.",
    startup: 10000,
    monthly: 599,
    why: [
      "A professional first impression on every phone and device.",
      "More enquiries through call, WhatsApp, booking and order buttons.",
      "Easy to update yourself, with no technical help needed.",
      "Built with local search foundations so customers can find you.",
    ],
    includes: [
      "Mobile-first design in your business branding",
      "Up to 10 pages",
      "WhatsApp click-to-chat and one-tap call buttons",
      "Enquiry form with notifications",
      "Google Maps, timings and contact details",
      "Domain set-up, hosting, SSL, backups",
      "Easy admin area to edit text, images and offers",
      "Product / service catalogue with enquiry buttons",
      "Photo gallery, testimonials, blog / offers section",
      "Basic local SEO and Google Business profile set-up",
      "Visitor and enquiry analytics",
      "3 content updates every month",
    ],
    addOns: [
      { id: "page", name: "Extra page", price: 300, per: "once", many: true },
      { id: "language", name: "Extra language", price: 1500, per: "once", many: true },
      { id: "gateway", name: "Payment gateway set-up (provider fees extra)", price: 2500, per: "once" },
      { id: "brand", name: "Logo and brand kit", price: 2000, per: "once" },
    ],
    skills: ["Next.js", "UI/UX"],
  },
  {
    slug: "seo",
    sign: "Get found",
    name: "SEO & Automation",
    title: "SEO & automation",
    problem: "Hard to find?",
    who: "Any business that depends on people nearby",
    short: "Show up on Google and Maps when customers look, and let WhatsApp do the repeating work.",
    startup: 6000,
    monthly: 1799,
    why: [
      "Be found on Google Search and Maps when customers look for you.",
      "Fewer repetitive tasks with WhatsApp and workflow automation.",
      "Clear numbers on enquiries and performance for the owner.",
      "Steady improvement, with open monthly reports.",
    ],
    includes: [
      "Google Business profile set-up and optimisation",
      "Consistent name, address and phone across the web",
      "Photos, posts and offers guidance",
      "Simple review request and reply process",
      "Detailed monthly visibility report",
      "Website audit, technical and on-page",
      "Technical and on-page SEO fixes",
      "Keyword research and content plan",
      "2 new or improved content pages a month",
      "Local landing pages for each area served",
      "Analytics and enquiry tracking",
      "WhatsApp support",
    ],
    addOns: [
      { id: "location", name: "Extra location (profile and local pages)", price: 499, per: "month", many: true },
      { id: "content", name: "Extra content page", price: 500, per: "once", many: true },
      { id: "whatsapp", name: "WhatsApp automation", price: 799, per: "month" },
      { id: "dashboard", name: "Custom dashboard set-up", price: 1500, per: "once" },
    ],
    note: "SEO results depend on competition, content quality and time, and cannot be guaranteed.",
    skills: ["SEO", "Next.js"],
  },
];

/** Built to order. Quoted in writing after a free consultation. */
export const CUSTOM_WORK = [
  { name: "AI assistants", text: "Trained on your own catalogue and common questions." },
  { name: "WhatsApp ordering & booking bots", text: "Answers, takes the order or booking, and hands over to a person when needed." },
  { name: "Digital catalogues & QR menus", text: "Change a price once and every table, poster and link is right." },
  { name: "Online ordering", text: "Your own storefront with cart, UPI and order alerts." },
  { name: "Business dashboards", text: "Orders, stock, customers and sales on one screen." },
  { name: "Branded mobile apps", text: "For supermarkets and chains that want their name on the phone." },
];

export const findService = (slug: string) => SERVICES.find((s) => s.slug === slug);

export const yearOne = (s: Pick<Service, "startup" | "monthly">) => s.startup + s.monthly * 12;
export const perDay = (s: Pick<Service, "startup" | "monthly">) => Math.round(yearOne(s) / 365);

export const inr = (n: number) => `${n < 0 ? "−" : ""}₹${Math.abs(Math.round(n)).toLocaleString("en-IN")}`;

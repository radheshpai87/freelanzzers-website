/** Contact details. The brochure still has blanks here, so nothing is shown until these are set. */
export const CONTACT = {
  phone: process.env.NEXT_PUBLIC_PHONE ?? "",
  email: process.env.NEXT_PUBLIC_EMAIL ?? "",
};
export const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "";

/** Where a portal lives: its own subdomain when a domain is set, otherwise a path. */
export const portalUrl = (portal: "scout" | "dev" | "hq", path = "") =>
  ROOT_DOMAIN ? `https://${portal}.${ROOT_DOMAIN}${path || "/"}` : `/${portal}${path}`;

/** A full link to the main website, for messages. */
export const publicUrl = (path: string) => `${ROOT_DOMAIN ? `https://${ROOT_DOMAIN}` : `http://localhost:${process.env.PORT || 3000}`}${path}`;

export const CITIES = ["Mangaluru", "Dakshina Kannada", "Kannur", "Kozhikode", "Somewhere else"];
export const SKILLS = ["React", "Next.js", "Node.js", "Python", "AI / LLM", "UI/UX", "Mobile development", "Database", "DevOps", "SEO", "Testing"];
export const CATEGORIES = ["Restaurant or cafe", "Bakery", "Supermarket or grocery", "Retail shop", "Medical store", "Clinic", "Salon or spa", "Gym", "Local service", "Other"];

/** Fills an empty database on your own computer with made-up people and shops, so the portals have something to show. */
import { runAgents } from "@/lib/server/agents";
import { hashPassword } from "@/lib/server/auth";
import { count, run } from "@/lib/server/db";
import { saveProfile } from "@/lib/server/github";
import * as s from "@/lib/server/store";
import { DAY } from "@/lib/rules";

const PASSWORD = "demo-password";

async function main() {
  if (process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_ROOT_DOMAIN) throw new Error("This is for local use only.");
  if (count("SELECT COUNT(*) AS n FROM users")) throw new Error("The database already has people in it. Nothing was changed.");
  const password = await hashPassword(PASSWORD);
  const person = (role: s.Role, name: string, status: string, skills: string[] = [], about = "") => {
    const userId = s.id();
    run("INSERT INTO users (id, role, name, email, phone, city, password, status, skills, link, about, upi, pan_ok, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      userId, role, name, `${name.split(" ")[0].toLowerCase()}@demo.test`, "0000000000", "Mangaluru", password, status, JSON.stringify(skills), role === "dev" ? "https://github.com/example" : "", about, "demo@upi", status === "active" ? 1 : 0, Date.now() - 20 * DAY);
    if (role === "dev") {
      const [login, lang] = [name.split(" ")[0].toLowerCase() + "-demo", skills[0] === "Next.js" ? "TypeScript" : "JavaScript"];
      const repo = (n: string, a: string, pinned: boolean) => ({ name: n, url: `https://github.com/example/${n}`, about: a, language: lang, languages: [lang, "CSS"], topics: [], stars: pinned ? 6 : 0, forks: 0, commits: 48, fork: false, pinned, live: "", updated: new Date(Date.now() - 5 * DAY).toISOString(), created: new Date(Date.now() - 300 * DAY).toISOString(), readme: "" });
      const repos = [repo("college-fest", "Website and ticket desk for a college fest", true), repo("canteen-tokens", "Token numbers for a busy canteen", true), repo("notes", "Class notes that work offline", false)];
      run("INSERT INTO identities (provider, subject, user_id, login, created_at) VALUES ('github', ?, ?, ?, ?)", `demo-${userId}`, userId, login, Date.now());
      saveProfile(userId, { login, bio: "", url: "https://github.com/example", since: "2023-06-01T00:00:00Z", followers: 12, contributions: 214, merged: 9, total: 3, languages: [{ name: lang, percent: 82 }, { name: "CSS", percent: 18 }], repos, helped: [] });
      run("UPDATE users SET best = ? WHERE id = ?", JSON.stringify(repos.slice(0, 2).map((r) => ({ name: r.name, url: r.url, about: r.about, live: "" }))), userId);
    }
    return userId;
  };
  person("hq", "Founder Demo", "active");
  const scout = person("scout", "Scout Demo", "active");
  const dev = person("dev", "Dev Demo", "active", ["React", "Node.js", "Testing"]);
  person("dev", "Newbie Demo", "pending", ["Next.js", "UI/UX"], "Built my college fest website and want to work on real client projects.");

  const now = Date.now();
  // Numbers that cannot exist. Real-looking ones belong to somebody, and a linked WhatsApp would write to them.
  const lead = (business: string, contact: string, category: string, service: string, notes: string, days: number, scoutId: string | null) =>
    s.addLead("Demo", { business, contact, category, service, notes, city: "Mangaluru", person: "Demo Owner", source: scoutId ? "scout" : "audit", scoutId }, now - days * DAY);

  const bakery = s.winLead("Demo", lead("Demo Bakery", "0000000001", "Bakery", "pos", "Bills by hand, stock runs out on Sundays.", 12, scout), { service: "pos", startup: 10000, monthly: 899 }, now - 10 * DAY);
  s.projectStep("Demo", bakery, "advance", now - 9 * DAY);
  s.addTasks("Demo", bakery, [
    { title: "Set-up and branding", brief: "Create the workspace from our template with logo, colours and users.", skill: "React", pay: 1000, days: 3 },
    { title: "Data import and configuration", brief: "Import 240 products from Excel, set taxes and check totals.", skill: "Node.js", pay: 1800, days: 5 },
    { title: "Full test and fixes", brief: "Run every billing flow on a phone and a computer. Fix what fails.", skill: "Testing", pay: 1200, days: 3 },
  ], now - 9 * DAY);
  const [one, two] = s.projectTasks(bakery);
  const handIn = (taskId: string, note: string) => {
    s.takeTask("Demo", taskId, dev, now - 6 * DAY);
    s.submitTask(dev, taskId, { link: "https://github.com/example/demo/pull/1", note, checks: s.CHECKS });
  };
  handIn(one.id, "Logo, colours and five staff logins are ready and tested.");
  s.reviewTask("Demo", one.id, true, "", now - 4 * DAY);
  handIn(two.id, "All 240 products imported. Totals match the Excel sheet.");

  s.winLead("Demo", lead("Demo Cafe", "0000000002", "Restaurant or cafe", "restaurant", "Wants QR ordering at 18 tables.", 3, null), { service: "restaurant", startup: 12000, monthly: 1199 }, now - DAY);
  lead("Demo Clinic", "0000000003", "Clinic", "clinic", "Two doctors. Patients keep calling to ask about the queue.", 1, scout);
  lead("Demo Stores", "0000000004", "Supermarket or grocery", "", "Long lines in the evening, wants faster billing.", 0, null);

  // Two clients who are already live, and older leads, so follow-up work has something to do.
  const liveClient = (business: string, contact: string, category: string, service: string, startup: number, monthly: number, days: number) => {
    const leadId = lead(business, contact, category, service, "Started last season.", days + 20, null);
    const p = s.winLead("Demo", leadId, { service, startup, monthly }, now - (days + 18) * DAY);
    run("UPDATE projects SET status = 'live', advance_at = ?, handover_at = ? WHERE id = ?", now - (days + 17) * DAY, now - days * DAY, p);
    return leadId;
  };
  const pharmacy = liveClient("Demo Medicals", "0000000005", "Medical store", "pos", 10000, 899, 33);
  const dental = liveClient("Demo Dental Care", "0000000006", "Clinic", "clinic", 12000, 1299, 18);
  s.askQuestion(s.findLead(pharmacy)!, "Where can I see my bills and pay them?");
  s.askQuestion(s.findLead(dental)!, "Can you give us a discount on the monthly bill?");
  [["Demo Fancy Store", "Retail shop", "pos"], ["Demo Tea Point", "Restaurant or cafe", "restaurant"], ["Demo Fitness", "Gym", "website"], ["Demo Salon", "Salon or spa", "website"], ["Demo Textiles", "Retail shop", "seo"], ["Demo Juice Bar", "Restaurant or cafe", "restaurant"]].forEach(([name, type, service], i) => {
    const leadId = lead(name, `000000001${i}`, type, service, "", 50 + i, i === 0 ? scout : null);
    run("UPDATE leads SET status = 'lost', score = 40 WHERE id = ?", leadId);
  });
  await runAgents();
  console.log(`Ready. Sign in as founder@demo.test, scout@demo.test or dev@demo.test with the password ${PASSWORD}`);
}
main().catch((e) => { console.error(e.message); process.exit(1); });

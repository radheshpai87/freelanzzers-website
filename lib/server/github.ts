import { get, run } from "./db";

export interface PullRequest { title: string; state: string; files: number; added: number; removed: number; changes: string }

/** Reads a GitHub pull request. Returns null for any other link, a private repository we cannot see, or an error. */
export async function readPullRequest(link: string): Promise<PullRequest | null> {
  const match = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)/.exec(link);
  if (!match) return null;
  const [, owner, repo, number] = match;
  if (/^\.+$/.test(owner) || /^\.+$/.test(repo)) return null;
  const read = (accept: string) =>
    fetch(`https://api.github.com/repos/${owner}/${repo}/pulls/${number}`, {
      headers: { accept, "user-agent": "review-bot", ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) },
      signal: AbortSignal.timeout(10_000),
    });
  try {
    const [about, diff] = await Promise.all([read("application/vnd.github+json"), read("application/vnd.github.diff")]);
    if (!about.ok) return null;
    const pr = await about.json();
    return { title: String(pr.title), state: pr.merged ? "merged" : String(pr.state), files: Number(pr.changed_files), added: Number(pr.additions), removed: Number(pr.deletions), changes: diff.ok ? (await diff.text()).slice(0, 40_000) : "" };
  } catch {
    return null;
  }
}

/* What a developer has built ------------------------------------------------ */

export interface Repo {
  name: string; url: string; about: string; language: string; languages: string[]; topics: string[]; stars: number; forks: number; commits: number;
  fork: boolean; pinned: boolean; live: string; updated: string; created: string; readme: string;
}
export interface GithubProfile {
  login: string; bio: string; url: string; since: string; followers: number; contributions: number; merged: number; total: number;
  languages: { name: string; percent: number }[]; repos: Repo[]; helped: { name: string; url: string; about: string; stars: number }[];
}
export interface Best { name: string; url: string; about: string; live: string }

const QUERY = `query($after: String) { viewer {
  login bio url createdAt followers { totalCount } pullRequests(states: MERGED) { totalCount }
  contributionsCollection { contributionCalendar { totalContributions } }
  pinnedItems(first: 6, types: REPOSITORY) { nodes { ... on Repository { url } } }
  repositoriesContributedTo(first: 20, privacy: PUBLIC, contributionTypes: [COMMIT, PULL_REQUEST]) { nodes { nameWithOwner url description stargazerCount } }
  repositories(first: 40, after: $after, privacy: PUBLIC, ownerAffiliations: OWNER, orderBy: { field: PUSHED_AT, direction: DESC }) {
    totalCount pageInfo { hasNextPage endCursor }
    nodes { name url description homepageUrl isFork stargazerCount forkCount pushedAt createdAt primaryLanguage { name }
      languages(first: 6, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } }
      repositoryTopics(first: 8) { nodes { topic { name } } }
      defaultBranchRef { target { ... on Commit { history { totalCount } } } }
      readme: object(expression: "HEAD:README.md") { ... on Blob { text } } } } } }`;

/** People can type anything as their project's website. Only real web links are kept. */
const web = (url: unknown) => (typeof url === "string" && /^https?:\/\/[^\s"'<>]+$/i.test(url) ? url.slice(0, 300) : "");
const words = (text: unknown, max: number) => String(text ?? "").replace(/<[^>]*>|!\[[^\]]*\]\([^)]*\)|[#*`>|]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** Reads every public project once, with the permission they just gave. The permission itself is not kept. */
export async function readProfile(token: string, api = "https://api.github.com"): Promise<GithubProfile> {
  let after: string | null = null;
  let viewer: any;
  const nodes: any[] = [];
  for (let page = 0; page < 5; page++) {
    const response: Response = await fetch(`${api}/graphql`, {
      method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "user-agent": "review-bot" },
      body: JSON.stringify({ query: QUERY, variables: { after } }), signal: AbortSignal.timeout(20_000),
    });
    const body = await response.json();
    if (!response.ok || !body.data?.viewer) throw new Error(`GitHub answered ${response.status}`);
    viewer ??= body.data.viewer;
    nodes.push(...body.data.viewer.repositories.nodes);
    if (!body.data.viewer.repositories.pageInfo.hasNextPage) break;
    after = body.data.viewer.repositories.pageInfo.endCursor;
  }
  const pinned = new Set(viewer.pinnedItems.nodes.map((n: any) => n?.url));
  const size = new Map<string, number>();
  const repos = nodes.filter(Boolean).map((r): Repo => {
    if (!r.isFork) for (const e of r.languages?.edges ?? []) size.set(e.node.name, (size.get(e.node.name) ?? 0) + e.size);
    return {
      name: words(r.name, 100), url: web(r.url), about: words(r.description, 300), language: r.primaryLanguage?.name ?? "", languages: (r.languages?.edges ?? []).map((e: any) => e.node.name),
      topics: r.repositoryTopics.nodes.map((n: any) => n.topic.name), stars: r.stargazerCount, forks: r.forkCount, commits: r.defaultBranchRef?.target?.history?.totalCount ?? 0,
      fork: r.isFork, pinned: pinned.has(r.url), live: web(r.homepageUrl), updated: r.pushedAt, created: r.createdAt, readme: words(r.readme?.text, 500),
    };
  });
  const all = [...size.values()].reduce((a, b) => a + b, 0) || 1;
  return {
    login: viewer.login, bio: words(viewer.bio, 300), url: web(viewer.url), since: viewer.createdAt, followers: viewer.followers.totalCount,
    contributions: viewer.contributionsCollection.contributionCalendar.totalContributions, merged: viewer.pullRequests.totalCount, total: viewer.repositories.totalCount,
    languages: [...size].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, n]) => ({ name, percent: Math.round((n / all) * 100) })).filter((l) => l.percent > 0),
    // Their own pinned and starred projects first, then the newest.
    repos: repos.sort((a, b) => Number(a.fork) - Number(b.fork) || Number(b.pinned) - Number(a.pinned) || b.stars - a.stars || b.updated.localeCompare(a.updated)),
    helped: viewer.repositoriesContributedTo.nodes.filter(Boolean).map((r: any) => ({ name: words(r.nameWithOwner, 120), url: web(r.url), about: words(r.description, 200), stars: r.stargazerCount })),
  };
}

export const saveProfile = (userId: string, profile: GithubProfile) =>
  run("INSERT INTO github (user_id, data, fetched_at) VALUES (?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET data = excluded.data, fetched_at = excluded.fetched_at", userId, JSON.stringify(profile), Date.now());
export const githubOf = (userId: string): GithubProfile | null => {
  const row = get<{ data: string }>("SELECT data FROM github WHERE user_id = ?", userId);
  return row ? JSON.parse(row.data) : null;
};

/** A first guess at their skills, which they can change. */
export function guessSkills(profile: GithubProfile | null) {
  if (!profile) return [];
  const seen = profile.repos.filter((r) => !r.fork).map((r) => [r.name, r.about, r.readme, ...r.topics].join(" ")).join(" ").toLowerCase();
  const uses = (name: string) => profile.languages.some((l) => l.name === name && l.percent >= 5);
  const js = uses("TypeScript") || uses("JavaScript");
  const guess: [string, boolean][] = [
    ["React", js && /\breact\b|next\.?js/.test(seen)], ["Next.js", js && /next\.?js/.test(seen)], ["Node.js", js && /\bnode|express|nest\.?js/.test(seen)],
    ["Python", uses("Python") || uses("Jupyter Notebook")], ["AI / LLM", /\bllm\b|openai|langchain|machine learning|\brag\b|claude/.test(seen)],
    ["Mobile development", uses("Kotlin") || uses("Swift") || uses("Dart") || /react native|flutter|android/.test(seen)],
    ["Database", /postgres|mysql|mongo|sqlite|supabase|prisma/.test(seen)], ["DevOps", uses("Dockerfile") || /docker|kubernetes|terraform/.test(seen)],
  ];
  return guess.filter(([, yes]) => yes).map(([name]) => name);
}

import { cacheLife } from "next/cache";
import { site } from "@/content/site";
import { getVideos } from "./videos";

const DAY_MS = 86_400_000;
const HOUSEKEEPING = /readme|status|typo|clean ?up|format/i;
const LEETCODE_API = process.env.LEETCODE_API ?? "https://leetcode.com/graphql";

export type RepoWork = { name: string; href: string; commits: number; merged: number; notes: string[] };
export type Solve = { title: string; problem: string; solution: string };
export type Upload = { id: string; title: string };
export type Day = {
  key: string;
  label: string;
  weekday: string;
  total: number;
  repos: RepoWork[];
  solves: Solve[];
  videos: Upload[];
};

type Commit = { at: string; repo: string; href: string; message: string };
type Merge = { at: string; repo: string; href: string };
type Accepted = Solve & { at: string };

const dayKey = (d: Date | string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: site.timezone }).format(new Date(d));

const format = (d: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: site.timezone, ...options }).format(d);

/**
 * The last seven days of public GitHub commits, merged pull requests, LeetCode solves and YouTube videos, oldest day first.
 * Checked again every 15 minutes. A source that can't be reached is left out.
 */
export async function getWeek(): Promise<Day[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 604800 });

  const now = Date.now();
  const since = dayKey(new Date(now - 7 * DAY_MS));
  const [commits, merges, solves, uploads] = await Promise.all([
    getCommits(since),
    getMerges(since),
    getSolves(),
    getVideos(),
  ]);

  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now - (6 - i) * DAY_MS);
    const key = dayKey(date);
    const onDay = (item: { at: string }) => dayKey(item.at) === key;
    const repos = groupByRepo(commits.filter(onDay), merges.filter(onDay));
    // Newest first, and only the latest submission if a problem was solved twice in a day.
    const solved = solves.filter(onDay).filter((s, n, all) => all.findIndex((o) => o.problem === s.problem) === n);
    const videos = uploads.filter(onDay).map(({ id, title }) => ({ id, title }));
    return {
      key,
      label: format(date, { month: "short", day: "numeric" }),
      weekday: format(date, { weekday: "short" }),
      total: repos.reduce((n, r) => n + r.commits, 0) + solved.length + videos.length,
      repos,
      solves: solved.map(({ title, problem, solution }) => ({ title, problem, solution })),
      videos,
    };
  });
}

/** One entry per repo per day, so a busy day reads as one line instead of twenty. */
function groupByRepo(commits: Commit[], merges: Merge[]): RepoWork[] {
  const repos = new Map<string, RepoWork>();
  const entry = (name: string, href: string) => {
    const found = repos.get(name) ?? { name, href, commits: 0, merged: 0, notes: [] };
    repos.set(name, found);
    return found;
  };
  for (const c of commits) {
    const repo = entry(c.repo, c.href);
    repo.commits += 1;
    if (c.message !== "Initial commit" && !repo.notes.includes(c.message)) repo.notes.push(c.message);
  }
  for (const m of merges) entry(m.repo, m.href).merged += 1;

  // Show three messages per repo, picking real work before housekeeping.
  const minor = (note: string) => Number(HOUSEKEEPING.test(note));
  return [...repos.values()]
    .map((r) => ({ ...r, notes: r.notes.sort((a, b) => minor(a) - minor(b)).slice(0, 3) }))
    .sort((a, b) => b.commits - a.commits);
}

async function github<T>(path: string): Promise<T[]> {
  try {
    const token = process.env.GITHUB_TOKEN;
    const res = await fetch(`https://api.github.com/${path}`, {
      headers: { Accept: "application/vnd.github+json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    return res.ok ? (((await res.json()) as { items?: T[] }).items ?? []) : [];
  } catch {
    return [];
  }
}

async function getCommits(since: string): Promise<Commit[]> {
  type Item = {
    commit: { message: string; author: { date: string } };
    parents: unknown[];
    repository: { name: string; html_url: string; private: boolean };
  };
  const items = await github<Item>(
    `search/commits?q=author:${site.activity.github}+author-date:>=${since}&sort=author-date&order=desc&per_page=100`,
  );
  return items
    .filter((i) => !i.repository.private && i.parents.length < 2)
    .map((i) => ({
      at: i.commit.author.date,
      repo: i.repository.name,
      href: i.repository.html_url,
      message: i.commit.message.split("\n")[0],
    }));
}

async function getMerges(since: string): Promise<Merge[]> {
  type Item = { repository_url: string; pull_request?: { merged_at: string | null } };
  const items = await github<Item>(
    `search/issues?q=author:${site.activity.github}+is:pr+is:public+merged:>=${since}&per_page=50`,
  );
  return items.flatMap((i) => {
    const at = i.pull_request?.merged_at;
    const slug = i.repository_url.split("/repos/")[1];
    return at && slug ? [{ at, repo: slug.split("/")[1], href: `https://github.com/${slug}` }] : [];
  });
}

/** LeetCode has no official API. This is the query its own profile pages use, so it may change one day. */
async function getSolves(): Promise<Accepted[]> {
  const username = site.activity.leetcode;
  if (!username) return [];
  try {
    const res = await fetch(LEETCODE_API, {
      method: "POST",
      headers: { "Content-Type": "application/json", Referer: "https://leetcode.com" },
      body: JSON.stringify({
        query:
          "query recent($username: String!, $limit: Int!) { recentAcSubmissionList(username: $username, limit: $limit) { id title titleSlug timestamp } }",
        variables: { username, limit: 20 },
      }),
    });
    if (!res.ok) return [];
    const body = (await res.json()) as {
      data?: { recentAcSubmissionList?: { id: string; title: string; titleSlug: string; timestamp: string }[] | null };
    };
    return (body.data?.recentAcSubmissionList ?? []).map((s) => ({
      at: new Date(Number(s.timestamp) * 1000).toISOString(),
      title: s.title,
      problem: `https://leetcode.com/problems/${s.titleSlug}/`,
      solution: `https://leetcode.com/submissions/detail/${s.id}/`,
    }));
  } catch {
    return [];
  }
}

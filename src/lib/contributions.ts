import { cacheLife } from "next/cache";
import { site } from "@/content/site";

export type ContributionDay = { date: string; level: number };
export type Contributions = { total: string; weeks: ContributionDay[][] };

/**
 * The past year of GitHub contributions, one array per week (Sunday first).
 * Reads the same public calendar GitHub shows on a profile, so no key is needed.
 * Checked again every hour. Returns null if GitHub can't be reached or changes its page.
 */
export async function getContributions(): Promise<Contributions | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 604800 });

  try {
    const res = await fetch(`https://github.com/users/${site.activity.github}/contributions`, {
      headers: { "X-Requested-With": "XMLHttpRequest" },
    });
    if (!res.ok) return null;
    const html = await res.text();

    const days = [...html.matchAll(/<td\b[^>]*\bdata-date="[^"]*"[^>]*>/g)]
      .map(([cell]) => ({
        date: cell.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1] ?? "",
        level: Number(cell.match(/data-level="(\d)"/)?.[1] ?? 0),
      }))
      .filter((d) => d.date)
      .sort((a, b) => a.date.localeCompare(b.date));
    const total = html.match(/([\d,]+)\s+contributions?\s+in the last year/)?.[1];
    if (!total || days.length < 300) return null;

    const weeks: ContributionDay[][] = [];
    for (const day of days) {
      const sunday = new Date(`${day.date}T00:00:00Z`).getUTCDay() === 0;
      if (sunday || weeks.length === 0) weeks.push([]);
      weeks[weeks.length - 1].push(day);
    }
    return { total, weeks };
  } catch {
    return null;
  }
}

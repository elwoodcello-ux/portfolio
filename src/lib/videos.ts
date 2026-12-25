import { cacheLife } from "next/cache";
import { site } from "@/content/site";

export type Video = { id: string; title: string; at: string; date: string; thumbnail: string };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'" };
const decode = (s: string) => s.replace(/&(amp|lt|gt|quot|#39|apos);/g, (_, name: string) => ENTITIES[name]);

/**
 * The newest public videos on the YouTube channel, newest first.
 * Reads the channel's public feed, so no key is needed. Checked again every 30 minutes.
 * Unlisted and private videos are never in the feed. Returns an empty list if YouTube can't be reached.
 */
export async function getVideos(): Promise<Video[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 1800, expire: 604800 });

  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${site.youtube.channelId}`);
    if (!res.ok) return [];
    const entries = (await res.text()).split("<entry>").slice(1);

    const videos = await Promise.all(
      entries.map(async (entry) => {
        const id = entry.match(/<yt:videoId>([\w-]+)</)?.[1];
        const title = entry.match(/<title>([^<]+)</)?.[1];
        const published = entry.match(/<published>([^<]+)</)?.[1];
        if (!id || !title || !published) return null;
        return {
          id,
          title: decode(title),
          at: published,
          date: new Intl.DateTimeFormat("en-US", {
            timeZone: site.timezone,
            month: "short",
            day: "numeric",
            year: "numeric",
          }).format(new Date(published)),
          thumbnail: await bestThumbnail(id),
        };
      }),
    );
    return videos.filter((v) => v !== null);
  } catch {
    return [];
  }
}

/** The sharp version only exists for HD uploads, so fall back to the one every video has. */
async function bestThumbnail(id: string): Promise<string> {
  const base = `https://i.ytimg.com/vi/${id}`;
  try {
    const res = await fetch(`${base}/maxresdefault.jpg`, { method: "HEAD" });
    if (res.ok) return `${base}/maxresdefault.jpg`;
  } catch {}
  return `${base}/hqdefault.jpg`;
}

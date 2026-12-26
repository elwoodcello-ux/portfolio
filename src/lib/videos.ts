import { cacheLife } from "next/cache";
import { site } from "@/content/site";

export type Video = { id: string; title: string; at: string; date: string; thumbnail: string };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'" };
const decode = (s: string) => s.replace(/&(amp|lt|gt|quot|#39|apos);/g, (_, name: string) => ENTITIES[name]);

/**
 * The newest public videos on the YouTube channel, newest first.
 * Reads the channel's public feed, so no key is needed. Checked again every 30 minutes.
 * Unlisted and private videos are never in the feed. That feed is sometimes down, so when it can't be
 * read this uses the saved list in site.ts and checks again after 5 minutes.
 */
export async function getVideos(): Promise<Video[]> {
  "use cache";

  const feed = await readFeed();
  if (feed) cacheLife({ stale: 300, revalidate: 1800, expire: 604800 });
  else cacheLife({ stale: 300, revalidate: 300, expire: 604800 });

  return Promise.all(
    (feed ?? site.youtube.saved).map(async ({ id, title, at }) => ({
      id,
      title,
      at,
      date: new Intl.DateTimeFormat("en-US", {
        timeZone: site.timezone,
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(new Date(at)),
      thumbnail: await bestThumbnail(id),
    })),
  );
}

/** Tries the channel feed and the uploads playlist feed, which list the same videos, a few times each. */
async function readFeed(): Promise<Pick<Video, "id" | "title" | "at">[] | null> {
  const { channelId } = site.youtube;
  const queries = [`channel_id=${channelId}`, `playlist_id=UU${channelId.slice(2)}`];

  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const res = await fetch(`https://www.youtube.com/feeds/videos.xml?${queries[attempt % 2]}`, {
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const videos = (await res.text())
          .split("<entry>")
          .slice(1)
          .flatMap((entry) => {
            const id = entry.match(/<yt:videoId>([\w-]+)</)?.[1];
            const title = entry.match(/<title>([^<]+)</)?.[1];
            const at = entry.match(/<published>([^<]+)</)?.[1];
            return id && title && at ? [{ id, title: decode(title), at }] : [];
          });
        if (videos.length > 0) return videos;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return null;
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

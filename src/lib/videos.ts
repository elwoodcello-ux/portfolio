import { cacheLife } from "next/cache";
import { site } from "@/content/site";

export type Video = { id: string; title: string; at: string; date: string; thumbnail: string };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'" };
const decode = (s: string) => s.replace(/&(amp|lt|gt|quot|#39|apos);/g, (_, name: string) => ENTITIES[name]);

/**
 * The newest public videos on the YouTube channel, newest first. Checked again every 30 minutes.
 * Uses YouTube's official API when YOUTUBE_API_KEY is set, because the public feed is often down.
 * Without a key, or if the API fails, it tries the feed. If both fail it uses the saved list in
 * site.ts and checks again after 5 minutes.
 */
export async function getVideos(): Promise<Video[]> {
  "use cache";

  const found = (await readApi()) ?? (await readFeed());
  if (found) cacheLife({ stale: 300, revalidate: 1800, expire: 604800 });
  else cacheLife({ stale: 300, revalidate: 300, expire: 604800 });

  return Promise.all(
    (found ?? site.youtube.saved).map(async ({ id, title, at }) => ({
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

type Entry = Pick<Video, "id" | "title" | "at">;

/** Every channel has an uploads playlist, whose id is the channel id with UU in place of UC. */
const uploadsPlaylist = () => `UU${site.youtube.channelId.slice(2)}`;

/** Reads the uploads playlist from the official YouTube Data API. Null without a key or on any error. */
async function readApi(): Promise<Entry[] | null> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return null;
  type Item = {
    snippet: { title: string };
    contentDetails: { videoId: string; videoPublishedAt?: string };
    status: { privacyStatus: string };
  };
  const query = new URLSearchParams({
    part: "snippet,contentDetails,status",
    playlistId: uploadsPlaylist(),
    maxResults: "15",
  });
  try {
    const res = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${query}`, {
      headers: { "X-Goog-Api-Key": key },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error("YouTube API answered", res.status);
      return null;
    }
    const videos = ((await res.json()) as { items?: Item[] }).items?.flatMap((i) => {
      const at = i.contentDetails.videoPublishedAt;
      return at && i.status.privacyStatus === "public"
        ? [{ id: i.contentDetails.videoId, title: i.snippet.title, at }]
        : [];
    });
    return videos?.length ? videos.sort((a, b) => b.at.localeCompare(a.at)) : null;
  } catch {
    return null;
  }
}

/** Tries the channel feed and the uploads playlist feed, which list the same videos, a few times each. */
async function readFeed(): Promise<Entry[] | null> {
  const { channelId } = site.youtube;
  const queries = [`channel_id=${channelId}`, `playlist_id=${uploadsPlaylist()}`];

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

import { ArrowUpRight } from "lucide-react";
import { site } from "@/content/site";
import { cn } from "@/lib/cn";
import { getVideos, type Video } from "@/lib/videos";
import { Reveal } from "./motion";
import { Container, SectionHeading } from "./ui";

/** Latest YouTube uploads: the newest one large, up to three more below. Hides itself when there are none. */
export async function Videos() {
  const [latest, ...older] = (await getVideos()).slice(0, 4);
  if (!latest) return null;

  return (
    <section id="videos" aria-labelledby="videos-heading" className="py-20 sm:py-28">
      <Container>
        <Reveal>
          <SectionHeading id="videos" label="Videos" meta="YouTube" title="Thinking out loud." />
        </Reveal>

        <Reveal className="grid gap-8 lg:grid-cols-12 lg:gap-16">
          <Thumbnail video={latest} className="lg:col-span-7" />
          <div className="lg:col-span-5 lg:self-center">
            <p className="font-mono text-xs text-subtle">Latest · {latest.date}</p>
            <h3 className="mt-3 font-display text-2xl font-semibold leading-tight tracking-[-0.02em] text-fg sm:text-3xl">
              <a href={watch(latest)} target="_blank" rel="noopener">
                <span className="link-underline">{latest.title}</span>
              </a>
            </h3>
            <p className="mt-4 max-w-[46ch] text-[15px] leading-relaxed text-muted sm:text-base sm:leading-relaxed">
              {site.youtube.blurb}
            </p>
            <a
              href={site.youtube.href}
              target="_blank"
              rel="noopener"
              className="mt-6 inline-flex items-center gap-2 py-1 font-mono text-xs text-fg"
            >
              <span className="link-underline">All videos on YouTube</span>
              <ArrowUpRight aria-hidden="true" className="size-3.5 text-accent" />
            </a>
          </div>
        </Reveal>

        {older.length > 0 ? (
          <ul className="mt-14 grid gap-8 border-t border-line pt-10 sm:grid-cols-3">
            {older.map((v) => (
              <li key={v.id}>
                <Reveal>
                  <Thumbnail video={v} />
                  <p className="mt-4 font-mono text-xs text-subtle">{v.date}</p>
                  <h3 className="mt-1.5 font-medium leading-snug text-fg">
                    <a href={watch(v)} target="_blank" rel="noopener">
                      <span className="link-underline">{v.title}</span>
                    </a>
                  </h3>
                </Reveal>
              </li>
            ))}
          </ul>
        ) : null}
      </Container>
    </section>
  );
}

const watch = (v: Video) => `https://www.youtube.com/watch?v=${v.id}`;

/** The title next to it is the real link, so this one is hidden from keyboards and screen readers. */
function Thumbnail({ video, className }: { video: Video; className?: string }) {
  return (
    <a
      href={watch(video)}
      target="_blank"
      rel="noopener"
      tabIndex={-1}
      aria-hidden="true"
      className={cn("group relative block aspect-video overflow-hidden border border-line bg-bg-elev", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- YouTube already serves these sized and cached */}
      <img
        src={video.thumbnail}
        alt=""
        loading="lazy"
        className="size-full object-cover transition-transform duration-700 ease-out-expo group-hover:scale-[1.03]"
      />
    </a>
  );
}

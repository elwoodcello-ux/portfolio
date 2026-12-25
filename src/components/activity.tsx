import { CirclePlay } from "lucide-react";
import { getWeek, type RepoWork } from "@/lib/activity";
import { GitHubIcon, LeetCodeIcon } from "./icons";
import { Reveal } from "./motion";
import { Container, SectionHeading } from "./ui";
import { WeekBars } from "./week-bars";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Live feed of the last seven days. Hides itself when there's nothing to show. */
export async function Activity() {
  const week = await getWeek();
  const active = week.filter((d) => d.repos.length + d.solves.length + d.videos.length > 0).reverse();
  if (active.length === 0) return null;

  const commits = week.reduce((n, d) => n + d.repos.reduce((m, r) => m + r.commits, 0), 0);
  const solved = week.reduce((n, d) => n + d.solves.length, 0);
  const videos = week.reduce((n, d) => n + d.videos.length, 0);
  const summary = [commits && plural(commits, "commit"), solved && `${solved} solved`, videos && plural(videos, "video")]
    .filter(Boolean)
    .join(" · ");

  return (
    <section id="activity" aria-labelledby="activity-heading" className="py-20 sm:py-28">
      <Container>
        <Reveal>
          <SectionHeading id="activity" label="Activity" meta={summary} title="This week." />
        </Reveal>

        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
            <WeekBars days={week.map(({ key, weekday, total }) => ({ key, weekday, total }))} />
          </div>

          <ol className="border-t border-line lg:col-span-8">
            {active.map((day) => (
              <li key={day.key} className="border-b border-line py-7">
                <Reveal className="grid gap-x-8 gap-y-5 sm:grid-cols-[6rem_1fr]">
                  <p className="font-mono text-xs leading-7 text-subtle">
                    {day.weekday}, {day.label}
                  </p>
                  <ul className="space-y-6">
                    {day.videos.map((v) => (
                      <li key={v.id} className="grid grid-cols-[1.25rem_1fr] gap-3">
                        <CirclePlay aria-hidden="true" className="mt-1.5 size-4 text-accent" />
                        <div>
                          <p className="text-lg font-medium leading-7 text-fg">Posted a video</p>
                          <a
                            href={`https://www.youtube.com/watch?v=${v.id}`}
                            target="_blank"
                            rel="noopener"
                            className="mt-1.5 inline-block text-[15px] leading-6 text-muted transition-colors hover:text-fg"
                          >
                            <span className="link-underline">{v.title}</span>
                          </a>
                        </div>
                      </li>
                    ))}
                    {day.solves.length > 0 ? (
                      <li className="grid grid-cols-[1.25rem_1fr] gap-3">
                        <LeetCodeIcon className="mt-1.5 size-4 text-accent" />
                        <div>
                          <p className="text-lg font-medium leading-7 text-fg">
                            Solved {plural(day.solves.length, "LeetCode problem")}
                          </p>
                          <ul className="mt-1.5 space-y-1 text-[15px] leading-6 text-muted">
                            {day.solves.map((s) => (
                              <li key={s.problem} className="pb-2 sm:flex sm:items-baseline sm:justify-between sm:gap-6 sm:pb-0">
                                <span>{s.title}</span>
                                <span className="flex gap-4 font-mono text-xs text-subtle">
                                  <SolveLink href={s.problem} label="problem" title={s.title} />
                                  <SolveLink href={s.solution} label="solution" title={s.title} />
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </li>
                    ) : null}
                    {day.repos.map((r) => (
                      <RepoRow key={r.name} repo={r} />
                    ))}
                  </ul>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}

function SolveLink({ href, label, title }: { href: string; label: string; title: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      aria-label={`${title}, ${label}`}
      className="link-underline py-1 transition-colors hover:text-fg"
    >
      {label}
    </a>
  );
}

function RepoRow({ repo: r }: { repo: RepoWork }) {
  const counts = [
    r.commits > 0 && plural(r.commits, "commit"),
    r.merged > 0 && `${plural(r.merged, "pull request")} merged`,
  ].filter(Boolean);

  return (
    <li className="grid grid-cols-[1.25rem_1fr] gap-3">
      <GitHubIcon className="mt-1.5 size-4 text-accent" />
      <div>
        <a href={r.href} target="_blank" rel="noopener" className="text-lg font-medium leading-7 text-fg">
          <span className="link-underline">{r.name}</span>
        </a>
        <p className="mt-1 font-mono text-xs text-subtle">{counts.join(" · ")}</p>
        {r.notes.length > 0 ? (
          <ul className="mt-1.5 space-y-1 text-[15px] leading-6 text-muted">
            {r.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </li>
  );
}

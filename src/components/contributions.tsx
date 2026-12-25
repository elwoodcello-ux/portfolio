import { site } from "@/content/site";
import { cn } from "@/lib/cn";
import { getContributions, type ContributionDay } from "@/lib/contributions";
import { Reveal } from "./motion";
import { Container } from "./ui";

const LEVELS = ["bg-line", "bg-accent/30", "bg-accent/50", "bg-accent/75", "bg-accent"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const monthOf = (week: ContributionDay[]) => Number(week[0].date.slice(5, 7)) - 1;

/** A year of GitHub contributions. Hides itself if GitHub can't be reached. */
export async function Contributions() {
  const data = await getContributions();
  if (!data) return null;
  const { total, weeks } = data;
  const columns = { gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` };

  // Name a month above its first full week, skipping one squeezed against either edge.
  const label = (i: number) =>
    i > 0 && i < weeks.length - 2 && monthOf(weeks[i]) !== monthOf(weeks[i - 1]) ? MONTHS[monthOf(weeks[i])] : null;

  return (
    <section aria-label="GitHub contributions" className="pb-20 sm:pb-28">
      <Container>
        <Reveal className="border border-line p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 font-mono text-xs">
            <a href={site.links.github} target="_blank" rel="noopener" className="text-fg">
              <span className="link-underline">{total} GitHub contributions in the last year</span>
            </a>
            <p aria-hidden="true" className="flex items-center gap-1 text-subtle">
              <span className="mr-1">less</span>
              {LEVELS.map((c) => (
                <span key={c} className={cn("size-2.5 rounded-[2px]", c)} />
              ))}
              <span className="ml-1">more</span>
            </p>
          </div>

          <div aria-hidden="true" className="mt-6">
            <div className="grid h-5 gap-[2px] font-mono text-[10px] text-subtle sm:gap-[3px]" style={columns}>
              {weeks.map((week, i) => (
                <span
                  key={week[0].date}
                  className={cn("overflow-visible whitespace-nowrap", monthOf(week) % 2 === 1 && "max-sm:invisible")}
                >
                  {label(i)}
                </span>
              ))}
            </div>
            <div className="grid gap-[2px] sm:gap-[3px]" style={columns}>
              {weeks.map((week) => (
                <div key={week[0].date} className="grid grid-rows-7 gap-[2px] sm:gap-[3px]">
                  {week.map((d) => (
                    <span key={d.date} title={d.date} className={cn("aspect-square rounded-[2px]", LEVELS[d.level])} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}

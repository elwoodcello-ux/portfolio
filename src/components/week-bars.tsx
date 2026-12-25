"use client";

import { motion } from "motion/react";
import { EASE_OUT } from "./motion";

/** Seven bars, one per day, that grow in from the baseline. */
export function WeekBars({ days }: { days: { key: string; weekday: string; total: number }[] }) {
  const max = Math.max(...days.map((d) => d.total), 1);
  return (
    <ol className="grid grid-cols-7 gap-2 sm:gap-3">
      {days.map((d, i) => (
        <li key={d.key}>
          <div aria-hidden="true" className="flex h-28 items-end border-b border-line-strong">
            {d.total > 0 ? (
              <motion.span
                className="block w-full origin-bottom bg-accent"
                style={{ height: `${Math.max((d.total / max) * 100, 6)}%` }}
                initial={{ scaleY: 0 }}
                whileInView={{ scaleY: 1 }}
                viewport={{ once: true, margin: "0px 0px -10% 0px" }}
                transition={{ duration: 0.9, delay: i * 0.07, ease: EASE_OUT }}
              />
            ) : null}
          </div>
          <p className="mt-2 text-center font-mono text-[11px] text-subtle">
            {d.weekday}
            <span className="sr-only">: {d.total} commits, solves and videos</span>
          </p>
        </li>
      ))}
    </ol>
  );
}

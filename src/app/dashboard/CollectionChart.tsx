"use client";

import { useState } from "react";
import { compactINR, fullINR } from "./format";
import styles from "./dashboard.module.css";

export type Bar = { key: string; tick: string; label: string; amount: number; count: number };

/** Rounds the top of the scale up to 1, 2, 2.5 or 5 times a power of ten. */
function niceTop(highest: number) {
  if (highest <= 0) return 0;
  const power = 10 ** Math.floor(Math.log10(highest));
  return [1, 2, 2.5, 5, 10].map(step => step * power).find(top => top >= highest) ?? highest;
}

export default function CollectionChart({ bars, tickEvery, caption }: { bars: Bar[]; tickEvery: number; caption: string }) {
  const [active, setActive] = useState<number | null>(null);
  const top = niceTop(Math.max(0, ...bars.map(bar => bar.amount)));
  const shown = active === null ? undefined : bars[active];
  const move = (step: number) => setActive(index =>
    Math.min(bars.length - 1, Math.max(0, index === null ? bars.length - 1 : index + step)));

  if (!top) return <p className={styles.empty}>No fee receipts in this period.</p>;

  return (
    <figure className={styles.chart}>
      <div className={styles.scale} aria-hidden="true">
        {[1, 0.5, 0].map(part => <span key={part} style={{ bottom: `${part * 100}%` }}>{compactINR(top * part)}</span>)}
      </div>
      <div className={styles.plot} tabIndex={0} role="group" aria-label={`${caption}. Use the left and right arrow keys to read each value.`}
        onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)}
        onKeyDown={event => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }}>
        {bars.map((bar, index) => (
          <div key={bar.key} className={styles.slot} data-active={index === active || undefined} data-last={index === bars.length - 1 || undefined}
            onPointerEnter={() => setActive(index)} onPointerDown={() => setActive(index)}>
            <i style={{ height: `${bar.amount / top * 100}%` }} />
            {(bars.length - 1 - index) % tickEvery === 0 && <span aria-hidden="true" data-minor={(bars.length - 1 - index) % (tickEvery * 2) !== 0 || undefined}>{bar.tick}</span>}
          </div>
        ))}
        {shown && active !== null && (
          <div className={styles.tip} role="status"
            style={{ left: `clamp(76px, ${(active + 0.5) / bars.length * 100}%, calc(100% - 76px))` }}>
            <strong>{fullINR(shown.amount)}</strong>
            <span>{shown.label}</span>
            <span>{shown.count} {shown.count === 1 ? "receipt" : "receipts"}</span>
          </div>
        )}
      </div>
      <div className="sr-only"><table>
        <caption>{caption}</caption>
        <thead><tr><th>Period</th><th>Collected</th><th>Receipts</th></tr></thead>
        <tbody>{bars.map(bar => <tr key={bar.key}><td>{bar.label}</td><td>{fullINR(bar.amount)}</td><td>{bar.count}</td></tr>)}</tbody>
      </table></div>
    </figure>
  );
}

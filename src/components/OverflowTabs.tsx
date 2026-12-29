"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";

type Tab = { id: string; label: string; icon: LucideIcon };

const GAP = 4;
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const tabClass = (active: boolean) =>
  `flex shrink-0 items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${active
    ? "text-blue-600 border-b-2 border-blue-600 bg-blue-50/50"
    : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"}`;

/** Shows the tabs that fit and puts the rest in a "More" dropdown, instead of a scroll bar. */
export default function OverflowTabs({ tabs, active, onSelect }: { tabs: Tab[]; active: string; onSelect: (id: string) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const sizer = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(tabs.length);
  const [open, setOpen] = useState(false);

  useBrowserLayoutEffect(() => {
    const measure = () => {
      const widths = [...sizer.current!.children].map(child => (child as HTMLElement).offsetWidth + GAP);
      // The last child is the "More" button with the longest label it can carry.
      const more = widths.pop()!;
      const space = row.current!.clientWidth;
      if (widths.reduce((sum, width) => sum + width, -GAP) <= space) return setFits(widths.length);
      let used = more, count = 0;
      while (count < widths.length && used + widths[count] <= space) used += widths[count++];
      setFits(count);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row.current!);
    observer.observe(sizer.current!); // a web font arriving changes the widths
    return () => observer.disconnect();
  }, [tabs.length]);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !row.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const hidden = tabs.slice(fits);
  const current = hidden.find(tab => tab.id === active);
  const longest = tabs.reduce((a, b) => (b.label.length > a.label.length ? b : a));
  const face = (tab: Tab, on: boolean) => {
    const Icon = tab.icon;
    return <><Icon className={`w-4 h-4 ${on ? "text-blue-600" : "text-slate-400"}`} /><span>{tab.label}</span></>;
  };

  return (
    <div ref={row} className="relative min-w-0 flex-1">
      <div className="absolute inset-0 overflow-hidden invisible" aria-hidden="true">
        <div ref={sizer} className="flex w-max gap-1">
          {tabs.map(tab => <span key={tab.id} className={tabClass(false)}>{face(tab, false)}</span>)}
          <span className={tabClass(false)}>{face(longest, false)}<ChevronDown className="w-3.5 h-3.5" /></span>
        </div>
      </div>
      <div className="flex items-center gap-1 py-1">
        {tabs.slice(0, fits).map(tab => (
          <button key={tab.id} type="button" aria-current={active === tab.id ? "page" : undefined}
            onClick={() => onSelect(tab.id)} className={tabClass(active === tab.id)}>
            {face(tab, active === tab.id)}
          </button>
        ))}
        {hidden.length > 0 && (
          <div className="relative">
            <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)} className={tabClass(Boolean(current))}>
              {current ? face(current, true) : <span>More</span>}
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
            {open && (
              <div className={`absolute top-full z-40 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl ${fits === 0 ? "left-0" : "right-0"}`}>
                {hidden.map(tab => (
                  <button key={tab.id} type="button" aria-current={active === tab.id ? "page" : undefined}
                    onClick={() => { onSelect(tab.id); setOpen(false); }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold cursor-pointer ${
                      active === tab.id ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}>
                    {face(tab, active === tab.id)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

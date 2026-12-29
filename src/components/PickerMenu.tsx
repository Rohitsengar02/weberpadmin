"use client";

import { useId, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ChevronDown, Search } from "lucide-react";

type Option = { value: string; label: string };

const SHOWN = 8;

/**
 * A dropdown for lists too long to show at once, such as every student or book.
 * It shows the first matches and narrows as you type, so it never needs a scroll bar.
 */
export default function PickerMenu({ value, options, placeholder, searchLabel, onChange, required, className = "" }: {
  value: string;
  options: Option[];
  placeholder: string;
  searchLabel: string;
  onChange: (value: string) => void;
  required?: boolean;
  className?: string;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const selected = useMemo(() => options.find(option => option.value === value), [options, value]);
  const matches = useMemo(() => {
    if (!open) return [];
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return words.length
      ? options.filter(option => { const label = option.label.toLowerCase(); return words.every(word => label.includes(word)); })
      : options;
  }, [open, options, query]);
  const shown = matches.slice(0, SHOWN);

  // The panel is in the browser's top layer, so a dialog cannot cut it off.
  const show = () => {
    const box = button.current!.getBoundingClientRect();
    const width = Math.min(Math.max(box.width, 300), innerWidth - 16);
    const below = innerHeight - box.bottom;
    const style = panel.current!.style;
    style.width = `${width}px`;
    style.left = `${Math.max(8, Math.min(box.left, innerWidth - width - 8))}px`;
    style.top = below >= 400 || below >= box.top ? `${box.bottom + 6}px` : "auto";
    style.bottom = style.top === "auto" ? `${innerHeight - box.top + 6}px` : "auto";
    // Drawn at once so that the first keys typed are not lost
    flushSync(() => { setQuery(""); setActive(0); setOpen(true); });
    panel.current!.showPopover();
    field.current!.focus();
  };
  const choose = (option: Option) => {
    panel.current!.hidePopover();
    button.current!.focus();
    onChange(option.value);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive(index => Math.max(0, Math.min(shown.length - 1, index + (event.key === "ArrowDown" ? 1 : -1))));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (shown[active]) choose(shown[active]);
    }
  };

  return (
    <div className="relative min-w-0 flex-1">
      <button ref={button} type="button" aria-haspopup="listbox" aria-expanded={open}
        aria-label={selected ? `${searchLabel}: ${selected.label}` : placeholder}
        onClick={() => (open ? panel.current!.hidePopover() : show())}
        className={`flex w-full items-center justify-between gap-2 text-left cursor-pointer ${className}`}>
        <span className="truncate">{selected?.label ?? placeholder}</span>
        <ChevronDown className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {required && (
        <input required tabIndex={-1} aria-hidden="true" value={value} onChange={() => {}}
          className="absolute inset-x-0 bottom-0 h-px w-full opacity-0 pointer-events-none" />
      )}
      <div ref={panel} popover="auto" className="maya-picker" onToggle={event => setOpen(event.newState === "open")}>
        {open && (
          <>
            <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2.5">
              <Search className="w-4 h-4 shrink-0 text-slate-400" />
              <input ref={field} role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-label={searchLabel}
                aria-activedescendant={shown[active] ? `${id}-${active}` : undefined}
                value={query} placeholder={searchLabel} onKeyDown={onKeyDown}
                onChange={event => { setQuery(event.target.value); setActive(0); }}
                className="w-full bg-transparent text-sm font-semibold text-slate-800 outline-none placeholder:text-slate-400" />
            </div>
            <div id={`${id}-list`} role="listbox" aria-label={searchLabel} className="p-1.5">
              {shown.map((option, index) => (
                <button key={option.value} id={`${id}-${index}`} type="button" role="option" tabIndex={-1}
                  aria-selected={option.value === value}
                  onMouseMove={() => { if (index !== active) setActive(index); }} onClick={() => choose(option)}
                  className={`block w-full truncate rounded-lg px-3 py-2 text-left text-xs font-bold cursor-pointer ${
                    index === active ? "bg-blue-50 text-blue-700" : "text-slate-700"}`}>
                  {option.label}
                </button>
              ))}
              {shown.length === 0 && <p className="px-3 py-3 text-xs font-semibold text-slate-500">Nothing matches “{query}”.</p>}
            </div>
            {matches.length > shown.length && (
              <p className="border-t border-slate-100 px-4 py-2 text-xs font-semibold text-slate-500">
                {(matches.length - shown.length).toLocaleString("en-IN")} more. Type to narrow the list.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Shows the last known answer for a read immediately, then checks the server in
// the background and re-renders the page only if something changed.
//
// Copies live in this tab only (memory plus sessionStorage, so a reload is fast
// too) and are dropped on every write, sign-in, sign-out and expired session.
// Fee amounts from before a payment are therefore never shown after it.

type Entry = { body: string; checkedAt: number };

const PREFIX = "maya:live:";
const MAX_STORED = 3_500_000; // characters per entry kept across a reload
const MAX_AGE = 30 * 60_000; // older copies are ignored
const JUST_CHECKED = 2_000; // do not ask again right after an answer
const REFERENCE_AGE = 60_000;

const entries = new Map<string, Entry>();
const pending = new Map<string, Promise<Response>>();
const listeners = new Set<(url: string | null) => void>();
// Bumped by every write so that a read started before it is never stored.
let generation = 0;
let channel: BroadcastChannel | undefined;

function store(url: string, entry: Entry) {
  entries.set(url, entry);
  try {
    if (entry.body.length <= MAX_STORED) sessionStorage.setItem(PREFIX + url, JSON.stringify(entry));
    else sessionStorage.removeItem(PREFIX + url);
  } catch { /* Storage can be full or disabled. Memory still works. */ }
}

function lookup(url: string): Entry | undefined {
  let entry = entries.get(url);
  if (!entry) {
    try {
      const raw = sessionStorage.getItem(PREFIX + url);
      if (raw) {
        entry = JSON.parse(raw) as Entry;
        entries.set(url, entry);
      }
    } catch { /* Treat unreadable storage as a miss. */ }
  }
  return entry && Date.now() - entry.checkedAt < MAX_AGE ? entry : undefined;
}

// Older pages keep their own copies of students and fees in browser storage.
const FEE_COPIES = /^(mayacollage_(finance_master|students)_cache|maya_student_detail_|maya_course_detail_|admin_dashboard_cache|maya_transport_students_cache|maya_students_cache|statement_cache_)/;
const ALL_COPIES = /^(mayacollage_|maya_).*(_cache|_detail_)|^admin_dashboard_cache|^statement_cache_/;

function removeKeys(matches: (key: string) => boolean) {
  for (const area of ["localStorage", "sessionStorage"] as const) {
    try {
      for (const key of Object.keys(window[area])) if (matches(key)) window[area].removeItem(key);
    } catch { /* Storage can be disabled. */ }
  }
}

function clear(everything = false) {
  generation++;
  entries.clear();
  pending.clear();
  const copies = everything ? ALL_COPIES : FEE_COPIES;
  removeKeys(key => key.startsWith(PREFIX) || copies.test(key));
}

function toResponse(body: string) {
  return new Response(body, { headers: { "Content-Type": "application/json" } });
}

function load(url: string, refresh = false): Promise<Response> {
  const shared = !refresh && pending.get(url);
  if (shared) return shared.then(response => response.clone());
  const startedIn = generation;
  const target = refresh ? url + (url.includes("?") ? "&" : "?") + "refresh=true&bust=true" : url;
  const task = (async () => {
    const response = await fetch(target, { cache: "no-store" });
    if (response.status === 401) clear(true);
    if (!response.ok) return response;
    const body = await response.text();
    if (startedIn === generation) {
      const changed = lookup(url)?.body !== body;
      store(url, { body, checkedAt: Date.now() });
      if (changed) for (const listener of [...listeners]) listener(url);
    }
    return toResponse(body);
  })();
  pending.set(url, task);
  const done = () => { if (pending.get(url) === task) pending.delete(url); };
  task.then(done, done);
  return task.then(response => response.clone());
}

/**
 * For list and dashboard pages. Returns [liveFetch, version]. liveFetch answers
 * from the last copy when there is one; version changes when newer data arrived,
 * so put it in the dependencies of the effect that loads the page.
 * Do not use it for a form's own record: a reload would discard typed changes.
 */
export function useLiveFetch() {
  const [version, setVersion] = useState(0);
  // URLs this page has shown from a copy and that may turn out to be outdated.
  const shown = useRef(new Set<string>());

  useEffect(() => {
    const listener = (url: string | null) => {
      if (url === null ? shown.current.size : shown.current.has(url)) setVersion(value => value + 1);
    };
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, []);

  const liveFetch = useCallback(async (url: string, refresh = false): Promise<Response> => {
    const entry = refresh ? undefined : lookup(url);
    if (!entry) {
      // The caller receives this answer directly, so it needs no second render.
      shown.current.delete(url);
      const response = await load(url, refresh);
      shown.current.add(url);
      return response;
    }
    shown.current.add(url);
    if (Date.now() - entry.checkedAt > JUST_CHECKED) void load(url).catch(() => {});
    return toResponse(entry.body);
  }, []);

  return [liveFetch, version] as const;
}

/** For branch, course and staff pickers inside forms: a copy up to a minute old, otherwise the server. */
export async function referenceFetch(url: string): Promise<Response> {
  const entry = lookup(url);
  return entry && Date.now() - entry.checkedAt < REFERENCE_AGE ? toResponse(entry.body) : load(url);
}

/** What a student profile loads. The student, receipts and statement skip the server cache. */
export function studentProfileUrls(id: string) {
  return {
    branches: "/api/branches",
    courses: "/api/courses",
    student: `/api/students/${id}?refresh=true`,
    transactions: `/api/finance/transactions?studentId=${id}&refresh=true`,
    buses: "/api/transport/buses",
    categories: "/api/finance/categories",
    statement: `/api/finance/student-account/${id}?nocache=true`
  };
}

/** Loads a page's data before it is opened. */
export function prefetchData(url: string) {
  const entry = lookup(url);
  return entry && Date.now() - entry.checkedAt < REFERENCE_AGE
    ? Promise.resolve() : load(url).then(() => {}, () => {});
}

/** Drops every copy when any page writes, whichever way that page calls fetch. */
export function watchWrites() {
  const marked = window as typeof window & { mayaWritesWatched?: boolean };
  if (marked.mayaWritesWatched) return;
  marked.mayaWritesWatched = true;
  // Earlier versions kept fee records on the computer. Nothing reads them now.
  removeKeys(key => /^(mayacollage_finance_master_cache|maya_student_detail_)/.test(key));

  if ("BroadcastChannel" in window) {
    channel = new BroadcastChannel("maya:writes");
    channel.onmessage = event => {
      clear(event.data === "session");
      for (const listener of [...listeners]) listener(null);
    };
  }

  const original = window.fetch;
  window.fetch = async (input, init) => {
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    if (method === "GET" || method === "HEAD") return original(input, init);
    const target = new URL(input instanceof Request ? input.url : String(input), location.href);
    if (target.origin !== location.origin || !target.pathname.startsWith("/api/")) return original(input, init);
    const session = /^\/api\/auth\/(login|logout)$/.test(target.pathname);
    clear(session);
    try {
      return await original(input, init);
    } finally {
      // Again afterwards: a read that ran during the write may hold old values.
      clear(session);
      channel?.postMessage(session ? "session" : "write");
    }
  };
}

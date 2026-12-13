"use client";

import { useSyncExternalStore } from "react";
import { ALL_ENTRIES, PROBLEMS_BY_KEY } from "./sheet";
import { STORAGE_KEY } from "./storageKey";

/** Revisit intervals in days: 1st, 2nd, 3rd revisit. After the 3rd, the problem leaves the queue. */
export const REVISIT_DAYS = [3, 7, 21] as const;
const DAY = 86_400_000;

export interface Revisit {
  stage: number; // index into REVISIT_DAYS
  due: number; // epoch ms
}

export interface Entry {
  solvedAt: number;
  revisit?: Revisit;
  revisedCount?: number;
}

export interface Extra {
  key: string; // platform:slug
  url: string;
  title: string;
  platform: string;
  solvedAt: number;
}

export type LogKind = "solved" | "unsolved" | "revised" | "revisit-on" | "revisit-off" | "extra";
export interface LogEvent {
  t: number;
  kind: LogKind;
  key: string;
}

export interface State {
  v: 1;
  /** Sheet the map and problems views show; undefined = the first registered sheet. */
  activeSheet?: string;
  solved: Record<string, Entry>;
  extras: Extra[];
  log: LogEvent[];
  /** Epoch ms of the last local change; account sync keeps whichever copy is newer. */
  updatedAt?: number;
}

const EMPTY: State = { v: 1, solved: {}, extras: [], log: [] };

/** Maps old sheet-scoped fallback keys (`sheet:n`) to canonical keys when a problem gains a practice link. */
const LEGACY_KEYS = new Map<string, string>();
for (const p of ALL_ENTRIES) {
  const fallback = `${p.sheetId}:${p.n}`;
  if (p.key !== fallback) LEGACY_KEYS.set(fallback, p.key);
}

let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      state = EMPTY;
      return;
    }
    const parsed = JSON.parse(raw) as State;
    state = parsed && parsed.v === 1 ? normalizeState(parsed) : EMPTY;
  } catch {
    /* storage blocked or corrupt: start empty, never crash */
  }
}

/** Sanitize shape, migrate legacy fallback keys, and promote off-sheet solves whose problem has since joined a sheet. */
function normalizeState(raw: State): State {
  const rawSolved = raw.solved && typeof raw.solved === "object" && !Array.isArray(raw.solved) ? raw.solved : {};
  const rawExtras = Array.isArray(raw.extras) ? raw.extras : [];
  const rawLog = Array.isArray(raw.log) ? raw.log : [];

  const solved: Record<string, Entry> = {};
  for (const [k, entry] of Object.entries(rawSolved)) {
    const canonical = LEGACY_KEYS.get(k) ?? k;
    if (!solved[canonical] || canonical === k) solved[canonical] = entry;
  }
  const extras: Extra[] = [];
  for (const x of rawExtras) {
    if (PROBLEMS_BY_KEY.has(x.key)) solved[x.key] ??= { solvedAt: x.solvedAt };
    else extras.push(x);
  }
  const log = rawLog.map((e) => {
    const canonical = LEGACY_KEYS.get(e.key);
    return canonical ? { ...e, key: canonical } : e;
  });
  return { ...EMPTY, ...raw, solved, extras, log };
}

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* quota or private mode: state still lives for this session */
  }
}

function set(next: State) {
  commit({ ...next, updatedAt: Date.now() });
}

function commit(next: State) {
  state = next;
  persist();
  listeners.forEach((l) => l());
}

/** Current progress, read outside React (account sync). */
export function getState(): State {
  load();
  return state;
}

/** Replace progress with a copy from elsewhere (the account), keeping its updatedAt. */
export function replaceState(next: State) {
  load();
  commit(normalizeState(next));
}

/** Forget this device's progress (on sign-out; the account keeps its copy). */
export function clearState() {
  load();
  state = EMPTY;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode or blocked storage */
  }
  listeners.forEach((l) => l());
}

/** Listen for any progress change, outside React. */
export function onStateChange(cb: () => void): () => void {
  load();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function subscribe(cb: () => void) {
  load();
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== null && e.key !== STORAGE_KEY) return;
    loaded = false;
    load();
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot() {
  load();
  return state;
}
const getServerSnapshot = () => EMPTY;

export function useStore(): State {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** True once the client has read storage; lets views avoid flashing the empty state. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    (cb) => {
      cb();
      return () => {};
    },
    () => true,
    () => false,
  );
}

const withLog = (s: State, kind: LogKind, key: string): LogEvent[] =>
  [{ t: Date.now(), kind, key }, ...s.log].slice(0, 2000);

export function toggleSolved(key: string) {
  load();
  const s = state;
  if (s.solved[key]) {
    const { [key]: _gone, ...rest } = s.solved;
    set({ ...s, solved: rest, log: withLog(s, "unsolved", key) });
  } else {
    set({ ...s, solved: { ...s.solved, [key]: { solvedAt: Date.now() } }, log: withLog(s, "solved", key) });
  }
}

export function markSolved(key: string) {
  load();
  if (!state.solved[key]) toggleSolved(key);
}

export function toggleRevisit(key: string) {
  load();
  const s = state;
  const entry = s.solved[key] ?? { solvedAt: Date.now() };
  if (entry.revisit) {
    const { revisit: _r, ...rest } = entry;
    set({ ...s, solved: { ...s.solved, [key]: rest }, log: withLog(s, "revisit-off", key) });
  } else {
    const revisit = { stage: 0, due: Date.now() + REVISIT_DAYS[0] * DAY };
    set({ ...s, solved: { ...s.solved, [key]: { ...entry, revisit } }, log: withLog(s, "revisit-on", key) });
  }
}

/** Record a revisit: advance to the next interval, or retire the problem after the last one. */
export function markRevised(key: string) {
  load();
  const s = state;
  const entry = s.solved[key];
  if (!entry?.revisit) return;
  const nextStage = entry.revisit.stage + 1;
  const revisedCount = (entry.revisedCount ?? 0) + 1;
  const next: Entry =
    nextStage < REVISIT_DAYS.length
      ? { ...entry, revisedCount, revisit: { stage: nextStage, due: Date.now() + REVISIT_DAYS[nextStage] * DAY } }
      : { solvedAt: entry.solvedAt, revisedCount };
  set({ ...s, solved: { ...s.solved, [key]: next }, log: withLog(s, "revised", key) });
}

/** First visit: no sheet picked yet and nothing recorded, so ask which sheet to open. */
export function needsFirstSheet(s: State): boolean {
  return !s.activeSheet && Object.keys(s.solved).length === 0 && s.extras.length === 0;
}

export function setActiveSheet(id: string) {
  load();
  if (state.activeSheet !== id) set({ ...state, activeSheet: id });
}

export function addExtra(extra: Omit<Extra, "solvedAt">) {
  load();
  const s = state;
  if (s.extras.some((e) => e.key === extra.key)) return;
  set({ ...s, extras: [{ ...extra, solvedAt: Date.now() }, ...s.extras], log: withLog(s, "extra", extra.key) });
}

export function removeExtra(key: string) {
  load();
  set({
    ...state,
    extras: state.extras.filter((e) => e.key !== key),
    log: state.log.filter((e) => e.key !== key),
  });
}

/** Untick the given problems and drop their log entries; revisits go with them. Returns how many were solved. */
export function resetProblems(keys: Iterable<string>): number {
  load();
  const drop = new Set(keys);
  const solved = Object.fromEntries(Object.entries(state.solved).filter(([k]) => !drop.has(k)));
  const count = Object.keys(state.solved).length - Object.keys(solved).length;
  set({ ...state, solved, log: state.log.filter((e) => !drop.has(e.key)) });
  return count;
}

/** Wipe all progress: solves, revisits, off-sheet solves and the log. Keeps the open sheet. */
export function resetAll() {
  load();
  set({ ...EMPTY, activeSheet: state.activeSheet });
}

export function exportState(): string {
  load();
  return JSON.stringify(state, null, 1);
}

export function importState(json: string): { ok: true } | { ok: false; error: string } {
  load();
  try {
    const parsed = JSON.parse(json) as State;
    if (!parsed || parsed.v !== 1 || !parsed.solved || typeof parsed.solved !== "object" || Array.isArray(parsed.solved)) {
      return { ok: false, error: "That file isn't an all-AC export (missing version or solved list)." };
    }
    set(normalizeState(parsed));
    return { ok: true };
  } catch {
    return { ok: false, error: "Couldn't read that file as JSON. Export again from the log page and retry." };
  }
}

export const isDue = (e: Entry | undefined, now = Date.now()) => !!e?.revisit && e.revisit.due <= now;

export function daysUntil(t: number, now = Date.now()) {
  return Math.ceil((t - now) / DAY);
}

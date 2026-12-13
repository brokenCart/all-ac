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

export type LogKind = "solved" | "unsolved" | "revised" | "forgot" | "revisit-on" | "revisit-off" | "extra";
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

/** The last change that can be taken back, and the state it replaced. Valid only while nothing else has changed. */
export interface Undo {
  id: number;
  label: string;
  prev: State;
  after: State;
}
let undo: Undo | null = null;
let undoSeq = 0;
/** False once a write to localStorage has failed: progress then lives only in this tab. */
let storageOk = true;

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
    storageOk = true;
  } catch {
    /* quota or private mode: state still lives for this session, and the page says so */
    storageOk = false;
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

/** Apply a change and keep what it replaced, so the page can offer to take it back. */
function setUndoable(label: string, next: State) {
  const after = { ...next, updatedAt: Date.now() };
  undo = { id: ++undoSeq, label, prev: state, after };
  commit(after);
}

const undoSnapshot = () => {
  load();
  return undo && undo.after === state ? undo : null;
};

/** The change the page can still take back, or null once anything else has happened since. */
export function useUndo(): Undo | null {
  return useSyncExternalStore(subscribe, undoSnapshot, () => null);
}

/** Put back the state from before the last undoable change. */
export function undoLast() {
  load();
  if (!undo || undo.after !== state) return;
  const { prev } = undo;
  undo = null;
  set(prev);
}

export function dismissUndo() {
  undo = null;
  listeners.forEach((l) => l());
}

/** False when this browser refused the last save (storage full or blocked). */
export function useStorageOk(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => storageOk,
    () => true,
  );
}

const nameOf = (key: string) => PROBLEMS_BY_KEY.get(key)?.name ?? key;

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

/** Tick or untick one problem. Unticking drops its solve date and revisit, so it can be undone. */
export function toggleSolved(key: string) {
  load();
  const s = state;
  if (s.solved[key]) {
    const { [key]: _gone, ...rest } = s.solved;
    setUndoable(`unticked ${nameOf(key)}`, { ...s, solved: rest, log: withLog(s, "unsolved", key) });
  } else {
    set({ ...s, solved: { ...s.solved, [key]: { solvedAt: Date.now() } }, log: withLog(s, "solved", key) });
  }
}

/** Tick several problems at once (a range on the table); returns how many were newly solved. */
export function markManySolved(keys: Iterable<string>): number {
  load();
  const s = state;
  const t = Date.now();
  const solved = { ...s.solved };
  let log = s.log;
  let n = 0;
  for (const key of new Set(keys)) {
    if (solved[key]) continue;
    solved[key] = { solvedAt: t };
    log = [{ t, kind: "solved" as const, key }, ...log];
    n += 1;
  }
  if (n) setUndoable(`ticked ${n} problems`, { ...s, solved, log: log.slice(0, 2000) });
  return n;
}

export function markSolved(key: string) {
  load();
  if (!state.solved[key]) toggleSolved(key);
}

/** Queue a solved problem for its first revisit in REVISIT_DAYS[0] days. */
export function startRevisit(key: string) {
  load();
  const s = state;
  const entry = s.solved[key] ?? { solvedAt: Date.now() };
  if (entry.revisit) return;
  const revisit = { stage: 0, due: Date.now() + REVISIT_DAYS[0] * DAY };
  set({ ...s, solved: { ...s.solved, [key]: { ...entry, revisit } }, log: withLog(s, "revisit-on", key) });
}

/** Take a problem out of the revisit queue. */
export function cancelRevisit(key: string) {
  load();
  const s = state;
  const entry = s.solved[key];
  if (!entry?.revisit) return;
  const { revisit: _r, ...rest } = entry;
  setUndoable(`cancelled the revisit of ${nameOf(key)}`, {
    ...s,
    solved: { ...s.solved, [key]: rest },
    log: withLog(s, "revisit-off", key),
  });
}

/** Bring a scheduled revisit forward to now. */
export function reviseNow(key: string) {
  load();
  const s = state;
  const entry = s.solved[key];
  if (!entry?.revisit) return;
  set({ ...s, solved: { ...s.solved, [key]: { ...entry, revisit: { ...entry.revisit, due: Date.now() } } } });
}

/** Record a revisit that stuck: advance to the next interval, or retire the problem after the last one. */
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
  setUndoable(
    nextStage < REVISIT_DAYS.length
      ? `revised ${nameOf(key)} · next in ${REVISIT_DAYS[nextStage]} days`
      : `revised ${nameOf(key)} · done with it`,
    { ...s, solved: { ...s.solved, [key]: next }, log: withLog(s, "revised", key) },
  );
}

/** Record a revisit that didn't stick: start the intervals again from the first. */
export function markForgot(key: string) {
  load();
  const s = state;
  const entry = s.solved[key];
  if (!entry?.revisit) return;
  const revisit = { stage: 0, due: Date.now() + REVISIT_DAYS[0] * DAY };
  setUndoable(`${nameOf(key)} back in ${REVISIT_DAYS[0]} days`, {
    ...s,
    solved: { ...s.solved, [key]: { ...entry, revisedCount: (entry.revisedCount ?? 0) + 1, revisit } },
    log: withLog(s, "forgot", key),
  });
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
  const x = state.extras.find((e) => e.key === key);
  setUndoable(`removed ${x?.title ?? key}`, {
    ...state,
    extras: state.extras.filter((e) => e.key !== key),
    log: state.log.filter((e) => e.key !== key),
  });
}

/** Untick the given problems and drop their log entries; revisits go with them. Returns how many were solved. */
export function resetProblems(keys: Iterable<string>, label = "reset"): number {
  load();
  const drop = new Set(keys);
  const solved = Object.fromEntries(Object.entries(state.solved).filter(([k]) => !drop.has(k)));
  const count = Object.keys(state.solved).length - Object.keys(solved).length;
  setUndoable(label, { ...state, solved, log: state.log.filter((e) => !drop.has(e.key)) });
  return count;
}

/** Wipe all progress: solves, revisits, off-sheet solves and the log. Keeps the open sheet. */
export function resetAll() {
  load();
  setUndoable("erased all progress", { ...EMPTY, activeSheet: state.activeSheet });
}

export function exportState(): string {
  load();
  return JSON.stringify(state, null, 1);
}

/** True when there is nothing to export or erase. */
export const isEmpty = (s: State) => Object.keys(s.solved).length === 0 && s.extras.length === 0 && s.log.length === 0;

// ── merge ─────────────────────────────────────────────

function mergeEntry(a: Entry, b: Entry): Entry {
  const ac = a.revisedCount ?? 0;
  const bc = b.revisedCount ?? 0;
  const keep = bc !== ac ? (bc > ac ? b : a) : !a.revisit && b.revisit ? b : a;
  const revisit =
    a.revisit && b.revisit
      ? b.revisit.stage !== a.revisit.stage
        ? b.revisit.stage > a.revisit.stage
          ? b.revisit
          : a.revisit
        : b.revisit.due < a.revisit.due
          ? b.revisit
          : a.revisit
      : keep.revisit;
  const { revisit: _r, ...base } = keep;
  return { ...base, ...(revisit ? { revisit } : {}), solvedAt: Math.min(a.solvedAt, b.solvedAt) };
}

/** Union of two progress copies: every solve, revisit, off-sheet solve and log event from either. */
export function mergeStates(local: State, remote: State): State {
  const solved = { ...remote.solved };
  for (const [k, e] of Object.entries(local.solved)) solved[k] = solved[k] ? mergeEntry(e, solved[k]) : e;
  const extras = [...local.extras, ...remote.extras.filter((x) => !local.extras.some((y) => y.key === x.key))];
  const seen = new Set<string>();
  const log = [...local.log, ...remote.log]
    .filter((e) => {
      const id = `${e.t}|${e.kind}|${e.key}`;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .sort((x, y) => y.t - x.t)
    .slice(0, 2000);
  return { v: 1, activeSheet: local.activeSheet ?? remote.activeSheet, solved, extras, log, updatedAt: Date.now() };
}

// ── backups ───────────────────────────────────────────

/** Read a backup file without applying it, so the page can say what it holds first. */
export function parseBackup(json: string): { ok: true; state: State } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(json) as State;
    if (!parsed || parsed.v !== 1 || !parsed.solved || typeof parsed.solved !== "object" || Array.isArray(parsed.solved)) {
      return { ok: false, error: "That file isn't an all-AC export (missing version or solved list)." };
    }
    return { ok: true, state: normalizeState(parsed) };
  } catch {
    return { ok: false, error: "Couldn't read that file as JSON." };
  }
}

/** Apply a parsed backup: merge it into this browser's progress, or replace that progress with it. */
export function applyBackup(backup: State, mode: "merge" | "replace") {
  load();
  if (mode === "merge") setUndoable("merged a backup", mergeStates(state, backup));
  else setUndoable("restored a backup", { ...backup, activeSheet: backup.activeSheet ?? state.activeSheet });
}

export const isDue = (e: Entry | undefined, now = Date.now()) => !!e?.revisit && e.revisit.due <= now;

export function daysUntil(t: number, now = Date.now()) {
  return Math.ceil((t - now) / DAY);
}

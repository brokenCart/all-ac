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
  /** Epoch ms of the last change to this entry (tick, revisit); older copies predate it and use solvedAt. */
  changedAt?: number;
}

export interface Extra {
  key: string; // platform:slug
  url: string;
  title: string;
  platform: string;
  solvedAt: number;
  changedAt?: number;
}

/** A free-text note on a problem. An empty text marks a deleted note, so a merge keeps it deleted. */
export interface Note {
  text: string;
  /** Epoch ms of the last edit. */
  at: number;
}
/** Longest note kept, in characters. */
export const NOTE_MAX = 2000;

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
  /** Notes by problem key. They outlive unticks and sheet resets; "erase all" takes them. */
  notes?: Record<string, Note>;
  /**
   * Removal markers, so a merge can tell "unticked here later" from "never ticked here". Each maps a
   * problem or off-sheet key to when it went. `removed`: unticked (its log stays). `cut`: reset or
   * removed with its log. `clearedAt`: everything before it was erased.
   */
  removed?: Record<string, number>;
  cut?: Record<string, number>;
  clearedAt?: number;
  /** Epoch ms of the last local change. */
  updatedAt?: number;
}

const EMPTY: State = { v: 1, solved: {}, extras: [], log: [] };

/** Maps old sheet-scoped fallback keys (`sheet:n`) to canonical keys when a problem gains a practice link. */
const LEGACY_KEYS = new Map<string, string>();
for (const p of ALL_ENTRIES) {
  const fallback = `${p.sheetId}:${p.n}`;
  if (p.key !== fallback) LEGACY_KEYS.set(fallback, p.key);
}
/** Canonical keys that changed because a sheet's practice link was corrected: old key → current key. */
const RENAMED_KEYS: Record<string, string> = {
  "leetcode:coin-change-2": "leetcode:coin-change-ii",
  "leetcode:implement-strstr": "leetcode:find-the-index-of-the-first-occurrence-in-a-string",
};
for (const [old, key] of Object.entries(RENAMED_KEYS)) LEGACY_KEYS.set(old, key);

let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

/** The last change that can be taken back, and the state it replaced. Valid only while nothing else has changed. */
export interface Undo {
  id: number;
  label: string;
  prev: State;
  after: State;
  /** When the offer lapses; account sync holds its push until then, so an undone removal never leaves. */
  until: number;
}
/** How long the page offers to undo a removal. */
export const UNDO_MS = 8000;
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
export function normalizeState(raw: State): State {
  const rawSolved = raw.solved && typeof raw.solved === "object" && !Array.isArray(raw.solved) ? raw.solved : {};
  const rawExtras = Array.isArray(raw.extras) ? raw.extras : [];
  const rawLog = Array.isArray(raw.log) ? raw.log : [];

  const solved: Record<string, Entry> = {};
  for (const [k, entry] of Object.entries(rawSolved)) {
    const canonical = LEGACY_KEYS.get(k) ?? k;
    const have = solved[canonical];
    // Solved under both the old and the current key: the later change wins, as in a merge.
    if (!have || stampOf(entry) > stampOf(have) || (canonical === k && stampOf(entry) === stampOf(have))) solved[canonical] = entry;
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
  const notes: Record<string, Note> = {};
  if (raw.notes && typeof raw.notes === "object" && !Array.isArray(raw.notes)) {
    for (const [k, n] of Object.entries(raw.notes)) {
      if (!n || typeof n.text !== "string" || typeof n.at !== "number") continue;
      const canonical = LEGACY_KEYS.get(k) ?? k;
      if (!notes[canonical] || n.at > notes[canonical].at) notes[canonical] = { text: n.text.slice(0, NOTE_MAX), at: n.at };
    }
  }
  const marks = (m: unknown): Record<string, number> | undefined => {
    if (!m || typeof m !== "object" || Array.isArray(m)) return undefined;
    const out: Record<string, number> = {};
    for (const [k, t] of Object.entries(m)) {
      if (typeof t !== "number") continue;
      const canonical = LEGACY_KEYS.get(k) ?? k;
      out[canonical] = Math.max(out[canonical] ?? 0, t);
    }
    return out;
  };
  const removed = marks(raw.removed);
  const cut = marks(raw.cut);
  // Two keys that became one could differ, ticked under one and unticked under the other: the tick stays,
  // so the other key's marker must not undo it in the next merge.
  for (const key of Object.values(RENAMED_KEYS)) {
    if (!solved[key]) continue;
    for (const m of [removed, cut]) if (m && m[key] >= stampOf(solved[key])) delete m[key];
  }
  return {
    ...EMPTY,
    ...raw,
    solved,
    extras,
    log,
    notes: Object.keys(notes).length ? notes : undefined,
    removed,
    cut,
    clearedAt: typeof raw.clearedAt === "number" ? raw.clearedAt : undefined,
  };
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
  undo = { id: ++undoSeq, label, prev: state, after, until: Date.now() + UNDO_MS };
  commit(after);
}

/** Epoch ms until which an undo is on offer (0 when none): sync waits for it before pushing. */
export function undoHeldUntil(): number {
  load();
  return undo && undo.after === state ? undo.until : 0;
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
  const { prev, after } = undo;
  undo = null;
  // Stamp what comes back as a new change, so a copy that already saw the removal can't win over it.
  set(restamp(prev, after, Date.now()));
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

function without(m: Record<string, number> | undefined, key: string) {
  if (!m || !(key in m)) return m;
  const { [key]: _gone, ...rest } = m;
  return rest;
}

/** Put an entry in place, stamped as changed now, and drop any untick marker it outlives. */
function withEntry(s: State, key: string, entry: Entry, t = Date.now()): Pick<State, "solved" | "removed"> {
  return { solved: { ...s.solved, [key]: { ...entry, changedAt: t } }, removed: without(s.removed, key) };
}

/** Take an entry out and remember when, so a merge with an older copy keeps it out. */
function withoutEntry(s: State, key: string, t = Date.now()): Pick<State, "solved" | "removed"> {
  const { [key]: _gone, ...rest } = s.solved;
  return { solved: rest, removed: { ...s.removed, [key]: t } };
}

/** Tick or untick one problem. Unticking drops its solve date and revisit, so it can be undone. */
export function toggleSolved(key: string) {
  load();
  const s = state;
  if (s.solved[key]) {
    setUndoable(`unticked ${nameOf(key)}`, { ...s, ...withoutEntry(s, key), log: withLog(s, "unsolved", key) });
  } else {
    set({ ...s, ...withEntry(s, key, { solvedAt: Date.now() }), log: withLog(s, "solved", key) });
  }
}

/** Tick several problems at once (a selection on the table); returns how many were newly solved. */
export function markManySolved(keys: Iterable<string>): number {
  load();
  const s = state;
  const t = Date.now();
  const solved = { ...s.solved };
  const removed = { ...s.removed };
  let log = s.log;
  let n = 0;
  for (const key of new Set(keys)) {
    if (solved[key]) continue;
    solved[key] = { solvedAt: t, changedAt: t };
    delete removed[key];
    log = [{ t, kind: "solved" as const, key }, ...log];
    n += 1;
  }
  if (n) setUndoable(`ticked ${n} ${n === 1 ? "problem" : "problems"}`, { ...s, solved, removed, log: log.slice(0, 2000) });
  return n;
}

/** Untick several problems at once (a selection on the table); returns how many were solved before. */
export function markManyUnsolved(keys: Iterable<string>): number {
  load();
  const s = state;
  const t = Date.now();
  const solved = { ...s.solved };
  const removed = { ...s.removed };
  let log = s.log;
  let n = 0;
  for (const key of new Set(keys)) {
    if (!solved[key]) continue;
    delete solved[key];
    removed[key] = t;
    log = [{ t, kind: "unsolved" as const, key }, ...log];
    n += 1;
  }
  if (n) setUndoable(`unticked ${n} ${n === 1 ? "problem" : "problems"}`, { ...s, solved, removed, log: log.slice(0, 2000) });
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
  set({ ...s, ...withEntry(s, key, { ...entry, revisit }), log: withLog(s, "revisit-on", key) });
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
    ...withEntry(s, key, rest),
    log: withLog(s, "revisit-off", key),
  });
}

/** Bring a scheduled revisit forward to now. */
export function reviseNow(key: string) {
  load();
  const s = state;
  const entry = s.solved[key];
  if (!entry?.revisit) return;
  set({ ...s, ...withEntry(s, key, { ...entry, revisit: { ...entry.revisit, due: Date.now() } }) });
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
    { ...s, ...withEntry(s, key, next), log: withLog(s, "revised", key) },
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
    ...withEntry(s, key, { ...entry, revisedCount: (entry.revisedCount ?? 0) + 1, revisit }),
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
  const t = Date.now();
  set({
    ...s,
    extras: [{ ...extra, solvedAt: t, changedAt: t }, ...s.extras],
    cut: without(s.cut, extra.key),
    log: withLog(s, "extra", extra.key),
  });
}

export function removeExtra(key: string) {
  load();
  const x = state.extras.find((e) => e.key === key);
  setUndoable(`removed ${x?.title ?? key}`, {
    ...state,
    extras: state.extras.filter((e) => e.key !== key),
    cut: { ...state.cut, [key]: Date.now() },
    log: state.log.filter((e) => e.key !== key),
  });
}

/** Untick the given problems and drop their log entries; revisits go with them. Returns how many were solved. */
export function resetProblems(keys: Iterable<string>, label = "reset"): number {
  load();
  const drop = new Set(keys);
  const solved = Object.fromEntries(Object.entries(state.solved).filter(([k]) => !drop.has(k)));
  const count = Object.keys(state.solved).length - Object.keys(solved).length;
  // Mark every problem in the reset, not only those solved here: a tick another device made before
  // the reset goes too.
  const t = Date.now();
  const cut = { ...state.cut };
  for (const k of drop) cut[k] = t;
  setUndoable(label, { ...state, solved, cut, log: state.log.filter((e) => !drop.has(e.key)) });
  return count;
}

/** A problem's note, or "" when it has none. */
export const noteOf = (s: State, key: string) => s.notes?.[key]?.text ?? "";

/** How many problems carry a note. */
export const noteCount = (s: State) => Object.values(s.notes ?? {}).filter((n) => n.text).length;

/** Write a problem's note; empty text deletes it, and a deletion can be undone. */
export function setNote(key: string, text: string) {
  load();
  const s = state;
  const clean = text.slice(0, NOTE_MAX).trimEnd();
  const prev = noteOf(s, key);
  if (clean === prev) return;
  const notes = { ...s.notes, [key]: { text: clean, at: Date.now() } };
  if (clean) set({ ...s, notes });
  else setUndoable(`deleted the note on ${nameOf(key)}`, { ...s, notes });
}

/** Wipe all progress: solves, revisits, off-sheet solves, notes and the log. Keeps the open sheet. */
export function resetAll() {
  load();
  setUndoable("erased all progress", { ...EMPTY, activeSheet: state.activeSheet, clearedAt: Date.now() });
}

export function exportState(): string {
  load();
  return JSON.stringify(state, null, 1);
}

/** True when there is nothing to export or erase. */
export const isEmpty = (s: State) =>
  Object.keys(s.solved).length === 0 && s.extras.length === 0 && s.log.length === 0 && noteCount(s) === 0;

// ── merge ─────────────────────────────────────────────

const PRUNE_AFTER = 90 * DAY;
const stampOf = (e: { changedAt?: number; solvedAt: number }) => e.changedAt ?? e.solvedAt;

/** Two copies of one entry changed at the same moment: combine them, favouring progress. */
function tieEntry(a: Entry, b: Entry): Entry {
  const ac = a.revisedCount ?? 0;
  const bc = b.revisedCount ?? 0;
  const keep = bc !== ac ? (bc > ac ? b : a) : !a.revisit && b.revisit ? b : a;
  return { ...keep, solvedAt: Math.min(a.solvedAt, b.solvedAt) };
}

function maxMarks(a: Record<string, number> | undefined, b: Record<string, number> | undefined, floor: number) {
  const out: Record<string, number> = {};
  for (const m of [a, b]) for (const [k, t] of Object.entries(m ?? {})) if (t > floor) out[k] = Math.max(out[k] ?? 0, t);
  return out;
}

/**
 * Combine two progress copies problem by problem: for each problem (and off-sheet solve) the later
 * change wins, whether that's a tick, a revisit change, an untick, a reset or "erase all". With
 * `keepAll` (merging a backup), removal markers are ignored and everything from both is kept.
 * Removal markers older than 90 days are dropped.
 */
export function mergeStates(a: State, b: State, { keepAll = false } = {}): State {
  const now = Date.now();
  const cleared = keepAll ? 0 : Math.max(a.clearedAt ?? 0, b.clearedAt ?? 0);
  const floor = Math.max(cleared, now - PRUNE_AFTER);
  const removed = keepAll ? {} : maxMarks(a.removed, b.removed, floor);
  const cut = keepAll ? {} : maxMarks(a.cut, b.cut, floor);
  const gone = (k: string) => Math.max(cleared, removed[k] ?? 0, cut[k] ?? 0);

  const solved: Record<string, Entry> = {};
  for (const k of new Set([...Object.keys(a.solved), ...Object.keys(b.solved)])) {
    const ea = a.solved[k];
    const eb = b.solved[k];
    const e = !ea ? eb : !eb ? ea : stampOf(ea) === stampOf(eb) ? tieEntry(ea, eb) : stampOf(ea) > stampOf(eb) ? ea : eb;
    if (stampOf(e) > gone(k)) solved[k] = e;
  }
  const extrasByKey = new Map<string, Extra>();
  for (const x of [...a.extras, ...b.extras]) {
    const have = extrasByKey.get(x.key);
    if (!have || stampOf(x) > stampOf(have)) extrasByKey.set(x.key, x);
  }
  const extras = [...extrasByKey.values()]
    .filter((x) => stampOf(x) > gone(x.key))
    .sort((x, y) => y.solvedAt - x.solvedAt);

  // Notes: the later edit wins (a deletion is an edit). A backup merge keeps text over deletions.
  const notes: Record<string, Note> = {};
  for (const m of [a.notes, b.notes])
    for (const [k, n] of Object.entries(m ?? {})) {
      if (n.at <= cleared || (keepAll && !n.text)) continue;
      if (!n.text && n.at <= now - PRUNE_AFTER) continue;
      const have = notes[k];
      if (!have || n.at > have.at || (n.at === have.at && n.text > have.text)) notes[k] = n;
    }

  // An untick marker the surviving entry has outlived says nothing any more.
  for (const k of Object.keys(removed)) if (solved[k]) delete removed[k];

  const seen = new Set<string>();
  const log = [...a.log, ...b.log]
    .filter((e) => {
      if (e.t <= Math.max(cleared, cut[e.key] ?? 0)) return false;
      const id = `${e.t}|${e.kind}|${e.key}`;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .sort((x, y) => y.t - x.t)
    .slice(0, 2000);

  return {
    v: 1,
    activeSheet: a.activeSheet ?? b.activeSheet,
    solved,
    extras,
    log,
    ...(Object.keys(notes).length ? { notes } : {}),
    ...(Object.keys(removed).length ? { removed } : {}),
    ...(Object.keys(cut).length ? { cut } : {}),
    ...(cleared ? { clearedAt: cleared } : {}),
    updatedAt: Math.max(a.updatedAt ?? 0, b.updatedAt ?? 0),
  };
}

/**
 * Make `next` win over `base` in later merges: every entry that differs is stamped `t`, and anything
 * `base` has that `next` lacks gets a removal marker at `t`. Used when progress is set back to an
 * earlier copy (undo, restoring a backup).
 */
function restamp(next: State, base: State, t: number): State {
  const solved = { ...next.solved };
  const removed = { ...next.removed };
  for (const k of new Set([...Object.keys(next.solved), ...Object.keys(base.solved)])) {
    if (next.solved[k] === base.solved[k]) continue;
    if (next.solved[k]) {
      solved[k] = { ...next.solved[k], changedAt: t };
      delete removed[k];
    } else removed[k] = t;
  }
  const baseExtras = new Map(base.extras.map((x) => [x.key, x]));
  const nextKeys = new Set(next.extras.map((x) => x.key));
  const extras = next.extras.map((x) => (baseExtras.get(x.key) === x ? x : { ...x, changedAt: t }));
  const cut = { ...next.cut };
  for (const x of extras) delete cut[x.key];
  for (const k of baseExtras.keys()) if (!nextKeys.has(k)) cut[k] = t;
  const notes = { ...next.notes };
  for (const k of new Set([...Object.keys(next.notes ?? {}), ...Object.keys(base.notes ?? {})])) {
    const n = next.notes?.[k];
    if (n === base.notes?.[k]) continue;
    notes[k] = { text: n?.text ?? "", at: t };
  }
  return { ...next, solved, extras, removed, cut, ...(Object.keys(notes).length ? { notes } : {}) };
}

/** JSON with object keys sorted at every level, so equal content always gives the same string. */
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}

/** A copy's content (not when it was saved or which sheet is open), for telling whether two copies agree. */
export function fingerprint(s: State): string {
  return canonical({
    solved: s.solved,
    extras: [...s.extras].sort((a, b) => a.key.localeCompare(b.key)),
    removed: s.removed ?? {},
    cut: s.cut ?? {},
    clearedAt: s.clearedAt ?? 0,
    notes: s.notes ?? {},
    log: s.log,
  });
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
  const t = Date.now();
  if (mode === "merge") {
    setUndoable("merged a backup", restamp(mergeStates(state, backup, { keepAll: true }), state, t));
  } else {
    const next = { ...backup, activeSheet: backup.activeSheet ?? state.activeSheet, clearedAt: undefined };
    setUndoable("restored a backup", restamp(next, state, t));
  }
}

export const isDue = (e: Entry | undefined, now = Date.now()) => !!e?.revisit && e.revisit.due <= now;

export function daysUntil(t: number, now = Date.now()) {
  return Math.ceil((t - now) / DAY);
}

"use client";

/**
 * Optional accounts: sign in (Supabase Auth) and progress follows you across devices.
 *
 * Progress always lives in this browser first (lib/store.ts); the account holds a copy in the
 * `progress` table (supabase/schema.sql), one row per user. The first sign-in on a device merges the
 * device's progress into the account's. After that the newer copy wins: local changes are pushed a
 * moment after they happen, and the account copy is pulled on sign-in and whenever the tab regains
 * focus. With no Supabase env vars set, accounts are off and the app is browser-only.
 */
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { clearState, getState, needsFirstSheet, onStateChange, replaceState, type Entry, type State } from "./store";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const accountsEnabled = !!(SUPABASE_URL && KEY);

export type Provider = "github" | "google" | "email";
/** Sign-in methods to offer; each must also be enabled in the Supabase dashboard. */
export const PROVIDERS: Provider[] = (process.env.NEXT_PUBLIC_AUTH_PROVIDERS ?? "github,email")
  .split(",")
  .map((p) => p.trim())
  .filter((p): p is Provider => p === "github" || p === "google" || p === "email");

/** Which account this device's progress is already merged into. */
const LINK_KEY = "all-ac:account";
const PUSH_DELAY = 1200;

export type SyncStatus = "syncing" | "synced" | "error";
export interface Account {
  ready: boolean;
  user: { id: string; email: string | null; name: string | null } | null;
  status: SyncStatus;
  syncedAt: number | null;
  error: string | null;
  /** A sign-in that came back but didn't complete, in words the user can act on. */
  signInError: string | null;
}

let account: Account = {
  ready: !accountsEnabled,
  user: null,
  status: "synced",
  syncedAt: null,
  error: null,
  signInError: null,
};
const listeners = new Set<() => void>();
const update = (patch: Partial<Account>) => {
  account = { ...account, ...patch };
  listeners.forEach((l) => l());
};

let client: SupabaseClient | null = null;
function sb(): SupabaseClient {
  client ??= createClient(SUPABASE_URL!, KEY!, {
    auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: true, storageKey: "all-ac:auth" },
  });
  return client;
}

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

/** Union of two progress copies: used once, when a device's progress first joins an account. */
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

// ── sync ──────────────────────────────────────────────

let userId: string | null = null;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let pushedAt = 0; // updatedAt of the last copy the account has
let stopWatching: (() => void) | null = null;

function message(e: unknown) {
  return e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String(e.message) : String(e);
}

async function fetchRemote(id: string): Promise<State | null> {
  const { data, error } = await sb().from("progress").select("state").eq("user_id", id).maybeSingle();
  if (error) throw error;
  return (data?.state as State | undefined) ?? null;
}

async function push(): Promise<boolean> {
  if (!userId) return true;
  const s = getState();
  const at = s.updatedAt ?? 0;
  if (at <= pushedAt) return true;
  update({ status: "syncing" });
  try {
    const { error } = await sb()
      .from("progress")
      .upsert({ user_id: userId, state: s, updated_at: new Date(at).toISOString() });
    if (error) throw error;
    pushedAt = Math.max(pushedAt, at);
    update({ status: "synced", syncedAt: Date.now(), error: null });
    return true;
  } catch (e) {
    update({ status: "error", error: `Couldn't save to your account: ${message(e)}` });
    return false;
  }
}

/** Bring this device and the account level: first link merges, afterwards the newer copy wins. */
async function reconcile() {
  if (!userId) return;
  const id = userId;
  update({ status: "syncing" });
  try {
    const remote = await fetchRemote(id);
    if (id !== userId) return;
    const local = getState();
    if (localStorage.getItem(LINK_KEY) !== id) {
      if (!remote && needsFirstSheet(local)) {
        localStorage.setItem(LINK_KEY, id);
        update({ status: "synced", syncedAt: Date.now(), error: null });
        return;
      }
      replaceState(remote ? mergeStates(local, remote) : { ...local, updatedAt: Date.now() });
      localStorage.setItem(LINK_KEY, id);
      await push();
    } else if (remote && (remote.updatedAt ?? 0) > (local.updatedAt ?? 0)) {
      pushedAt = remote.updatedAt ?? 0; // before replacing, so the change isn't pushed straight back
      replaceState(remote);
      update({ status: "synced", syncedAt: Date.now(), error: null });
    } else {
      pushedAt = Math.max(pushedAt, remote?.updatedAt ?? 0);
      if ((local.updatedAt ?? 0) > pushedAt) await push();
      else update({ status: "synced", syncedAt: Date.now(), error: null });
    }
  } catch (e) {
    update({ status: "error", error: `Couldn't reach your account: ${message(e)}` });
  }
}

function watch() {
  stopWatching?.();
  const offState = onStateChange(() => {
    if ((getState().updatedAt ?? 0) <= pushedAt) return; // a pulled copy, nothing new to send
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(push, PUSH_DELAY);
  });
  const onFocus = () => document.visibilityState === "visible" && reconcile();
  document.addEventListener("visibilitychange", onFocus);
  window.addEventListener("focus", onFocus);
  stopWatching = () => {
    offState();
    document.removeEventListener("visibilitychange", onFocus);
    window.removeEventListener("focus", onFocus);
  };
}

function setUser(user: User | null) {
  const nextId = user?.id ?? null;
  update({
    ready: true,
    user: user
      ? {
          id: user.id,
          email: user.email ?? null,
          name: (user.user_metadata?.user_name as string) ?? (user.user_metadata?.full_name as string) ?? null,
        }
      : null,
  });
  if (nextId === userId) return;
  userId = nextId;
  pushedAt = 0;
  if (userId) {
    watch();
    reconcile();
  } else {
    stopWatching?.();
    stopWatching = null;
  }
}

const CALLBACK_PARAMS = ["code", "error", "error_code", "error_description"];

/** Read what a sign-in redirect left in the address bar, before Supabase consumes it. */
function callbackParams() {
  const url = new URL(window.location.href);
  const hash = new URLSearchParams(url.hash.slice(1));
  const get = (k: string) => url.searchParams.get(k) ?? hash.get(k);
  return { code: get("code"), error: get("error_description") ?? get("error") };
}

/** Drop sign-in leftovers from the address bar so a reload doesn't retry them. */
function cleanUrl() {
  const url = new URL(window.location.href);
  let changed = false;
  for (const k of CALLBACK_PARAMS)
    if (url.searchParams.has(k)) {
      url.searchParams.delete(k);
      changed = true;
    }
  if (/(^#|&)(access_token|error)=/.test(url.hash)) {
    url.hash = "";
    changed = true;
  }
  if (changed) window.history.replaceState(window.history.state, "", url.toString());
}

let started = false;
function start() {
  if (started || !accountsEnabled || typeof window === "undefined") return;
  started = true;
  const returned = callbackParams();
  sb().auth.onAuthStateChange((_event, session) => {
    // Supabase warns against awaiting its calls inside this callback; defer.
    setTimeout(() => setUser(session?.user ?? null), 0);
  });
  sb()
    .auth.initialize()
    .then(async ({ error }) => {
      const { data } = await sb().auth.getSession();
      let signInError: string | null = null;
      if (error || returned.error) {
        signInError = `Sign-in didn't complete: ${returned.error ?? error?.message}. Try again.`;
      } else if (returned.code && !data.session) {
        // Supabase sends the user back to its Site URL when this address isn't an allowed redirect,
        // and the half-finished sign-in can only be completed where it started.
        signInError = `Sign-in came back to ${window.location.origin}, which isn't where it started, so it couldn't finish. Start again from the page you want to use; if this keeps happening, add ${window.location.origin}/** to the Redirect URLs in Supabase (Authentication → URL Configuration).`;
      }
      if (signInError) update({ ready: true, signInError });
      cleanUrl();
    });
}

export function dismissSignInError() {
  update({ signInError: null });
}

// ── public API ────────────────────────────────────────

export function useAccount(): Account {
  return useSyncExternalStore(
    (cb) => {
      start();
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => account,
    () => account,
  );
}

const returnTo = () => window.location.origin + window.location.pathname;

export async function signInWith(provider: "github" | "google") {
  const { error } = await sb().auth.signInWithOAuth({ provider, options: { redirectTo: returnTo() } });
  if (error) throw error;
}

export async function emailSignInLink(email: string) {
  const { error } = await sb().auth.signInWithOtp({ email, options: { emailRedirectTo: returnTo() } });
  if (error) throw error;
}

/** Save anything pending, sign out, and clear this device (the account keeps the progress). */
export async function signOut() {
  if (pushTimer) clearTimeout(pushTimer);
  const saved = await push();
  if (!saved) throw new Error("Your latest changes aren't saved to your account yet, so you're still signed in. Try again.");
  const { error } = await sb().auth.signOut();
  if (error) throw error;
  localStorage.removeItem(LINK_KEY);
  clearState();
}

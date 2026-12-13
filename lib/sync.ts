"use client";

/**
 * Optional accounts: sign in (Supabase Auth) and progress follows you across devices.
 *
 * Progress always lives in this browser first (lib/store.ts); the account holds a copy in the
 * `progress` table (supabase/schema.sql), one row per user. The first sign-in on a device merges the
 * device's progress into the account's. After that, local changes are pushed a moment after they
 * happen, and the account copy is pulled on sign-in and whenever the tab regains focus. If only one
 * side changed since the two last matched, that side wins; if both did (a push failed, then another
 * device saved), the two are merged so no solve is lost. With no Supabase env vars set, accounts are
 * off and the app is browser-only.
 */
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { clearState, getState, mergeStates, needsFirstSheet, onStateChange, replaceState, type State } from "./store";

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
/** updatedAt of the last copy this device and the account both had: the base for telling who changed. */
const BASE_KEY = "all-ac:synced-base";
const PUSH_DELAY = 1200;

export type SyncStatus = "syncing" | "synced" | "error";
export interface Account {
  ready: boolean;
  user: { id: string; email: string | null; name: string | null } | null;
  status: SyncStatus;
  syncedAt: number | null;
  /** Why the last save or pull failed, in words the user can act on. */
  error: string | null;
  /** The raw error behind `error`, for anyone who wants the detail. */
  errorDetail: string | null;
  /** A sign-in that came back but didn't complete, in words the user can act on. */
  signInError: string | null;
}

let account: Account = {
  ready: !accountsEnabled,
  user: null,
  status: "synced",
  syncedAt: null,
  error: null,
  errorDetail: null,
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

// ── sync ──────────────────────────────────────────────

let userId: string | null = null;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let pushedAt = 0; // updatedAt of the last copy the account has (persisted per account as BASE_KEY)
let stopWatching: (() => void) | null = null;

function message(e: unknown) {
  return e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String(e.message) : String(e);
}

/** Turn a failed request into what happened and what to do, keeping the raw message as detail. */
function failed(e: unknown, saving: boolean): Partial<Account> {
  const raw = message(e);
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  const status = typeof e === "object" && e && "status" in e ? Number((e as { status: unknown }).status) : 0;
  const expired = status === 401 || /jwt|token|expired|not authenticated/i.test(raw);
  const what = saving ? "Not saved to your account" : "Couldn't check your account";
  const error = offline
    ? `${what}: you're offline. Changes are kept in this browser and sync when you're back.`
    : expired
      ? `${what}: your sign-in has expired. Sign out and in again to keep syncing.`
      : `${what}: the server didn't respond. Changes are kept in this browser.`;
  return { status: "error", error, errorDetail: raw };
}

const ok = (): Partial<Account> => ({ status: "synced", syncedAt: Date.now(), error: null, errorDetail: null });

function setBase(at: number) {
  pushedAt = at;
  if (userId) {
    try {
      localStorage.setItem(BASE_KEY, `${userId}:${at}`);
    } catch {
      /* storage blocked: the base lives for this tab only */
    }
  }
}

function readBase(id: string): number | null {
  try {
    const [who, at] = (localStorage.getItem(BASE_KEY) ?? "").split(":");
    return who === id && at ? Number(at) : null;
  } catch {
    return null;
  }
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
    setBase(Math.max(pushedAt, at));
    update(ok());
    return true;
  } catch (e) {
    update(failed(e, true));
    return false;
  }
}

/**
 * Bring this device and the account level. The first link merges. After that, compare both copies
 * with the base (the last copy both had): whichever side moved wins, and if both moved they merge.
 */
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
        update(ok());
        return;
      }
      replaceState(remote ? mergeStates(local, remote) : { ...local, updatedAt: Date.now() });
      localStorage.setItem(LINK_KEY, id);
      await push();
      return;
    }
    const localAt = local.updatedAt ?? 0;
    const remoteAt = remote?.updatedAt ?? 0;
    // Devices synced before the base was stored have none: treat the older copy as the base.
    const base = readBase(id) ?? Math.max(pushedAt, Math.min(localAt, remoteAt));
    const localMoved = localAt > base;
    const remoteMoved = remoteAt > base;
    if (remote && remoteMoved && localMoved) {
      replaceState(mergeStates(local, remote));
      setBase(remoteAt);
      await push();
    } else if (remote && remoteMoved) {
      setBase(remoteAt); // before replacing, so the pulled copy isn't pushed straight back
      replaceState(remote);
      update(ok());
    } else if (localMoved) {
      setBase(Math.max(base, remoteAt));
      await push();
    } else {
      setBase(Math.max(base, remoteAt));
      update(ok());
    }
  } catch (e) {
    update(failed(e, false));
  }
}

/** Try again after a failure: pull, merge if needed, and push. */
export function retrySync() {
  return reconcile();
}

function watch() {
  stopWatching?.();
  const offState = onStateChange(() => {
    if ((getState().updatedAt ?? 0) <= pushedAt) return; // a pulled copy, nothing new to send
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(push, PUSH_DELAY);
  });
  const onFocus = () => document.visibilityState === "visible" && reconcile();
  const onOnline = () => account.status === "error" && reconcile();
  document.addEventListener("visibilitychange", onFocus);
  window.addEventListener("focus", onFocus);
  window.addEventListener("online", onOnline);
  stopWatching = () => {
    offState();
    document.removeEventListener("visibilitychange", onFocus);
    window.removeEventListener("focus", onFocus);
    window.removeEventListener("online", onOnline);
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
  pushedAt = (nextId && readBase(nextId)) || 0;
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
        signInError = `Sign-in returned to a different address and couldn't finish. Try again from this page. If it keeps happening, add ${window.location.origin}/** to the redirect URLs in Supabase.`;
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
  if (!saved) throw new Error("Couldn't sign out: your latest changes aren't saved to your account yet. Try again.");
  const { error } = await sb().auth.signOut();
  if (error) throw error;
  localStorage.removeItem(LINK_KEY);
  localStorage.removeItem(BASE_KEY);
  clearState();
}

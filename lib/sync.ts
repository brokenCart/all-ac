"use client";

/**
 * Optional accounts: sign in (Supabase Auth) and progress follows you across devices.
 *
 * Progress always lives in this browser first (lib/store.ts); the account holds a copy in the
 * `progress` table (supabase/schema.sql), one row per user. Local changes are pushed a moment after
 * they happen (held while an "undo" is on offer, so an undone removal never leaves the device), and
 * the account copy is pulled on sign-in, whenever the tab regains focus and when the connection comes
 * back. Every pull merges the two copies problem by problem (store.mergeStates): for each problem the
 * later change wins, tick or untick. With no Supabase env vars set, accounts are off and the app is
 * browser-only.
 *
 * The Supabase client is the largest single piece of the app's script (~65 KB gzipped), so it is
 * fetched only when there is something for it to do: a session saved in this browser, a sign-in
 * coming back, or the sign-in panel opened. Visitors who never sign in never download it.
 */
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import {
  clearState,
  dismissUndo,
  fingerprint,
  getState,
  mergeStates,
  needsFirstSheet,
  onStateChange,
  replaceState,
  undoHeldUntil,
  type State,
} from "./store";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const accountsEnabled = !!(SUPABASE_URL && KEY);

export type Provider = "github" | "google" | "email";
/** Sign-in methods to offer; each must also be enabled in the Supabase dashboard. */
export const PROVIDERS: Provider[] = (process.env.NEXT_PUBLIC_AUTH_PROVIDERS ?? "github,email")
  .split(",")
  .map((p) => p.trim())
  .filter((p): p is Provider => p === "github" || p === "google" || p === "email");

/** Where Supabase keeps the session in localStorage (its `storageKey`). */
const AUTH_KEY = "all-ac:auth";
/** Which account this device's progress is already merged into. */
const LINK_KEY = "all-ac:account";
/** Left by an earlier version of sync; cleared on sign-out. */
const OLD_BASE_KEY = "all-ac:synced-base";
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

let client: Promise<SupabaseClient> | null = null;
function sb(): Promise<SupabaseClient> {
  client ??= import("@supabase/supabase-js").then(
    ({ createClient }) =>
      createClient(SUPABASE_URL!, KEY!, {
        auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: true, storageKey: AUTH_KEY },
      }),
    (e) => {
      client = null; // offline or a stale deploy: the next call tries again
      throw e;
    },
  );
  return client;
}

/** Start fetching the client ahead of a likely sign-in, so the click doesn't wait on it. */
export function warmAccounts() {
  if (accountsEnabled) sb().catch(() => {});
}

// ── sync ──────────────────────────────────────────────

let userId: string | null = null;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let pushedAt = 0; // updatedAt of the last copy the account has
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

async function fetchRemote(id: string): Promise<State | null> {
  const { data, error } = await (await sb()).from("progress").select("state").eq("user_id", id).maybeSingle();
  if (error) throw error;
  return (data?.state as State | undefined) ?? null;
}

/** Push after a short pause, or once the "undo" offer closes if one is open. */
function schedulePush() {
  if (pushTimer) clearTimeout(pushTimer);
  const wait = Math.max(PUSH_DELAY, undoHeldUntil() - Date.now() + 50);
  pushTimer = setTimeout(push, wait);
}

async function push(force = false): Promise<boolean> {
  if (!userId) return true;
  const s = getState();
  const at = s.updatedAt ?? 0;
  if (!force && at <= pushedAt) return true;
  if (undoHeldUntil() > Date.now()) {
    schedulePush();
    return true;
  }
  update({ status: "syncing" });
  try {
    const { error } = await (await sb())
      .from("progress")
      .upsert({ user_id: userId, state: s, updated_at: new Date(at).toISOString() });
    if (error) throw error;
    pushedAt = Math.max(pushedAt, at);
    update(ok());
    return true;
  } catch (e) {
    update(failed(e, true));
    return false;
  }
}

/**
 * Bring this device and the account level: merge the two copies problem by problem, keep the result
 * here, and send it up if the account's copy was missing anything.
 */
async function reconcile() {
  if (!userId) return;
  const id = userId;
  update({ status: "syncing" });
  try {
    const remote = await fetchRemote(id);
    if (id !== userId) return;
    const local = getState();
    if (localStorage.getItem(LINK_KEY) !== id && !remote && needsFirstSheet(local)) {
      localStorage.setItem(LINK_KEY, id);
      update(ok());
      return;
    }
    localStorage.setItem(LINK_KEY, id);
    if (!remote) {
      await push(true);
      return;
    }
    const merged = mergeStates(local, remote);
    const mine = fingerprint(merged) === fingerprint(local);
    const theirs = fingerprint(merged) === fingerprint(remote);
    if (theirs) {
      // The account already has all of it: take its copy here if ours differed, and send nothing.
      pushedAt = Math.max(pushedAt, local.updatedAt ?? 0, remote.updatedAt ?? 0);
      if (!mine) replaceState({ ...merged, updatedAt: pushedAt });
      update(ok());
    } else {
      if (!mine) replaceState({ ...merged, updatedAt: Date.now() });
      if (undoHeldUntil() > Date.now()) {
        schedulePush();
        update(ok());
      } else await push(true);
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
    schedulePush();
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
  return {
    code: get("code"),
    error: get("error_description") ?? get("error"),
    token: hash.has("access_token"),
  };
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

function hasSavedSession() {
  try {
    return !!localStorage.getItem(AUTH_KEY);
  } catch {
    return true; // can't tell: ask Supabase
  }
}

let started = false;
function start() {
  if (started || !accountsEnabled || typeof window === "undefined") return;
  started = true;
  const returned = callbackParams();
  if (hasSavedSession() || returned.code || returned.error || returned.token) {
    connect(returned);
    return;
  }
  // Never signed in here: signed out is the answer, no client needed. If a sign-in finishes in another
  // tab (an email link opens one), pick it up from there.
  update({ ready: true });
  const onStorage = (e: StorageEvent) => {
    if (e.key !== AUTH_KEY || !e.newValue) return;
    window.removeEventListener("storage", onStorage);
    connect(callbackParams());
  };
  window.addEventListener("storage", onStorage);
}

async function connect(returned: ReturnType<typeof callbackParams>) {
  let auth: SupabaseClient["auth"];
  try {
    auth = (await sb()).auth;
  } catch (e) {
    update({ ready: true, ...failed(e, false) });
    return;
  }
  auth.onAuthStateChange((_event, session) => {
    // Supabase warns against awaiting its calls inside this callback; defer.
    setTimeout(() => setUser(session?.user ?? null), 0);
  });
  const { error } = await auth.initialize();
  const { data } = await auth.getSession();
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
  const { error } = await (await sb()).auth.signInWithOAuth({ provider, options: { redirectTo: returnTo() } });
  if (error) throw error;
}

export async function emailSignInLink(email: string) {
  const { error } = await (await sb()).auth.signInWithOtp({ email, options: { emailRedirectTo: returnTo() } });
  if (error) throw error;
}

/** Save anything pending, sign out, and clear this device (the account keeps the progress). */
export async function signOut() {
  if (pushTimer) clearTimeout(pushTimer);
  dismissUndo(); // signing out commits whatever was on offer to undo
  const saved = await push();
  if (!saved) throw new Error("Couldn't sign out: your latest changes aren't saved to your account yet. Try again.");
  const { error } = await (await sb()).auth.signOut();
  if (error) throw error;
  localStorage.removeItem(LINK_KEY);
  localStorage.removeItem(OLD_BASE_KEY);
  clearState();
}

/**
 * Delete the account and the progress saved in it (supabase/schema.sql: delete_my_account), then
 * sign out here. This browser keeps its copy of the progress, so all-AC carries on without an account.
 */
export async function deleteAccount() {
  if (pushTimer) clearTimeout(pushTimer);
  stopWatching?.(); // no more saves to an account that is going away
  stopWatching = null;
  const client = await sb();
  const { error } = await client.rpc("delete_my_account");
  if (error) {
    if (userId) watch(); // still signed in: keep syncing
    const missing = error.code === "PGRST202" || /could not find the function/i.test(error.message);
    throw new Error(
      missing
        ? "Couldn't delete your account: deletion isn't set up on the server yet. Ask the site owner to run the latest supabase/schema.sql."
        : `Couldn't delete your account: ${error.message}. Nothing was deleted. Try again.`,
    );
  }
  // The account is gone, so its sessions are already void; just forget this one locally.
  await client.auth.signOut({ scope: "local" });
  localStorage.removeItem(LINK_KEY);
  localStorage.removeItem(OLD_BASE_KEY);
}

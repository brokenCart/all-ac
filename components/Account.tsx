"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Mail } from "lucide-react";
import { GithubMark, GoogleMark } from "./BrandIcons";
import {
  PROVIDERS,
  accountsEnabled,
  deleteAccount,
  dismissSignInError,
  emailSignInLink,
  retrySync,
  signInWith,
  signOut,
  useAccount,
  warmAccounts,
} from "@/lib/sync";

const PROVIDER_LABEL = { github: "GitHub", google: "Google" } as const;

function ago(t: number | null, now: number) {
  if (!t) return "";
  const s = Math.round((now - t) / 1000);
  if (s < 10) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
}

/** Top-bar account control: sign in to keep progress in an account, or see sync state and sign out. */
export function Account() {
  const acc = useAccount();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // A sign-in that came back unfinished opens the panel so the reason is seen.
  useEffect(() => {
    if (acc.signInError) setOpen(true);
  }, [acc.signInError]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) {
        dismissSignInError();
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        dismissSignInError();
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!accountsEnabled || !acc.ready) return null;

  async function run(fn: () => Promise<void>, done?: string) {
    setBusy(true);
    setNote(null);
    try {
      await fn();
      if (done) setNote({ tone: "ok", text: done });
    } catch (e) {
      setNote({ tone: "err", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  }

  const user = acc.user;
  const who = user ? (user.name ?? user.email?.split("@")[0] ?? "account") : null;
  const statusText = !user
    ? ""
    : acc.status === "error"
      ? (acc.error ?? "Not saved to your account")
      : acc.status === "syncing"
        ? "saving to your account…"
        : acc.syncedAt
          ? `saved to your account ${ago(acc.syncedAt, Date.now())}`
          : "saved to your account";

  return (
    <div className="picker account" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="sheet-chip picker-button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setNote(null);
          setConfirmDelete(false);
          if (open) dismissSignInError();
          else if (!user) warmAccounts(); // fetch the sign-in code while they pick a method
          setOpen((o) => !o);
        }}
      >
        {user ? (
          <>
            <span className="sync-dot" data-status={acc.status} aria-hidden />
            <span className="picker-current">{who}</span>
            <span className="sr-only">, {statusText}</span>
          </>
        ) : (
          <span className="picker-current">sign in</span>
        )}
        <ChevronDown size={14} strokeWidth={1.75} aria-hidden className="picker-chev" />
      </button>
      {open && (
        <div className="picker-pop account-pop" role="dialog" aria-label={user ? "Your account" : "Sign in"}>
          {acc.signInError && !user && (
            <p className="account-note err account-alert" role="alert">
              {acc.signInError}
            </p>
          )}
          {user ? (
            <div className="account-body">
              <p className="label">signed in</p>
              <p className="account-who">{user.email ?? who}</p>
              <p className={`account-status${acc.status === "error" ? " err" : ""}`} role="status">
                {statusText}
              </p>
              {acc.status === "error" && acc.errorDetail && <p className="account-fine">{acc.errorDetail}</p>}
              {acc.status === "error" && (
                <button type="button" className="chip" disabled={busy} onClick={() => run(retrySync)}>
                  try again
                </button>
              )}
              <button type="button" className="chip" disabled={busy} onClick={() => run(signOut)}>
                {busy && !confirmDelete ? "signing out…" : "sign out"}
              </button>
              <p className="account-fine">Signing out clears progress from this browser. It stays in your account.</p>
              {confirmDelete ? (
                <div className="reset account-delete" role="alertdialog" aria-labelledby="delete-q" aria-describedby="delete-d">
                  <p id="delete-q" className="reset-q">
                    Delete your account and the progress saved in it?
                  </p>
                  <p id="delete-d" className="reset-d">
                    This can&apos;t be undone. Copies already in a browser, on this device or others you signed in
                    on, stay until you erase them from the log page. Signing in again on one uploads its copy to a
                    new account.
                  </p>
                  <div className="reset-actions">
                    <button type="button" className="btn" autoFocus disabled={busy} onClick={() => setConfirmDelete(false)}>
                      cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await deleteAccount();
                          setConfirmDelete(false);
                        }, "Account deleted. Your progress is still in this browser.")
                      }
                    >
                      {busy ? "deleting…" : "yes, delete account"}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="reset-sheet account-delete-open"
                  disabled={busy}
                  onClick={() => {
                    setNote(null);
                    setConfirmDelete(true);
                  }}
                >
                  delete account
                </button>
              )}
            </div>
          ) : (
            <div className="account-body">
              <p className="label">save progress to an account</p>
              <p className="account-fine">
                Sign in to sync across devices. What&apos;s saved in this browser is kept.
              </p>
              <div className="account-providers">
                {PROVIDERS.filter((p) => p !== "email").map((p) => (
                  <button
                    key={p}
                    type="button"
                    className="chip"
                    disabled={busy}
                    onClick={() => run(() => signInWith(p as "github" | "google"))}
                  >
                    {p === "github" ? <GithubMark /> : <GoogleMark />}
                    continue with {PROVIDER_LABEL[p as "github" | "google"]}
                  </button>
                ))}
              </div>
              {PROVIDERS.includes("email") && (
                <form
                  className="account-email"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const to = email.trim();
                    if (to) run(() => emailSignInLink(to), `Check ${to} for a sign-in link.`);
                  }}
                >
                  <label className="finder-box">
                    <Mail size={14} strokeWidth={1.75} aria-hidden className="finder-icon" />
                    <span className="sr-only">Email address</span>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="or your email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>
                  <button type="submit" className="chip" disabled={busy}>
                    email me a link
                  </button>
                </form>
              )}
            </div>
          )}
          {note && (
            <p className={`account-note${note.tone === "err" ? " err" : ""}`} role={note.tone === "err" ? "alert" : "status"}>
              {note.text}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

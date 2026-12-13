"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Download, RotateCcw, Upload, X } from "lucide-react";
import { ENTRIES_BY_KEY, PROBLEMS_BY_KEY, getSheet, levelLabel, levelTone } from "@/lib/sheet";
import { useActiveSheet } from "@/lib/useSheet";
import { useFirstRun } from "@/components/FirstSheet";
import { ResetConfirm } from "@/components/ResetProgress";
import { exportState, importState, removeExtra, useHydrated, useStore, type LogEvent } from "@/lib/store";
import { accountsEnabled, useAccount } from "@/lib/sync";

const VERB: Record<LogEvent["kind"], string> = {
  solved: "solved",
  unsolved: "unticked",
  revised: "revised",
  "revisit-on": "queued revisit",
  "revisit-off": "cancelled revisit",
  extra: "solved",
};

const dayFmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

function dayLabel(t: number) {
  const d = new Date(t);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const base = dayFmt.format(d).toLowerCase();
  if (same(d, today)) return `today · ${base}`;
  if (same(d, y)) return `yesterday · ${base}`;
  return base;
}

export default function LogPage() {
  const s = useStore();
  const activeSheet = useActiveSheet();
  const hydrated = useHydrated();
  const firstRun = useFirstRun();
  const acc = useAccount();
  const synced = accountsEnabled && !!acc.user;
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [resetting, setResetting] = useState(false);

  const days = new Map<string, LogEvent[]>();
  for (const ev of s.log) {
    const k = new Date(ev.t).toDateString();
    if (!days.has(k)) days.set(k, []);
    days.get(k)!.push(ev);
  }

  function download() {
    const blob = new Blob([exportState()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `all-ac-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg({ ok: true, text: "Progress exported. Keep the file to restore on another browser." });
  }

  async function upload(file: File) {
    const res = importState(await file.text());
    setMsg(res.ok ? { ok: true, text: "Progress restored from file." } : { ok: false, text: res.error });
  }

  return (
    <div className="page log-page">
      <header className="page-head">
        <h1 className="page-title">log</h1>
        <p className="detail-meta">
          Every tick, revisit and off-sheet solve, newest first.{" "}
          {synced ? "Saved in your account and this browser." : "Saved in this browser."}
        </p>
        <div className="head-actions">
          <button type="button" className="btn" onClick={download}>
            <Download size={13} strokeWidth={1.75} aria-hidden /> export progress
          </button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            <Upload size={13} strokeWidth={1.75} aria-hidden /> import
          </button>
          <button
            type="button"
            className="btn btn-danger"
            aria-expanded={resetting}
            disabled={Object.keys(s.solved).length === 0 && s.extras.length === 0 && s.log.length === 0}
            onClick={() => {
              setMsg(null);
              setResetting((r) => !r);
            }}
          >
            <RotateCcw size={13} strokeWidth={1.75} aria-hidden /> erase all progress
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload(f);
              e.target.value = "";
            }}
          />
        </div>
        {resetting && (
          <ResetConfirm onDone={(text) => setMsg({ ok: true, text })} onClose={() => setResetting(false)} />
        )}
        {msg && (
          <p className={msg.ok ? "note" : "note note-err"} role={msg.ok ? "status" : "alert"}>
            {msg.text}
          </p>
        )}
      </header>

      <div className="log-grid">
        <section aria-labelledby="act-h">
          <h2 id="act-h" className="sr-only">
            Activity
          </h2>
          {hydrated && s.log.length === 0 && (
            <p className="empty">
              {firstRun ? (
                <>
                  No activity yet. Import a backup above, or pick a sheet from the top bar to start ticking problems.
                </>
              ) : (
                <>
                  No activity yet. Solves you tick on the map, in problems, or with <kbd>/</kbd> show up here with the
                  time you logged them.
                </>
              )}
            </p>
          )}
          {[...days.entries()].map(([k, evs]) => (
            <div key={k} className="log-day">
              <h3 className="log-day-h">
                <span>{dayLabel(evs[0].t)}</span>
                <span className="tnum">{evs.filter((e) => e.kind === "solved" || e.kind === "extra").length} solved</span>
              </h3>
              <ol className="log-list">
                {evs.map((ev, i) => {
                  const p =
                    (ENTRIES_BY_KEY.get(ev.key) ?? []).find((e) => e.sheetId === activeSheet.id) ??
                    PROBLEMS_BY_KEY.get(ev.key);
                  const x = s.extras.find((e) => e.key === ev.key);
                  return (
                    <li key={`${ev.t}-${i}`} className="log-row" data-kind={ev.kind}>
                      <time className="dim tnum" dateTime={new Date(ev.t).toISOString()}>
                        {timeFmt.format(ev.t)}
                      </time>
                      <span className="log-verb">{VERB[ev.kind]}</span>
                      <span className="log-what">
                        {p ? (
                          <>
                            <span className="dim">
                              {getSheet(p.sheetId).short} #{p.n}
                            </span>{" "}
                            <Link href={`/?sheet=${p.sheetId}&step=${p.step}#p-${p.n}`}>{p.name}</Link>
                          </>
                        ) : x ? (
                          <a href={x.url} target="_blank" rel="noreferrer">
                            {x.title}
                          </a>
                        ) : (
                          ev.key
                        )}
                      </span>
                      <span className={p && levelLabel(p) ? `d-${levelTone(p)}` : "dim"}>
                        {(p && levelLabel(p)) || (p?.platform ?? x?.platform ?? ev.key.split(":")[0])}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </section>

        <aside className="extras" aria-labelledby="extras-h">
          <h2 id="extras-h" className="section-h">
            off-sheet solves <span className="dim tnum">{String(s.extras.length).padStart(2, "0")}</span>
          </h2>
          {s.extras.length === 0 ? (
            <p className="empty">
              {firstRun
                ? "Solved something that isn't on any sheet? Pick a sheet first, then paste its Codeforces, LeetCode, GFG, AtCoder, CodeChef or CSES link into the search box."
                : (
                    <>
                      Solved something that isn&apos;t on any sheet? Paste its Codeforces, LeetCode, GFG, AtCoder,
                      CodeChef or CSES link into the search box (<kbd>/</kbd>) to log it here.
                    </>
                  )}
            </p>
          ) : (
            <ul className="extras-list">
              {s.extras.map((x) => (
                <li key={x.key}>
                  <a href={x.url} target="_blank" rel="noreferrer">
                    {x.title}
                  </a>
                  <span className="dim">{x.platform}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Remove ${x.title}`}
                    onClick={() => removeExtra(x.key)}
                  >
                    <X size={13} strokeWidth={1.75} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}

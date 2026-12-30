"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Download, RotateCcw, Upload, X } from "lucide-react";
import { ENTRIES_BY_KEY, PROBLEMS_BY_KEY, getSheet, levelLabel, levelTone, onSheet, problemHref } from "@/lib/sheet";
import { useActiveSheet } from "@/lib/useSheet";
import { useFirstRun } from "@/components/FirstSheet";
import { Overall } from "@/components/Overall";
import { Padded } from "@/components/Padded";
import { ResetConfirm, useReturnFocus } from "@/components/ResetProgress";
import {
  applyBackup,
  exportState,
  isEmpty,
  noteCount,
  parseBackup,
  removeExtra,
  useHydrated,
  useStore,
  type LogEvent,
  type State,
} from "@/lib/store";
import { accountsEnabled, useAccount } from "@/lib/sync";

const VERB: Record<LogEvent["kind"], string> = {
  solved: "solved",
  unsolved: "unticked",
  revised: "revised",
  forgot: "revise again",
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

function daySummary(evs: LogEvent[]) {
  const solved = evs.filter((e) => e.kind === "solved" || e.kind === "extra").length;
  const revised = evs.filter((e) => e.kind === "revised").length;
  if (solved > 0 && revised > 0) return `${solved} solved · ${revised} revised`;
  if (solved > 0) return `${solved} solved`;
  if (revised > 0) return `${revised} revised`;
  return `${evs.length} ${evs.length === 1 ? "entry" : "entries"}`;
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
  const [backup, setBackup] = useState<{ name: string; state: State } | null>(null);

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
    setMsg({ ok: true, text: "Progress exported." });
  }

  /** Read the file first; nothing changes until the user picks merge or replace. */
  async function upload(file: File) {
    const res = parseBackup(await file.text());
    setResetting(false);
    if (res.ok) {
      setMsg(null);
      setBackup({ name: file.name, state: res.state });
    } else {
      setBackup(null);
      setMsg({ ok: false, text: res.error });
    }
  }

  return (
    <div className="page log-page">
      <header className="page-head">
        <h1 className="page-title">log</h1>
        <p className="detail-meta">
          Newest first.{" "}
          {synced ? "Saved in your account and this browser." : "Saved in this browser."}
        </p>
        <div className="head-actions">
          <button type="button" className="btn" disabled={isEmpty(s)} onClick={download}>
            <Download size={13} strokeWidth={1.75} aria-hidden /> export progress
          </button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            <Upload size={13} strokeWidth={1.75} aria-hidden /> import
          </button>
          <button
            type="button"
            className="btn btn-danger"
            aria-expanded={resetting}
            disabled={isEmpty(s)}
            onClick={() => {
              setMsg(null);
              setBackup(null);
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
        {backup && (
          <ImportConfirm
            name={backup.name}
            backup={backup.state}
            current={s}
            onClose={() => setBackup(null)}
            onDone={(text) => setMsg({ ok: true, text })}
          />
        )}
        {msg && (
          <p className={msg.ok ? "note" : "note note-err"} role={msg.ok ? "status" : "alert"}>
            {msg.text}
          </p>
        )}
      </header>

      {hydrated && !isEmpty(s) && <Overall s={s} />}

      <div className="log-grid">
        <section aria-labelledby="act-h">
          <h2 id="act-h" className="sr-only">
            Activity
          </h2>
          {hydrated && s.log.length === 0 && (
            <p className="empty">
              {firstRun ? "No activity yet. Pick a sheet to start, or import a backup." : "No activity yet. Tick a problem on the map and it shows up here."}
            </p>
          )}
          {[...days.entries()].map(([k, evs]) => (
            <div key={k} className="log-day">
              <h3 className="log-day-h">
                <span>{dayLabel(evs[0].t)}</span>
                <span className="tnum">{daySummary(evs)}</span>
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
                              {onSheet(p) ? `${getSheet(p.sheetId).short} #${p.n}` : "company lists"}
                            </span>{" "}
                            <Link href={problemHref(p)}>{p.name}</Link>
                          </>
                        ) : x ? (
                          <a href={x.url} target="_blank" rel="noreferrer">
                            {x.title}
                          </a>
                        ) : (
                          ev.key
                        )}
                      </span>
                      <span className={`log-meta ${p && levelLabel(p) ? `d-${levelTone(p)}` : "dim"}`}>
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
            off-sheet solves{" "}
            <span className={s.extras.length ? undefined : "dim"}>
              <Padded n={s.extras.length} width={2} />
            </span>
          </h2>
          {s.extras.length === 0 ? (
            <p className="empty">
              {firstRun
                ? "Pick a sheet first, then paste a problem link into search to log a solve that isn't on any sheet."
                : (
                    <>
                      Paste a problem link into search (<kbd>/</kbd>) to log a solve that isn&apos;t on any sheet.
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

const counts = (s: State) => {
  const solved = Object.keys(s.solved).length;
  const revisits = Object.values(s.solved).filter((e) => e.revisit).length;
  const notes = noteCount(s);
  return `${solved} solved, ${revisits} ${revisits === 1 ? "revisit" : "revisits"}, ${s.extras.length} off-sheet, ${notes} ${notes === 1 ? "note" : "notes"}`;
};

/** Says what a backup holds next to what this browser holds, then merges or replaces. Undo stays available after. */
function ImportConfirm({
  name,
  backup,
  current,
  onClose,
  onDone,
}: {
  name: string;
  backup: State;
  current: State;
  onClose: () => void;
  onDone: (text: string) => void;
}) {
  const empty = isEmpty(current);
  const cancel = useReturnFocus(onClose);
  function apply(mode: "merge" | "replace") {
    applyBackup(backup, mode);
    onDone(mode === "merge" ? `Merged ${name} into your progress.` : `Restored your progress from ${name}.`);
    onClose();
  }
  return (
    <div
      className="reset"
      role="alertdialog"
      aria-labelledby="import-q"
      aria-describedby="import-d"
      onKeyDown={(e) => {
        if (e.key === "Escape") cancel();
      }}
    >
      <p id="import-q" className="reset-q">
        {name} has {counts(backup)}.
      </p>
      <p id="import-d" className="reset-d">
        {empty
          ? "This browser has no progress yet, so the file becomes your progress."
          : `This browser has ${counts(current)}. Merge keeps everything from both; replace keeps only the file's.`}
      </p>
      <div className="reset-actions">
        <button type="button" className="btn" autoFocus onClick={cancel}>
          cancel
        </button>
        {empty ? (
          <button type="button" className="btn" onClick={() => apply("replace")}>
            restore from file
          </button>
        ) : (
          <>
            <button type="button" className="btn" onClick={() => apply("merge")}>
              merge into mine
            </button>
            <button type="button" className="btn btn-danger" onClick={() => apply("replace")}>
              replace mine with the file
            </button>
          </>
        )}
      </div>
    </div>
  );
}

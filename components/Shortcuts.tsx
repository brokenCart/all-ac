"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Keyboard } from "lucide-react";

type Row = { keys: string[][]; what: string };

/** Every key the app answers to, by where it works. `keys` is a list of alternatives, each a chord. */
function groups(mod: string): { title: string; rows: Row[] }[] {
  return [
    {
      title: "anywhere",
      rows: [
        { keys: [["/"]], what: "search problems and companies" },
        { keys: [[mod, "z"]], what: "undo the last change" },
        { keys: [["esc"]], what: "close a menu or dismiss" },
        { keys: [["?"]], what: "show these shortcuts" },
      ],
    },
    {
      title: "search",
      rows: [
        { keys: [["↑"], ["↓"]], what: "move through results" },
        { keys: [["enter"]], what: "open the problem" },
        { keys: [[mod, "enter"]], what: "mark it solved" },
        { keys: [["enter"]], what: "pasted link: mark solved" },
        { keys: [["shift", "enter"]], what: "pasted link: open" },
      ],
    },
    {
      title: "sheet menu",
      rows: [
        { keys: [["↓"]], what: "open from the sheet's name" },
        { keys: [["↑"], ["↓"]], what: "choose a sheet" },
        { keys: [["enter"]], what: "switch to it" },
      ],
    },
    {
      title: "map",
      rows: [
        { keys: [["↑"], ["↓"]], what: "move between steps" },
        { keys: [["home"], ["end"]], what: "first or last step" },
      ],
    },
    {
      title: "problem tables",
      rows: [
        { keys: [[mod, "click"]], what: "add or drop a problem" },
        { keys: [["shift", "click"]], what: "select a range" },
        { keys: [[mod, "shift", "click"]], what: "add a range" },
        { keys: [["esc"]], what: "clear the selection" },
      ],
    },
  ];
}

function editable(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (/input|textarea|select/i.test(el.tagName) || el.isContentEditable);
}

/** Top-bar keyboard button: lists the app's shortcuts. `?` opens it from anywhere outside a text field. */
export function Shortcuts() {
  const [open, setOpen] = useState(false);
  const [mod, setMod] = useState("ctrl");
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popId = useId();

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setMod("⌘");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "?" && !e.metaKey && !e.ctrlKey && !e.altKey && !editable(e.target)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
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

  return (
    <div className="shortcuts" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="sheet-chip picker-button shortcuts-button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
        aria-label="Keyboard shortcuts"
        title="Keyboard shortcuts (?)"
        onClick={() => setOpen((o) => !o)}
      >
        <Keyboard size={14} strokeWidth={1.75} aria-hidden />
      </button>
      {open && (
        <div id={popId} className="picker-pop shortcuts-pop" role="dialog" aria-label="Keyboard shortcuts">
          {groups(mod).map((g) => (
            <section key={g.title} className="shortcuts-group">
              <h2 className="label">{g.title}</h2>
              <dl>
                {g.rows.map((r) => (
                  <div key={r.what} className="shortcuts-row">
                    <dt>{r.what}</dt>
                    <dd>
                      {r.keys.map((chord, i) => (
                        <span key={i} className="shortcuts-chord">
                          {i > 0 && <span className="faint"> / </span>}
                          {chord.map((k, j) => (
                            <span key={k}>
                              {j > 0 && <span className="faint">+</span>}
                              <kbd>{k}</kbd>
                            </span>
                          ))}
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

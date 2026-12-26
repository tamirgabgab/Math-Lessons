import { useState } from "react";
import { Icon } from "../ui/icons";
import { codeOf, codeProblem, findSymbols, SYMBOL_GROUPS, type MathSymbol, type OwnCodes } from "./symbols";

/** The legend of the shortcuts: search, a click that inserts, and changing a shortcut. */
export function Legend({ own, onPick, onOwn }: { own: OwnCodes; onPick: (s: MathSymbol) => void; onOwn: (codes: OwnCodes) => void }) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<{ symbol: MathSymbol; text: string; problem: string | null } | null>(null);
  const q = query.trim().replace(/^[\\/]/, "");
  const groups = q ? [{ id: "found", title: "תוצאות", symbols: findSymbols(q, own) }] : SYMBOL_GROUPS;

  const save = () => {
    if (!editing) return;
    const code = editing.text.trim().replace(/^\\/, "");
    const { [editing.symbol.code]: _, ...rest } = own;
    if (!code || code === editing.symbol.code) {
      // back to the first shortcut, unless it went to another symbol in the meantime
      const problem = codeProblem(editing.symbol, editing.symbol.code, rest);
      if (problem) return setEditing({ ...editing, problem });
      onOwn(rest);
      return setEditing(null);
    }
    const problem = codeProblem(editing.symbol, code, own);
    if (problem) return setEditing({ ...editing, problem });
    onOwn({ ...rest, [editing.symbol.code]: code });
    setEditing(null);
  };

  return (
    <section className="writer-legend" aria-label="מקרא הקיצורים">
      <input type="search" placeholder="חיפוש סמל, למשל אינטגרל" aria-label="חיפוש במקרא" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="legend-list">
        {groups.map((g) => (
          <div key={g.id}>
            <h3>{g.title}</h3>
            {g.symbols.map((s) => (
              <div key={s.code} className="legend-row">
                <button className="legend-pick" onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(s)} title="הוסף לדף">
                  <span className="sym" dir="ltr">{s.label}</span>
                  <span>{s.name}</span>
                </button>
                {editing?.symbol === s ? (
                  <form className="legend-edit" dir="ltr" onSubmit={(e) => {
                    e.preventDefault();
                    save();
                  }}>
                    <input
                      autoFocus
                      aria-label={`קיצור ל${s.name}`}
                      value={editing.text}
                      onChange={(e) => setEditing({ symbol: s, text: e.target.value, problem: null })}
                      onKeyDown={(e) => {
                        if (e.key !== "Escape") return;
                        e.preventDefault();
                        setEditing(null);
                      }}
                    />
                    <button className="icon-btn" title="שמור" aria-label="שמור את הקיצור"><Icon name="check" size={14} /></button>
                  </form>
                ) : (
                  <>
                    <span className="legend-codes" dir="ltr">
                      <code className={own[s.code] ? "own" : ""}>\{codeOf(s, own)}</code>
                      {s.typed && <code>{s.typed}</code>}
                    </span>
                    {SYMBOL_GROUPS.some((x) => x.symbols.includes(s)) && (
                      <button className="icon-btn legend-change" title="שנה את הקיצור" aria-label={`שנה את הקיצור של ${s.name}`} onClick={() => setEditing({ symbol: s, text: `\\${codeOf(s, own)}`, problem: null })}><Icon name="edit" size={13} /></button>
                    )}
                  </>
                )}
                {editing?.symbol === s && editing.problem && <p className="eq-error" role="alert">{editing.problem}</p>}
              </div>
            ))}
          </div>
        ))}
        {q && !groups[0].symbols.length && <p className="muted small">אין סמל כזה</p>}
      </div>
      <footer className="muted small">
        <span dir="ltr">\</span> ואז הקיצור ורווח.
        {Object.keys(own).length > 0 && <button className="btn small" onClick={() => onOwn({})}>החזר את כל הקיצורים</button>}
      </footer>
    </section>
  );
}

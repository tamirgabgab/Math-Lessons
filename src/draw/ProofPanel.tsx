import { useContext, useMemo, useRef, useState } from "react";
import type { ToolProps } from "../board/boardActions";
import { BUILTIN } from "../library/content";
import { Icon } from "../ui/icons";
import { placeOf, ProfileContext } from "../profiles/scope";
import { ToolPanel } from "../ui/ToolPanel";
import { proofGrid, REASONS, type ProofRow } from "./proof";
import { Check, Field, useKept } from "./ui";

const SYMBOLS = ["∠", "△", "∥", "⊥", "≅", "∼", "°", "½", "²", "⇒"];
const EMPTY: ProofRow = { claim: "", reason: "" };

export function ProofPanel({ board, onClose }: ToolProps) {
  const [given, setGiven] = useKept("proof.given", "");
  const [prove, setProve] = useKept("proof.prove", "");
  const [rows, setRows] = useKept<ProofRow[]>("proof.rows", [EMPTY, EMPTY, EMPTY]);
  const [reasons, setReasons] = useKept("proof.reasons", true);
  const [numbers, setNumbers] = useKept("proof.numbers", true);
  const box = useRef<HTMLDivElement>(null);
  // the field that gets a symbol from the buttons
  const [target, setTarget] = useState<HTMLInputElement | null>(null);
  const profile = useContext(ProfileContext);
  // the theorems of the lesson's own profile, when it has a list of them
  const suggestions = useMemo(() => {
    const four = profile === "u4";
    const theorems = BUILTIN.filter((i) => (four ? placeOf(profile, i)?.startsWith("geo.") : i.topic.startsWith("geo.")) && i.kind !== "pitfall");
    return [...REASONS.filter((x) => !four || !x.includes("צ.צ.ז")), ...theorems.map((i) => i.title)];
  }, [profile]);

  const set = (i: number, patch: Partial<ProofRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const focusClaim = (i: number) => setTimeout(() => box.current?.querySelectorAll<HTMLInputElement>("[data-claim]")[i]?.focus());
  const addRow = (at: number) => {
    setRows([...rows.slice(0, at), EMPTY, ...rows.slice(at)]);
    focusClaim(at);
  };
  const insertSymbol = (s: string) => {
    if (!target?.isConnected) return;
    const [a, b] = [target.selectionStart ?? target.value.length, target.selectionEnd ?? target.value.length];
    // the native setter makes React see the change
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(target, target.value.slice(0, a) + s + target.value.slice(b));
    target.dispatchEvent(new Event("input", { bubbles: true }));
    target.focus();
    target.setSelectionRange(a + s.length, a + s.length);
  };
  const filled = rows.filter((r) => r.claim.trim() || r.reason.trim());

  return (
    <ToolPanel
      title="טבלת הוכחה"
      onClose={onClose}
      footer={<button className="btn primary" disabled={filled.length === 0} onClick={() => board.diagram(proofGrid({ given, prove, rows: filled, reasons, numbers }))}>הוסף את הטבלה</button>}
    >
      <div ref={box} className="tool-section" onFocus={(e) => e.target instanceof HTMLInputElement && e.target.type === "text" && setTarget(e.target)}>
        <Field label="נתון" value={given} onChange={setGiven} dir="auto" width="100%" />
        <Field label="צריך להוכיח" value={prove} onChange={setProve} dir="auto" width="100%" />
        <div className="chips" role="group" aria-label="הוספת סימן לשדה">
          {SYMBOLS.map((s) => <button key={s} className="chip-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => insertSymbol(s)} aria-label={`הוסף ${s}`}>{s}</button>)}
        </div>
        <datalist id="proof-reasons">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
        <table className="proof-editor">
          <thead><tr><th>#</th><th>טענה</th><th>נימוק</th><th /></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td><input type="text" data-claim dir="auto" aria-label={`טענה ${i + 1}`} value={r.claim} onChange={(e) => set(i, { claim: e.target.value })} /></td>
                <td>
                  <input
                    type="text" dir="auto" list="proof-reasons" aria-label={`נימוק ${i + 1}`} value={r.reason}
                    onChange={(e) => set(i, { reason: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter") return;
                      e.preventDefault();
                      if (i === rows.length - 1) addRow(i + 1);
                      else focusClaim(i + 1);
                    }}
                  />
                </td>
                <td><button className="icon-btn" title={`מחק את שורה ${i + 1}`} aria-label={`מחק את שורה ${i + 1}`} disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Icon name="close" size={14} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="tool-row">
          <button className="btn small" onClick={() => addRow(rows.length)}>הוסף שורה</button>
          <button className="btn small" onClick={() => { setGiven(""); setProve(""); setRows([EMPTY, EMPTY, EMPTY]); }}>התחל הוכחה חדשה</button>
        </div>
        <p className="tool-hint">מקש Enter בנימוק עובר לשורה הבאה. ההשלמה בנימוק מגיעה מהמשפטים שבספרייה.</p>
      </div>
      <Check label="כתוב את הנימוקים (בלי סימון, העמודה נשארת ריקה לתלמיד)" value={reasons} onChange={setReasons} />
      <Check label="מספר את השורות" value={numbers} onChange={setNumbers} />
    </ToolPanel>
  );
}

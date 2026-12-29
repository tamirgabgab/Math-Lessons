import { readNumber } from "../../draw/nice";
import { Choice, Field } from "../../draw/ui";
import { MathInput } from "../../math/MathInput";
import * as N from "../num";

/** A function by its pieces, each one with its ends. The end of a row is the start of the next one. */
export interface Row { f: string; from: string; to: string }

export function RowsEditor({ rows, setRows, label }: { rows: Row[]; setRows: (rows: Row[]) => void; label: string }) {
  const change = (i: number, next: Partial<Row>) => setRows(rows.map((x, j) => (j === i ? { ...x, ...next } : x)));
  const resize = (count: number) => {
    const last = rows[rows.length - 1];
    if (count < rows.length) setRows([...rows.slice(0, count - 1), { ...rows[count - 1], to: last.to }]);
    else {
      const [a, b] = [readNumber(last.from), readNumber(last.to)];
      const middle = a !== null && b !== null ? N.recognise((a + b) / 2) : null;
      const cut = middle && middle.length < 2 ? plain(middle) : "0";
      setRows([...rows.slice(0, -1), { ...last, to: cut }, { f: "0", from: cut, to: last.to }]);
    }
  };
  return (
    <>
      <Choice label={label} value={String(rows.length)} onChange={(v) => resize(Number(v))} options={[["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"]].filter(([v]) => Math.abs(Number(v) - rows.length) < 2) as [string, string][]} />
      {rows.map((x, i) => (
        <div key={`${rows.length}:${i}`} className="tool-section" role="group" aria-label={`קטע ${i + 1}`}>
          <div className="field">
            <span>{rows.length > 1 ? `f(x) בקטע ${i + 1}` : "f(x)"}</span>
            <MathInput label={`הפונקציה בקטע ${i + 1}`} value={x.f} onChange={(f) => change(i, { f })} />
          </div>
          <div className="tool-row">
            <Field label="מ-x" value={x.from} width={80} onChange={(from) => setRows(rows.map((y, j) => (j === i ? { ...y, from } : j === i - 1 ? { ...y, to: from } : y)))} />
            <Field label="עד x" value={x.to} width={80} onChange={(to) => setRows(rows.map((y, j) => (j === i ? { ...y, to } : j === i + 1 ? { ...y, from: to } : y)))} />
          </div>
        </div>
      ))}
    </>
  );
}
/** π/2, as it's typed. */
function plain(a: N.Num): string {
  const [m] = a;
  if (!m) return "0";
  const n = `${m.q.n < 0n ? "-" : ""}${(m.q.n === 1n || m.q.n === -1n) && m.p ? "" : String(m.q.n).replace("-", "")}${m.p === 1 ? "π" : m.p ? `π^${m.p}` : ""}`;
  return m.q.d === 1n ? n : `${n}/${m.q.d}`;
}

import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Check, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { need } from "../../draw/nice";
import { Examples, Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { FRAMES, solveBasis, type Frame } from "../basis";
import * as coords from "../coords";
import { drawScene } from "../scene";
import { isAngle, solveSolid, THIRDS, type SolidKind, type Third } from "../solid";

type Group = "solid" | "basis" | "lines" | "planes" | "position";
type Task = "through" | "pointLine" | "triangle" | "plane3" | "planeLine" | "planePlane" | "pointPlane" | "twoLines" | "linePlane" | "twoPlanes";
type Data = Record<"A" | "B" | "C" | "P" | "l" | "m" | "p" | "q", string>;
const START: Data = { A: "1, 0, 0", B: "0, 2, 0", C: "0, 0, 3", P: "3, 1, 5", l: "(1,0,2)+t(2,1,-1)", m: "(3,1,1)+s(1,-1,2)", p: "2x-y+2z=6", q: "x+y+z=6" };
type Key = keyof Data;
const LABELS: Record<Key, string> = { A: "A", B: "B", C: "C", P: "P", l: "הישר", m: "הישר השני", p: "המישור", q: "המישור השני" };
interface TaskInfo { title: string; needs: readonly Key[]; run: (d: Data) => ReturnType<typeof coords.triangle>; examples?: readonly (readonly [string, Partial<Data>])[] }
const TASKS: Record<Task, TaskInfo> = {
  through: { title: "ישר דרך שתי נקודות", needs: ["A", "B", "C"], run: (d) => coords.lineThrough(d.A, d.B, d.C) },
  pointLine: { title: "מרחק נקודה מישר", needs: ["P", "l"], run: (d) => coords.pointLine(d.P, d.l) },
  triangle: { title: "משולש: צלעות, זווית ושטח", needs: ["A", "B", "C"], run: (d) => coords.triangle(d.A, d.B, d.C) },
  plane3: { title: "מישור דרך שלוש נקודות", needs: ["A", "B", "C"], run: (d) => coords.planeOfPoints(d.A, d.B, d.C) },
  planeLine: { title: "מישור שמאונך לישר", needs: ["P", "l"], run: (d) => coords.planeOfNormal(d.P, "line", d.l) },
  planePlane: { title: "מישור שמקביל למישור", needs: ["P", "p"], run: (d) => coords.planeOfNormal(d.P, "plane", d.p) },
  pointPlane: { title: "מרחק נקודה ממישור, היטל ושיקוף", needs: ["P", "p"], run: (d) => coords.pointToPlane(d.P, d.p) },
  twoLines: { title: "שני ישרים", needs: ["l", "m"], run: (d) => coords.twoLines(d.l, d.m), examples: [["נחתכים", { l: "(1,0,2)+t(2,1,-1)", m: "(3,1,1)+s(1,-1,2)" }], ["מצטלבים", { l: "(1,0,2)+t(2,1,-1)", m: "(0,1,1)+s(1,-1,2)" }], ["מקבילים", { l: "(1,0,2)+t(2,1,-1)", m: "(3,1,5)+s(-4,-2,2)" }]] },
  linePlane: { title: "ישר ומישור", needs: ["l", "p"], run: (d) => coords.lineAndPlane(d.l, d.p), examples: [["נחתכים", { l: "(1,0,2)+t(2,1,-1)", p: "x+y+2z=9" }], ["מקבילים", { l: "(1,0,2)+t(2,1,-1)", p: "x-y+z=9" }], ["מישור בשלוש נקודות", { l: "(0,0,0)+t(1,1,1)", p: "(1,0,0) (0,2,0) (0,0,3)" }]] },
  twoPlanes: { title: "שני מישורים", needs: ["p", "q"], run: (d) => coords.twoPlanes(d.p, d.q), examples: [["נחתכים", { p: "2x-y+2z=3", q: "x+y+z=6" }], ["מקבילים", { p: "x-2y+2z=6", q: "2x-4y+4z=3" }]] },
};
const GROUPS: Record<"lines" | "planes" | "position", readonly Task[]> = { lines: ["through", "pointLine", "triangle"], planes: ["plane3", "planeLine", "planePlane", "pointPlane"], position: ["twoLines", "linePlane", "twoPlanes"] };

interface SolidData { base: readonly string[]; third: Third; value: string }
const SOLIDS: Record<SolidKind, { title: string; base: readonly string[]; start: SolidData }> = {
  box: { title: "תיבה", base: ["AB", "BC"], start: { base: ["3", "4"], third: "height", value: "12" } },
  pyramid4: { title: "פירמידה ישרה, בסיס מלבן או ריבוע", base: ["AB", "BC"], start: { base: ["6", "6"], third: "edge", value: "5" } },
  pyramid3: { title: "פירמידה ישרה, בסיס משולש שווה־צלעות", base: ["צלע הבסיס"], start: { base: ["6"], third: "height", value: "4" } },
  prism: { title: "מנסרה ישרה משולשת", base: ["AB", "AC", "הזווית A"], start: { base: ["5", "8", "60"], third: "diagonalAngle", value: "45" } },
  cone: { title: "חרוט", base: ["הרדיוס"], start: { base: ["3"], third: "slant", value: "5" } },
};

export function SpatialPanel({ board, onClose }: ToolProps) {
  const [group, setGroup] = useKept<Group>("sp.group", "solid");
  const [chosen, setChosen] = useKept<Record<"lines" | "planes" | "position", Task>>("sp.task", { lines: "through", planes: "plane3", position: "twoLines" });
  const [data, setData] = useKept<Data>("sp.data", START);
  const [kind, setKind] = useKept<SolidKind>("sp.kind", "pyramid4");
  const [solids, setSolids] = useKept<Partial<Record<SolidKind, SolidData>>>("sp.solids", {});
  const [inA, setInA] = useKept("sp.inA", false);
  const [show, setShow] = useKept("sp.show", { angles: true, areas: false, volume: true });
  const [frame, setFrame] = useKept<Frame>("sp.frame", "box");
  const [points, setPoints] = useKept("sp.points", "M=BC 1:2; N=C'D'");
  const [pair, setPair] = useKept<readonly [string, string]>("sp.pair", ["MN", "AC'"]);
  const [numbers, setNumbers] = useKept("sp.numbers", true);
  const [sizes, setSizes] = useKept<readonly string[]>("sp.sizes", ["2", "3", "4", "90", "90", "90"]);

  const solid = solids[kind] ?? SOLIDS[kind].start;
  const setSolid = (next: Partial<SolidData>) => setSolids({ ...solids, [kind]: { ...solid, ...next } });
  const task = group === "solid" || group === "basis" ? null : chosen[group];
  const { value, error } = useMemo(() => attempt(() => {
    if (task) { const a = TASKS[task].run(data); return { ...a, drawing: drawScene(a.scene) }; }
    if (group === "solid") return solveSolid({ kind, base: solid.base.map((x, i) => need(x, SOLIDS[kind].base[i])), third: solid.third, value: need(solid.value, "הנתון השלישי"), unit: inA ? "a" : "", ...show });
    const n = numbers ? sizes.map((x, i) => need(x, i < 3 ? "האורך" : "הזווית")) : null;
    return solveBasis({ frame, points, first: pair[0], second: pair[1], lengths: n && [n[0], n[1], n[2]], angles: n ? [n[3], n[4], n[5]] : [90, 90, 90] });
  }), [task, group, data, kind, solid, inA, show, frame, points, pair, numbers, sizes]);

  return (
    <ToolPanel title="מרחב בצעדים" onClose={onClose} footer={value && <button className="btn primary" onClick={() => board.diagram(value.drawing)}>הוסף את הציור</button>}>
      <Pick label="הנושא" value={group} onChange={setGroup} options={[["solid", "גוף עם מידות (טריגו במרחב)"], ["basis", "וקטורים u, v, w בתוך גוף"], ["lines", "נקודות וישרים"], ["planes", "מישורים"], ["position", "מצב הדדי וזוויות"]]} />
      {task && group !== "solid" && group !== "basis" && (
        <>
          <Pick label="השאלה" value={task} onChange={(t) => setChosen({ ...chosen, [group]: t })} options={GROUPS[group].map((t) => [t, TASKS[t].title] as const)} />
          <div className="tool-row">
            {TASKS[task].needs.map((k) => <Field key={k} label={k === "C" && task === "through" ? "C (לא חובה)" : LABELS[k]} value={data[k]} onChange={(v) => setData({ ...data, [k]: v })} width={k.length === 1 && /[A-Z]/.test(k) ? 105 : "100%"} />)}
          </div>
          {TASKS[task].examples && <Examples<readonly [Partial<Data>]> list={TASKS[task].examples!} use={(d) => setData({ ...data, ...d })} />}
          {TASKS[task].needs.some((k) => k === "l" || k === "m") && <p className="tool-hint">ישר: <bdi dir="ltr">(1,0,2)+t(2,1,-1)</bdi>, או שתי נקודות עליו.</p>}
          {TASKS[task].needs.some((k) => k === "p" || k === "q") && <p className="tool-hint">מישור: משוואה, או שלוש נקודות: <bdi dir="ltr">(1,0,0) (0,2,0) (0,0,3)</bdi></p>}
        </>
      )}
      {group === "solid" && (
        <>
          <Pick label="הגוף" value={kind} onChange={setKind} options={(Object.keys(SOLIDS) as SolidKind[]).map((k) => [k, SOLIDS[k].title] as const)} />
          <div className="tool-row">
            {SOLIDS[kind].base.map((label, i) => <Field key={label} label={label} value={solid.base[i]} onChange={(v) => setSolid({ base: solid.base.map((x, j) => (i === j ? v : x)) })} width={95} />)}
          </div>
          <Pick label="הנתון השלישי" value={solid.third} onChange={(third) => setSolid({ third, value: isAngle(third) === isAngle(solid.third) ? solid.value : isAngle(third) ? "50" : "10" })} options={THIRDS[kind]} />
          <div className="tool-row"><Field label={isAngle(solid.third) ? "הגודל במעלות" : "האורך"} value={solid.value} onChange={(v) => setSolid({ value: v })} width={110} /></div>
          <Check label="האורכים הם כפולות של a" value={inA} onChange={setInA} />
          <Check label="זוויות" value={show.angles} onChange={(angles) => setShow({ ...show, angles })} />
          <Check label="שטח מעטפת ופנים" value={show.areas} onChange={(areas) => setShow({ ...show, areas })} />
          <Check label="נפח" value={show.volume} onChange={(volume) => setShow({ ...show, volume })} />
        </>
      )}
      {group === "basis" && (
        <>
          <Pick label="הגוף" value={frame} onChange={setFrame} options={FRAMES} />
          <Field label="נקודות נוספות" value={points} onChange={setPoints} width="100%" />
          <p className="tool-hint"><bdi dir="ltr">M=BC 1:2</bdi> נקודה שמחלקת קטע, <bdi dir="ltr">N=SC</bdi> אמצע, <bdi dir="ltr">G=SAB</bdi> מפגש תיכונים, <bdi dir="ltr">M=BC t</bdi> יחס לא ידוע שמוצאים מניצבות.</p>
          <div className="tool-row">
            <Field label="הווקטור" value={pair[0]} onChange={(v) => setPair([v, pair[1]])} width={95} />
            <Field label="וקטור שני" value={pair[1]} onChange={(v) => setPair([pair[0], v])} width={95} />
          </div>
          <Choice label="אורכים וזוויות" value={numbers ? "yes" : "no"} onChange={(v) => setNumbers(v === "yes")} options={[["yes", "נתונים"], ["no", "רק להביע"]]} />
          {numbers && <div className="tool-row">{["|u|", "|v|", "|w|", "∠(u,v)", "∠(u,w)", "∠(v,w)"].map((label, i) => <Field key={label} label={<bdi dir="ltr">{label}</bdi>} value={sizes[i]} onChange={(v) => setSizes(sizes.map((x, j) => (i === j ? v : x)))} width={95} />)}</div>}
          <Examples<readonly [Frame, string, string, string, string | null]> list={[["תיבה", "box", "M=BC 1:2; N=C'D'", "MN", "AC'", "2,3,4,90,90,90"], ["פירמידה", "pyramid", "M=SC; G=SAB", "BM", "AG", "2,2,2,90,60,60"], ["מוצאים t", "tetra", "M=BC t", "AM", "BC", "2,3,4,60,90,90"], ["רק להביע", "prism", "M=BC; N=B'C'", "MN", "AA'", null]]} use={(f, ps, a, b, s) => { setFrame(f); setPoints(ps); setPair([a, b]); setNumbers(!!s); if (s) setSizes(s.split(",")); }} />
        </>
      )}
      {error && <Problem text={error} />}
      {value && <Solution answer={value} board={board}><Preview skeletons={value.drawing} /></Solution>}
    </ToolPanel>
  );
}

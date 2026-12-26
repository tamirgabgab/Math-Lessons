import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Check, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { need } from "../../draw/nice";
import { useFourUnits } from "../../profiles/scope";
import { Examples, Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { bodyOf, FRAMES, lettersOf, solveBasis, type Frame, type Three } from "../basis";
import * as coords from "../coords";
import { crossLines, crossPlane, normalTo } from "../crossing";
import { drawScene } from "../scene";
import { isAngle, solveSolid, THIRDS, type SolidKind, type Third } from "../solid";
import type { SpaceAnswer } from "../space";
import * as vectors from "../vectors";
import { LettersSpace } from "./LettersSpace";

type Group = "vectors" | "lines" | "planes" | "position" | "basis" | "solid" | "letters";
type CoordGroup = Exclude<Group, "basis" | "solid" | "letters">;
type Task = "two" | "normal" | "projection" | "division" | "through" | "pointLine" | "triangle" | "volume" | "plane3" | "planeSpan" | "planeLine" | "planePlane" | "pointPlane" | "twoLines" | "linePlane" | "twoPlanes";
type Data = Record<"u" | "v" | "A" | "B" | "C" | "S" | "P" | "ratio" | "l" | "m" | "p" | "q" | "span", string>;
const START: Data = { u: "1, 2, 2", v: "2, 0, 1", A: "1, 0, 0", B: "0, 2, 0", C: "0, 0, 3", S: "4, 4, 4", P: "3, 1, 5", ratio: "1:3", l: "(1,0,2)+t(2,1,-1)", m: "(3,1,1)+s(1,-1,2)", p: "2x-y+2z=6", q: "x+y+z=6", span: "(1,0,2)+t(1,1,0)+s(0,1,1)" };
type Key = keyof Data;
const LABELS: Record<Key, string> = { u: "הווקטור u", v: "הווקטור v", A: "A", B: "B", C: "C", S: "S", P: "P", ratio: "היחס AP:PB", l: "הישר", m: "הישר השני", p: "המישור", q: "המישור השני", span: "המישור" };
interface TaskInfo { title: string; needs: readonly Key[]; run: (d: Data, way: coords.Way) => SpaceAnswer; examples?: readonly (readonly [string, Partial<Data>])[]; /** The answer depends on how a normal is found. */ normal?: (d: Data) => boolean }
const always = () => true;
const unwritten = (...keys: Key[]) => (d: Data) => keys.some((k) => !d[k].includes("="));
const TASKS: Record<Task, TaskInfo> = {
  two: { title: "אורך, מכפלה סקלרית וזווית", needs: ["u", "v"], run: (d) => vectors.twoVectors(d.u, d.v), examples: [["זווית חדה", { u: "1, 2, 2", v: "2, 0, 1" }], ["מאונכים", { u: "1, 1, 0", v: "1, -1, 5" }], ["מקבילים", { u: "1, -2, 3", v: "-2, 4, -6" }]] },
  normal: { title: "וקטור מאונך ושטח (מכפלה וקטורית)", needs: ["u", "v"], run: (d) => vectors.perpendicular(d.u, d.v) },
  projection: { title: "היטל של u על v", needs: ["u", "v"], run: (d) => vectors.projection(d.u, d.v) },
  division: { title: "נקודה שמחלקת קטע ביחס", needs: ["A", "B", "ratio"], run: (d) => vectors.division(d.A, d.B, d.ratio), examples: [["רבע הדרך", { A: "1, 2, 3", B: "5, -2, 7", ratio: "1:3" }], ["אמצע", { A: "1, 2, 3", B: "5, -2, 7", ratio: "1:1" }]] },
  through: { title: "ישר דרך שתי נקודות", needs: ["A", "B", "C"], run: (d) => coords.lineThrough(d.A, d.B, d.C) },
  pointLine: { title: "מרחק נקודה מישר", needs: ["P", "l"], run: (d) => coords.pointLine(d.P, d.l) },
  triangle: { title: "משולש: צלעות, זווית ושטח", needs: ["A", "B", "C"], run: (d) => coords.triangle(d.A, d.B, d.C) },
  volume: { title: "פירמידה: שטח, נפח וגובה", needs: ["A", "B", "C", "S"], run: (d) => vectors.volume(d.A, d.B, d.C, d.S) },
  plane3: { title: "מישור דרך שלוש נקודות", needs: ["A", "B", "C"], run: (d, way) => coords.planeOfPoints(d.A, d.B, d.C, way), normal: always },
  planeSpan: { title: "מהצגה פרמטרית למשוואה", needs: ["span"], run: (d, way) => coords.planeOfSpan(d.span, way), normal: always },
  planeLine: { title: "מישור שמאונך לישר", needs: ["P", "l"], run: (d) => coords.planeOfNormal(d.P, "line", d.l) },
  planePlane: { title: "מישור שמקביל למישור", needs: ["P", "p"], run: (d) => coords.planeOfNormal(d.P, "plane", d.p) },
  pointPlane: { title: "מרחק נקודה ממישור, היטל ושיקוף", needs: ["P", "p"], run: (d, way) => coords.pointToPlane(d.P, d.p, way), normal: unwritten("p") },
  twoLines: { title: "שני ישרים", needs: ["l", "m"], run: (d, way) => coords.twoLines(d.l, d.m, way), normal: always, examples: [["נחתכים", { l: "(1,0,2)+t(2,1,-1)", m: "(3,1,1)+s(1,-1,2)" }], ["מצטלבים", { l: "(1,0,2)+t(2,1,-1)", m: "(0,1,1)+s(1,-1,2)" }], ["מקבילים", { l: "(1,0,2)+t(2,1,-1)", m: "(3,1,5)+s(-4,-2,2)" }]] },
  linePlane: { title: "ישר ומישור", needs: ["l", "p"], run: (d, way) => coords.lineAndPlane(d.l, d.p, way), normal: unwritten("p"), examples: [["נחתכים", { l: "(1,0,2)+t(2,1,-1)", p: "x+y+2z=9" }], ["מקבילים", { l: "(1,0,2)+t(2,1,-1)", p: "x-y+z=9" }], ["מישור בשלוש נקודות", { l: "(0,0,0)+t(1,1,1)", p: "(1,0,0) (0,2,0) (0,0,3)" }]] },
  twoPlanes: { title: "שני מישורים", needs: ["p", "q"], run: (d, way) => coords.twoPlanes(d.p, d.q, way), normal: always, examples: [["נחתכים", { p: "2x-y+2z=3", q: "x+y+z=6" }], ["מקבילים", { p: "x-2y+2z=6", q: "2x-4y+4z=3" }]] },
};
const GROUPS: Record<CoordGroup, readonly Task[]> = { vectors: ["two", "normal", "projection", "division"], lines: ["through", "pointLine", "triangle", "volume"], planes: ["plane3", "planeSpan", "planeLine", "planePlane", "pointPlane"], position: ["twoLines", "linePlane", "twoPlanes"] };

/** 4 units: no equations of lines and planes, no vector product, and no angles in a solid by measures. */
const FOUR: Partial<Record<CoordGroup, readonly Task[]>> = { vectors: ["two", "division"], lines: ["triangle"] };
const TITLES: [Group, string][] = [["vectors", "וקטורים: אורך, זווית, היטל"], ["lines", "נקודות וישרים"], ["planes", "מישורים"], ["position", "מצב הדדי וזוויות"], ["basis", "וקטורים u, v, w בתוך גוף"], ["solid", "גוף עם מידות (טריגו במרחב)"], ["letters", "עם פרמטרים"]];
const FOUR_TITLES: [Group, string][] = [["vectors", "וקטורים: אורך, זווית וחלוקת קטע"], ["lines", "משולש לפי קדקודים"], ["basis", "וקטורים u, v, w בתוך גוף"]];

/** The questions in a solid by u, v, w. */
type Ask = "express" | "lines" | "plane" | "normal";
type Couple = readonly [string, string];
const ASKS: Record<Ask, { title: string; labels: Couple; start: Couple; hint: string }> = {
  express: { title: "הבעה, אורך וזווית", labels: ["הווקטור", "וקטור שני"], start: ["MN", "AC'"], hint: "" },
  lines: { title: "חיתוך של שני ישרים", labels: ["הישר", "הישר השני"], start: ["AC'", "BD'"], hint: "" },
  plane: { title: "חיתוך של ישר ומישור", labels: ["הישר", "המישור"], start: ["AC'", "A'BD"], hint: "מישור כותבים בשלוש נקודות." },
  normal: { title: "האם ישר מאונך למישור", labels: ["הישר", "המישור"], start: ["AC'", "A'BD"], hint: "מישור כותבים בשלוש נקודות." },
};
interface Example { ask: Ask; frame: Frame; points: string; pair: Couple; sizes: string | null }
const EXAMPLES: readonly (readonly [string, Example])[] = [
  ["תיבה", { ask: "express", frame: "box", points: "M=BC 1:2; N=C'D'", pair: ["MN", "AC'"], sizes: "2,3,4,90,90,90" }],
  ["פירמידה", { ask: "express", frame: "pyramid", points: "M=SC; G=SAB", pair: ["BM", "AG"], sizes: "2,2,2,90,60,60" }],
  ["מוצאים t", { ask: "express", frame: "tetra", points: "M=BC t", pair: ["AM", "BC"], sizes: "2,3,4,60,90,90" }],
  ["רק להביע", { ask: "express", frame: "prism", points: "M=BC; N=B'C'", pair: ["MN", "AA'"], sizes: null }],
  ["חיתוך תיכונים", { ask: "lines", frame: "tetra", points: "G=ABC; H=SBC", pair: ["SG", "AH"], sizes: null }],
  ["אלכסון ומישור", { ask: "plane", frame: "box", points: "", pair: ["AC'", "A'BD"], sizes: null }],
  ["ניצב למישור", { ask: "normal", frame: "box", points: "", pair: ["AC'", "A'BD"], sizes: "4,4,4,90,90,90" }],
];

interface SolidData { base: readonly string[]; third: Third; value: string }
const SOLIDS: Record<SolidKind, { title: string; base: readonly string[]; start: SolidData }> = {
  box: { title: "תיבה", base: ["AB", "BC"], start: { base: ["3", "4"], third: "height", value: "5" } },
  pyramid4: { title: "פירמידה ישרה, בסיס מלבן או ריבוע", base: ["AB", "BC"], start: { base: ["6", "6"], third: "edge", value: "9" } },
  pyramid3: { title: "פירמידה ישרה, בסיס משולש שווה־צלעות", base: ["צלע הבסיס"], start: { base: ["6"], third: "height", value: "4" } },
  prism: { title: "מנסרה ישרה משולשת", base: ["AB", "AC", "הזווית A"], start: { base: ["5", "8", "60"], third: "diagonalAngle", value: "45" } },
  cone: { title: "חרוט", base: ["הרדיוס"], start: { base: ["3"], third: "slant", value: "5" } },
};

export function SpatialPanel({ board, onClose }: ToolProps) {
  const four = useFourUnits();
  const [keptGroup, setGroup] = useKept<Group>("sp.group", "vectors");
  const titles = four ? FOUR_TITLES : TITLES;
  const group = titles.some(([id]) => id === keptGroup) ? keptGroup : "vectors";
  const tasksOf = (g: CoordGroup) => (four && FOUR[g]) || GROUPS[g];
  const [chosen, setChosen] = useKept<Partial<Record<CoordGroup, Task>>>("sp.task", {});
  // a figure of an older version may have fewer fields
  const [typed, setTyped] = useKept<Partial<Data>>("sp.data", {});
  const [way, setWay] = useKept<coords.Way>("sp.way", "equations");
  const [kind, setKind] = useKept<SolidKind>("sp.kind", "pyramid4");
  const [solids, setSolids] = useKept<Partial<Record<SolidKind, SolidData>>>("sp.solids", {});
  const [inA, setInA] = useKept("sp.inA", false);
  const [show, setShow] = useKept("sp.show", { angles: true, areas: false, volume: true });
  const [keptAsk, setAsk] = useKept<Ask>("sp.ask", "express");
  const asks = (Object.keys(ASKS) as Ask[]).filter((k) => !four || k === "express" || k === "normal");
  const ask = asks.includes(keptAsk) ? keptAsk : "express";
  const [frame, setFrame] = useKept<Frame>("sp.frame", "box");
  const [letters, setLetters] = useKept("sp.letters", "");
  const [points, setPoints] = useKept("sp.points", "M=BC 1:2; N=C'D'");
  const [pair, setPair] = useKept<Couple>("sp.pair", ASKS.express.start);
  // each of the other questions remembers its own line and plane
  const [others, setOthers] = useKept<Partial<Record<Ask, Couple>>>("sp.others", {});
  const [numbers, setNumbers] = useKept("sp.numbers", true);
  const [sizes, setSizes] = useKept<readonly string[]>("sp.sizes", ["2", "3", "4", "90", "90", "90"]);

  const data = useMemo<Data>(() => ({ ...START, ...typed }), [typed]);
  const setData = (next: Partial<Data>) => setTyped({ ...typed, ...next });
  const solid = solids[kind] ?? SOLIDS[kind].start;
  const setSolid = (next: Partial<SolidData>) => setSolids({ ...solids, [kind]: { ...solid, ...next } });
  const task = group === "solid" || group === "basis" || group === "letters" ? null : (tasksOf(group).find((t) => t === chosen[group]) ?? tasksOf(group)[0]);
  const [one, two] = ask === "express" ? pair : (others[ask] ?? ASKS[ask].start);
  const setCouple = (next: Couple, to = ask) => (to === "express" ? setPair(next) : setOthers({ ...others, [to]: next }));
  const { value, error } = useMemo(() => attempt(() => {
    if (group === "letters") return null;
    if (task) { const a = TASKS[task].run(data, way); return { ...a, drawing: drawScene(a.scene) }; }
    if (group === "solid") return solveSolid({ kind, base: solid.base.map((x, i) => need(x, SOLIDS[kind].base[i])), third: solid.third, value: need(solid.value, "הנתון השלישי"), unit: inA ? "a" : "", ...show });
    const n = numbers ? sizes.map((x, i) => need(x, i < 3 ? "האורך" : "הזווית")) : null;
    const setup = { frame, letters, points, lengths: n && ([n[0], n[1], n[2]] as Three), angles: (n ? [n[3], n[4], n[5]] : [90, 90, 90]) as Three };
    if (ask === "express") return solveBasis({ ...setup, first: one, second: two });
    return { lines: crossLines, plane: crossPlane, normal: normalTo }[ask](setup, one, two);
  }), [task, group, data, way, kind, solid, inA, show, ask, frame, letters, points, one, two, numbers, sizes]);

  const names = useMemo(() => attempt(() => bodyOf(frame, letters)).value?.names ?? lettersOf(frame), [frame, letters]);
  const info = task && TASKS[task];
  return (
    <ToolPanel title={four ? "וקטורים בצעדים" : "וקטורים ומרחב בצעדים"} onClose={onClose} footer={value && <button className="btn primary" onClick={() => board.diagram(value.drawing)}>הוסף את הציור</button>}>
      <Pick label="הנושא" value={group} onChange={setGroup} options={titles} />
      {group === "letters" && <LettersSpace board={board} />}
      {task && info && group !== "solid" && group !== "basis" && group !== "letters" && (
        <>
          <Pick label="השאלה" value={task} onChange={(t) => setChosen({ ...chosen, [group]: t })} options={tasksOf(group).map((t) => [t, TASKS[t].title] as const)} />
          <div className="tool-row">
            {info.needs.map((k) => <Field key={k} label={k === "C" && task === "through" ? "C (לא חובה)" : LABELS[k]} value={data[k]} onChange={(v) => setData({ [k]: v })} width={/^[A-Zuv]$|ratio/.test(k) ? 105 : "100%"} />)}
          </div>
          {info.examples && <Examples<readonly [Partial<Data>]> list={info.examples} use={setData} />}
          {info.needs.some((k) => k === "l" || k === "m") && <p className="tool-hint">ישר: <bdi dir="ltr">(1,0,2)+t(2,1,-1)</bdi>, או שתי נקודות עליו.</p>}
          {info.needs.some((k) => k === "p" || k === "q") && <p className="tool-hint">מישור: משוואה, שלוש נקודות <bdi dir="ltr">(1,0,0) (0,2,0) (0,0,3)</bdi>, או הצגה פרמטרית <bdi dir="ltr">(1,0,2)+t(1,1,0)+s(0,1,1)</bdi></p>}
          {info.normal?.(data) && <Choice label="איך מוצאים וקטור מאונך" value={way} onChange={setWay} options={[["equations", "שתי משוואות"], ["product", "מכפלה וקטורית"]]} />}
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
          <Pick label="השאלה" value={ask} onChange={setAsk} options={asks.map((k) => [k, ASKS[k].title] as const)} />
          <Pick label="הגוף" value={frame} onChange={(f) => { setFrame(f); setLetters(""); }} options={FRAMES} />
          <div className="tool-row">
            {ASKS[ask].labels.map((label, i) => <Field key={label} label={label} value={[one, two][i]} onChange={(v) => setCouple(i ? [one, v] : [v, two])} width={95} />)}
          </div>
          {ASKS[ask].hint && <p className="tool-hint">{ASKS[ask].hint}</p>}
          <Field label="נקודות נוספות" value={points} onChange={setPoints} width="100%" />
          <p className="tool-hint"><bdi dir="ltr">M=BC 1:2</bdi> נקודה שמחלקת קטע, <bdi dir="ltr">N=SC</bdi> אמצע, <bdi dir="ltr">G=SAB</bdi> מפגש תיכונים{ask === "express" && <>, <bdi dir="ltr">M=BC t</bdi> יחס לא ידוע שמוצאים מניצבות</>}.</p>
          <Choice label="אורכים וזוויות" value={numbers ? "yes" : "no"} onChange={(v) => setNumbers(v === "yes")} options={[["yes", "נתונים"], ["no", ask === "express" ? "רק להביע" : "לא נתונים"]]} />
          {numbers && <div className="tool-row">{["|u|", "|v|", "|w|", "∠(u,v)", "∠(u,w)", "∠(v,w)"].map((label, i) => <Field key={label} label={<bdi dir="ltr">{label}</bdi>} value={sizes[i]} onChange={(v) => setSizes(sizes.map((x, j) => (i === j ? v : x)))} width={95} />)}</div>}
          <Field label="אותיות אחרות לקודקודים (לא חובה)" value={letters} onChange={setLetters} hint={lettersOf(frame).join("")} width="100%" />
          <p className="tool-hint">לפי הסדר: <bdi dir="ltr">{names.join(", ")}</bdi>. הווקטורים u, v, w יוצאים מ-<bdi dir="ltr">{names[0]}</bdi>.</p>
          <Examples<readonly [Example]> list={EXAMPLES.filter(([, e]) => asks.includes(e.ask))} use={(e) => { setAsk(e.ask); setFrame(e.frame); setLetters(""); setPoints(e.points); setCouple(e.pair, e.ask); setNumbers(!!e.sizes); if (e.sizes) setSizes(e.sizes.split(",")); }} />
        </>
      )}
      {error && <Problem text={error} />}
      {value && <Solution answer={value} board={board}><Preview skeletons={value.drawing} /></Solution>}
    </ToolPanel>
  );
}

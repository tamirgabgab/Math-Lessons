import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { SOLIDS } from "../../draw/solids";
import { attempt, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { StepList } from "../../linalg/ui/parts";
import { ParaView } from "../../para/ParaView";
import { ToolPanel } from "../../ui/ToolPanel";
import { readPlane, readVector, type Answer, type V3 } from "../common";
import * as C from "../coords";
import * as S from "../solid";

/** v is a vector or a point, e the equation of a plane, n a number. */
type Kind = "v" | "e" | "n";
interface Input { key: string; label: string; start: string; kind?: Kind }
interface Task { id: string; label: string; fields: Input[]; solve: (get: { v: (key: string) => V3; e: (key: string) => ReturnType<typeof readPlane>; n: (key: string) => number }) => Answer }
const f = (key: string, label: string, start: string, kind: Kind = "v"): Input => ({ key, label, start, kind });
const line = (n: "" | "2", p: string, d: string) => [f(`p${n}`, n ? "נקודה על הישר השני" : "נקודה על הישר", p), f(`d${n}`, n ? "כיוון הישר השני" : "כיוון הישר", d)];
const PLANE = "x+2y+2z-6=0";
const UV = [f("u", "הווקטור u", "1, 2, 2"), f("v", "הווקטור v", "2, 0, 1")];
const ABC = [f("A", "הנקודה A", "1, 0, 0"), f("B", "הנקודה B", "0, 2, 0"), f("C", "הנקודה C", "0, 0, 3")];
const GROUPS: { id: string; label: string; tasks: Task[] }[] = [
  {
    id: "vectors", label: "וקטורים", tasks: [
      { id: "two", label: "אורך, מכפלה וזווית", fields: UV, solve: (g) => C.twoVectors(g.v("u"), g.v("v")) },
      { id: "normal", label: "וקטור מאונך ושטח", fields: UV, solve: (g) => C.perpendicular(g.v("u"), g.v("v")) },
      { id: "projection", label: "היטל של וקטור", fields: UV, solve: (g) => C.projection(g.v("u"), g.v("v")) },
      { id: "division", label: "חלוקת קטע ביחס", fields: [f("A", "הנקודה A", "1, 2, 3"), f("B", "הנקודה B", "5, -2, 7"), f("k", "AP:PB =", "1", "n"), f("l", ":", "3", "n")], solve: (g) => C.division(g.v("A"), g.v("B"), g.n("k"), g.n("l")) },
    ],
  },
  {
    id: "planes", label: "מישורים", tasks: [
      { id: "plane3", label: "מישור דרך 3 נקודות", fields: ABC, solve: (g) => C.plane3(g.v("A"), g.v("B"), g.v("C")) },
      { id: "plane-param", label: "מהצגה פרמטרית למשוואה", fields: [f("P", "נקודה במישור", "1, 0, 2"), f("u", "כיוון ראשון", "1, 1, 0"), f("v", "כיוון שני", "0, 1, 1")], solve: (g) => C.planeOf(g.v("P"), g.v("u"), g.v("v")) },
      { id: "two-planes", label: "שני מישורים", fields: [f("e", "המישור הראשון", PLANE, "e"), f("e2", "המישור השני", "2x-y+z=3", "e")], solve: (g) => C.twoPlanes(g.e("e"), g.e("e2")) },
      { id: "volume", label: "שטח, נפח וגובה", fields: [...ABC, f("S", "הנקודה S", "4, 4, 4")], solve: (g) => C.pyramid(g.v("A"), g.v("B"), g.v("C"), g.v("S")) },
    ],
  },
  {
    id: "lines", label: "ישרים ומרחקים", tasks: [
      { id: "line-plane", label: "ישר ומישור", fields: [...line("", "1, 0, 2", "1, 1, 0"), f("e", "המישור", PLANE, "e")], solve: (g) => C.linePlane(g.v("p"), g.v("d"), g.e("e")) },
      { id: "lines", label: "שני ישרים", fields: [...line("", "1, 0, 2", "1, 1, 0"), ...line("2", "0, 1, 0", "0, 1, 1")], solve: (g) => C.twoLines(g.v("p"), g.v("d"), g.v("p2"), g.v("d2")) },
      { id: "point-plane", label: "נקודה ומישור", fields: [f("P", "הנקודה P", "3, 4, 5"), f("e", "המישור", PLANE, "e")], solve: (g) => C.distancePlane(g.v("P"), g.e("e")) },
      { id: "point-line", label: "נקודה וישר", fields: [f("P", "הנקודה P", "3, 4, 5"), ...line("", "1, 0, 2", "1, 1, 0")], solve: (g) => C.distanceLine(g.v("P"), g.v("p"), g.v("d")) },
    ],
  },
];
const TASKS = GROUPS.flatMap((g) => g.tasks);

type SolidTask = "vector" | "length" | "angle" | "cross" | "cross-plane" | "normal";
const SOLID_TASKS: [SolidTask, string, second?: string][] = [["vector", "ביטוי וקטור"], ["length", "אורך"], ["angle", "זווית", "הווקטור השני"], ["cross", "חיתוך של שני ישרים", "הישר השני"], ["cross-plane", "חיתוך של ישר ומישור", "המישור"], ["normal", "ניצב למישור", "המישור"]];
/** The fields of the solid. Everything is text, as it was typed. */
interface Typed { kind: S.Kind; letters: string; lengths: string[]; angles: string[]; points: string[][]; one: string; two: string }
const none = ["", "", "1", "1"];
const EXAMPLES: { label: string; task: SolidTask; typed: Typed }[] = [
  { label: "תיבה: אורך קטע", task: "length", typed: { kind: "box", letters: "", lengths: ["4", "4", "6"], angles: ["90", "90", "90"], points: [["M", "BB'", "1", "1"], ["N", "A'D'", "1", "3"], none], one: "MN", two: "" } },
  { label: "קובייה: אלכסון ומישור", task: "cross-plane", typed: { kind: "box", letters: "", lengths: ["4", "4", "4"], angles: ["90", "90", "90"], points: [none, none, none], one: "AC'", two: "A'BD" } },
  { label: "פירמידה מרובעת: זווית", task: "angle", typed: { kind: "pyramid", letters: "", lengths: ["4", "4", "4"], angles: ["90", "60", "60"], points: [["M", "SB", "1", "1"], ["N", "SD", "1", "2"], none], one: "AM", two: "BD" } },
  { label: "פירמידה משולשת: חיתוך תיכונים", task: "cross", typed: { kind: "tetrahedron", letters: "", lengths: ["6", "6", "6"], angles: ["60", "60", "60"], points: [["G", "ABC", "1", "1"], ["H", "SBC", "1", "1"], none], one: "SG", two: "AH" } },
  { label: "מנסרה: ביטוי וקטור", task: "vector", typed: { kind: "prism", letters: "", lengths: ["3", "4", "5"], angles: ["60", "90", "90"], points: [["M", "BC", "2", "1"], ["N", "A'C'", "1", "1"], none], one: "MN", two: "" } },
];
const SOLVE: Record<SolidTask, (s: S.Setup, one: string, two: string) => Answer> = { vector: S.vector, length: S.length, angle: S.angle, cross: S.crossLines, "cross-plane": S.crossPlane, normal: S.normalTo };
const PAIRS = ["u, v", "u, w", "v, w"];

function useSolid(active: boolean) {
  const [task, setTask] = useKept<SolidTask>("vec.solid.task", EXAMPLES[0].task);
  const [t, setT] = useKept<Typed>("vec.solid", EXAMPLES[0].typed);
  const { value, error } = useMemo(() => (active ? attempt(() => {
    const setup: S.Setup = {
      kind: t.kind,
      letters: t.letters,
      lengths: t.lengths.map((x, i) => need(x, `|${"uvw"[i]}|`)) as unknown as V3,
      angles: t.angles.map((x, i) => S.FIXED[t.kind][i] ?? need(x, `הזווית בין ${PAIRS[i]}`)) as unknown as V3,
      points: t.points.filter(([name, on]) => name.trim() || on.trim()).map(([name, on, k, l]) => ({ name: name.trim(), on: on.replace(/\s/g, ""), k: need(k, "היחס"), l: need(l, "היחס") })),
    };
    return SOLVE[task](setup, t.one, t.two);
  }) : { value: null, error: null }), [active, task, t]);
  const names = S.namesOf(t.kind, t.letters);
  const change = (key: "lengths" | "angles", i: number, v: string) => setT({ ...t, [key]: t[key].map((x, j) => (j === i ? v : x)) });
  const second = SOLID_TASKS.find(([id]) => id === task)![2];
  const fields = (
    <>
      <div className="tool-row">
        <span className="muted small">דוגמאות:</span>
        {EXAMPLES.map((e) => <button key={e.label} type="button" className="chip-btn" onClick={() => { setTask(e.task); setT(e.typed); }}>{e.label}</button>)}
      </div>
      <Choice label="השאלה" value={task} onChange={setTask} options={SOLID_TASKS.map(([id, label]) => [id, label] as const)} />
      <div className="tool-row">
        <Field label={second ? (task === "angle" ? "הווקטור הראשון" : "הישר") : "הווקטור"} value={t.one} onChange={(one) => setT({ ...t, one })} hint="AM" width={110} />
        {second && <Field label={second} value={t.two} onChange={(two) => setT({ ...t, two })} hint={second === "המישור" ? "SBD" : "BD"} width={110} />}
      </div>
      <section className="tool-section">
        <h3>הגוף</h3>
        <Pick label="סוג" value={t.kind} onChange={(kind) => setT({ ...t, kind, letters: "", angles: S.FIXED[kind].map((a, i) => (a === null ? (kind === "pyramid" && i === 0 ? "90" : "60") : String(a))) })} options={SOLIDS.filter((s) => s.kind in S.BASE).map((s) => [s.kind as S.Kind, s.title] as const)} />
        <Field label="אותיות הקדקודים, לפי הסדר" value={t.letters} onChange={(letters) => setT({ ...t, letters })} hint={SOLIDS.find((s) => s.kind === t.kind)!.letters} />
        <p className="tool-hint"><bdi dir="ltr">{S.BASE[t.kind].map((i, k) => `${"uvw"[k]} = ${names[0]}${names[i]}`).join(",  ")}</bdi></p>
        <div className="tool-row">{t.lengths.map((x, i) => <Field key={i} label={`|${"uvw"[i]}|`} value={x} onChange={(v) => change("lengths", i, v)} width={70} />)}</div>
        {S.FIXED[t.kind].some((x) => x === null) && <div className="tool-row">{t.angles.map((x, i) => S.FIXED[t.kind][i] === null && <Field key={i} label={`זווית ${PAIRS[i]}`} value={x} onChange={(v) => change("angles", i, v)} width={90} />)}</div>}
      </section>
      <section className="tool-section">
        <h3>נקודות נוספות</h3>
        {t.points.map((row, i) => {
          const put = (j: number, v: string) => setT({ ...t, points: t.points.map((p, k) => (k === i ? p.map((x, m) => (m === j ? v : x)) : p)) });
          return (
            <div className="tool-row" key={i}>
              <Field label="נקודה" value={row[0]} onChange={(v) => put(0, v)} hint="M" width={60} />
              <Field label="על הקטע" value={row[1]} onChange={(v) => put(1, v)} hint="SB" width={90} />
              <Field label="ביחס" value={row[2]} onChange={(v) => put(2, v)} width={52} />
              <Field label=":" value={row[3]} onChange={(v) => put(3, v)} width={52} />
            </div>
          );
        })}
        <p className="tool-hint">היחס מתחיל מהאות הראשונה של הקטע. 1:1 הוא האמצע. שלוש אותיות, כמו ABC, נותנות את מפגש התיכונים במשולש.</p>
      </section>
    </>
  );
  return { answer: value, error, fields };
}

export function VectorsPanel({ board, onClose }: ToolProps) {
  const [id, setId] = useKept("vec.task", "two");
  const solid = id === "solid";
  const task = TASKS.find((t) => t.id === id) ?? TASKS[0];
  const group = GROUPS.find((g) => g.tasks.includes(task))!;
  // each question remembers its own numbers
  const [typed, setTyped] = useKept<Record<string, string>>("vec.typed", {});
  const values = JSON.stringify(task.fields.map(({ key, start }) => typed[`${task.id}.${key}`] ?? start));
  const coords = useMemo(() => (solid ? { value: null, error: null } : attempt(() => {
    const raw = JSON.parse(values) as string[];
    const at = (key: string) => { const i = task.fields.findIndex((x) => x.key === key); return [raw[i], task.fields[i].label] as const; };
    return task.solve({ v: (k) => readVector(...at(k)), e: (k) => readPlane(...at(k)), n: (k) => need(...at(k)) });
  })), [solid, task, values]);
  const body = useSolid(solid);
  const answer: Answer | null = solid ? body.answer : coords.value;
  const error = solid ? body.error : coords.error;
  return (
    <ToolPanel title="וקטורים בצעדים" onClose={onClose} footer={answer?.drawing && <button className="btn primary" onClick={() => board.diagram(answer.drawing!)}>הוסף את הציור</button>}>
      <Pick label="הנושא" value={solid ? "solid" : group.id} onChange={(g) => setId(g === "solid" ? g : GROUPS.find((x) => x.id === g)!.tasks[0].id)} options={[...GROUPS.map((g) => [g.id, g.label] as const), ["solid", "בגוף, לפי u, v, w"] as const]} />
      {solid ? body.fields : (
        <>
          <Choice label="השאלה" value={task.id} onChange={setId} options={group.tasks.map((t) => [t.id, t.label] as const)} />
          <div className="tool-row">
            {task.fields.map(({ key, label, start, kind }) => <Field key={`${task.id}.${key}`} label={label} value={typed[`${task.id}.${key}`] ?? start} onChange={(v) => setTyped({ ...typed, [`${task.id}.${key}`]: v })} hint={kind === "e" ? PLANE : kind === "n" ? "" : "1, 2, -3"} width={kind === "n" ? 70 : 170} />)}
          </div>
        </>
      )}
      {error && <Problem text={error} />}
      {answer && (
        <>
          <section className="tool-section" aria-label="השאלה">
            <ParaView source={answer.question} fontSize={14} />
            <div className="tool-row"><button className="btn small" onClick={() => board.paragraph(answer.question)}>הוסף את השאלה</button></div>
          </section>
          {answer.drawing && <Preview skeletons={answer.drawing} />}
          {!answer.verified && <Problem text="הבדיקה המספרית לא אישרה את התוצאה. לא אומת, בדוק ידנית." />}
          <StepList title="הפתרון" steps={answer.steps} board={board} explained />
        </>
      )}
    </ToolPanel>
  );
}

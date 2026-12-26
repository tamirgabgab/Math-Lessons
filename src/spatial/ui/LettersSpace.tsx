import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { Examples, Solution } from "../../steps/ui/Solution";
import { Covered } from "../../study/ui/Covered";
import { findInSpace, SPACE_FACTS, SPACE_TASKS, spaceInLetters, type Given, type SpaceFact, type SpaceTask } from "../letters";
import { drawScene } from "../scene";

const fact = (kind: SpaceFact, who: string, value = ""): Given => ({ kind, who, value });
type Find = readonly [defs: string, facts: readonly Given[], known: string];
const FIND: readonly (readonly [string, ...Find])[] = [
  ["וקטורים מאונכים", "u=(k,2,1); v=(3,k,-10)", [fact("perp", "u, v")], ""],
  ["וקטורים מקבילים", "u=(2,a,4); v=(b,3,6)", [fact("parallel", "u, v")], ""],
  ["זווית", "A=(0,0,0); B=(1,0,1); C=(k,1,0)", [fact("angle", "AB, AC", "120")], ""],
  ["ישרים נחתכים", "l=(1,0,2)+t(2,1,-1); m=(3,1,k)+s(1,-1,2)", [fact("meet", "l, m")], ""],
  ["ישר במישור", "l=(1,2,a)+t(b,1,1); p: 2x-y+z=6", [fact("on", "l, p")], ""],
  ["מרחק ממישור", "A=(1,k,3); p: 2x-y+2z=5", [fact("distance", "A, p", "3")], "k>0"],
  ["נקודה לא ידועה", "A=(1,2,3); B=(3,0,5); M=(x,y,z); l: AB; p: x+y+z=9", [fact("on", "M, l"), fact("on", "M, p")], ""],
  ["נפח", "A=(0,0,0); B=(3,0,0); C=(0,2,0); S=(1,1,h)", [fact("volume", "ABCS", "4")], "h>0"],
];
type All = readonly [defs: string, who: string, known: string, by: string];
const ALL: Record<SpaceTask, All> = {
  vectors: ["A=(0,0,0); B=(k,1,2); C=(1,k,1)", "AB, AC", "", ""],
  plane: ["A=(a,0,0); B=(0,2a,0); C=(0,0,3a)", "ABC", "a>0", ""],
  distance: ["A=(k,1,2); p: x+2y-2z=4", "A, p", "", ""],
  linePlane: ["l=(1,0,2)+t(1,k,-1); p: x+y+2z=9", "l, p", "", ""],
  lines: ["l=(1,0,2)+t(2,1,-1); m=(3,1,k)+s(1,-1,2)", "l, m", "", ""],
  planes: ["p: x+ky+z=1; q: kx+y+z=k", "p, q", "", ""],
  area: ["A=(a,0,0); B=(0,a,0); C=(0,0,a)", "ABC", "a>0", ""],
  volume: ["A=(0,0,0); B=(a,0,0); C=(0,b,0); S=(1,1,h)", "ABCS", "a>0, b>0, h>0", ""],
};

/** Points, lines and planes with up to four letters. */
export function LettersSpace({ board }: { board: ToolProps["board"] }) {
  const [mode, setMode] = useKept<"find" | "all">("sp.letters.mode", "find");
  const [find, setFind] = useKept<Find>("sp.letters.find", [FIND[0][1], FIND[0][2], FIND[0][3]]);
  const [wanted, setWanted] = useKept("sp.letters.wanted", "");
  const [task, setTask] = useKept<SpaceTask>("sp.letters.task", "vectors");
  const [typed, setTyped] = useKept<Partial<Record<SpaceTask, All>>>("sp.letters.all", {});
  const all = typed[task] ?? ALL[task];
  const { value, error } = useMemo(() => attempt(() => {
    const a = mode === "find" ? findInSpace(find[0], find[1], find[2], wanted) : spaceInLetters(task, ...all);
    return { ...a, drawing: drawScene(a.scene) };
  }), [mode, find, wanted, task, all]);
  const [defs, facts, known] = find;
  const change = (i: number, part: Partial<Given>) => setFind([defs, facts.map((f, k) => (k === i ? { ...f, ...part } : f)), known]);
  const set = (i: number, v: string) => setTyped({ ...typed, [task]: all.map((x, k) => (k === i ? v : x)) as unknown as All });
  const byCases = task === "linePlane" || task === "lines" || task === "planes";
  return (
    <>
      <Choice label="מה מחפשים" value={mode} onChange={setMode} options={[["find", "האותיות לפי נתונים"], ["all", "הכול באותיות"]]} />
      {mode === "find" ? (
        <>
          <Examples<Find> list={FIND} use={(...next) => { setFind(next); setWanted(""); }} />
          <Field label="הנקודות, הווקטורים, הישרים והמישורים" value={defs} onChange={(v) => setFind([v, facts, known])} width="100%" />
          <section className="tool-section" aria-label="הנתונים">
            <h3>הנתונים</h3>
            {facts.map((f, i) => {
              const info = SPACE_FACTS.find(([k]) => k === f.kind)!;
              return (
                <div key={i} className="tool-row datum">
                  <Pick label={`נתון ${i + 1}`} value={f.kind} onChange={(kind) => change(i, { kind, who: SPACE_FACTS.find(([k]) => k === kind)![2] })} options={SPACE_FACTS.map(([k, title]) => [k, title] as const)} />
                  <Field label="של מי" value={f.who} onChange={(who) => change(i, { who })} width={80} />
                  {info[3] && <Field label={info[3]} value={f.value} onChange={(v) => change(i, { value: v })} width={70} />}
                  {facts.length > 1 && <button className="btn small" aria-label={`הסר את נתון ${i + 1}`} onClick={() => setFind([defs, facts.filter((_, k) => k !== i), known])}>✕</button>}
                </div>
              );
            })}
            {facts.length < 6 && <button className="btn small" onClick={() => setFind([defs, [...facts, fact("perp", "u, v")], known])}>הוסף נתון</button>}
          </section>
          <div className="tool-row">
            <Field label="תנאים על האותיות" value={known} onChange={(v) => setFind([defs, facts, v])} width={150} hint="למשל k>0" />
            <Field label="האותיות שמחפשים" value={wanted} onChange={setWanted} width={120} />
          </div>
        </>
      ) : (
        <>
          <Pick label="השאלה" value={task} onChange={setTask} options={SPACE_TASKS.map(([k, title]) => [k, title] as const)} />
          <Field label="הנקודות, הווקטורים, הישרים והמישורים" value={all[0]} onChange={(v) => set(0, v)} width="100%" />
          <div className="tool-row">
            <Field label="של מי" value={all[1]} onChange={(v) => set(1, v)} width={90} />
            <Field label="תנאים על האותיות" value={all[2]} onChange={(v) => set(2, v)} width={140} />
            {byCases && <Field label="המקרים לפי האות" value={all[3]} onChange={(v) => set(3, v)} width={110} />}
          </div>
        </>
      )}
      <p className="tool-hint">נקודה: <bdi dir="ltr">A=(1,k,2)</bdi>, וקטור: <bdi dir="ltr">u=(k,2,1)</bdi>, ישר: <bdi dir="ltr">l=(1,0,2)+t(2,k,-1)</bdi> או <bdi dir="ltr">l: AB</bdi>, מישור: <bdi dir="ltr">p: 2x-y+kz=6</bdi> או <bdi dir="ltr">p: ABC</bdi>. מפרידים ב-; ואפשר עד ארבע אותיות.</p>
      {error && <Problem text={error} />}
      {value && <Solution answer={value} board={board} />}
      {value && (
        <>
          <Covered title="הציור" skeletons={value.drawing} />
          <div className="tool-row"><button className="btn small" onClick={() => board.diagram(value.drawing)}>הוסף את הציור</button></div>
        </>
      )}
    </>
  );
}

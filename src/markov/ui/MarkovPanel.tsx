import { useMemo, useState } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { Q } from "../../linalg/field";
import type { GridValue } from "../../linalg/input";
import { gridsIn } from "../../linalg/read";
import { filled, MatrixGrid, useGrid } from "../../linalg/ui/parts";
import { NoWay } from "../../steps/common";
import { Examples, Solution, type Shown } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { afterSteps, classify, pathChance, stationary, transition, WAYS, type Way } from "../answers";
import { distribution, looksLikeChain, readChain, splitNames, stateOf, type Chain } from "../chain";
import { chainPicture } from "../picture";
import { freeWalk, graphWalk, segmentWalk, WALLS, type Wall } from "../walk";

const TASKS = {
  stationary: "התפלגות סטציונרית",
  classes: "מיון המצבים ומחזור",
  after: "ההתפלגות אחרי n צעדים",
  power: "מעבר ממצב למצב ב-n צעדים",
  path: "הסתברות של מסלול",
  walk: "הילוך מקרי",
};
type Task = keyof typeof TASKS;
const WALKS = { free: "על כל השלמים", segment: "על קטע עם קצוות", graph: "על גרף" };
type Walk = keyof typeof WALKS;

const m = (s: string): GridValue => ({ cells: s.split(";").map((r) => r.trim().split(/\s+/)), bar: false });
const EXAMPLES: [string, GridValue, string][] = [
  ["מזג אוויר", m("0.8 0.2; 0.4 0.6"), "שמש, גשם"],
  ["שלושה מצבים", m("1/2 1/2 0; 1/4 1/2 1/4; 0 1/2 1/2"), ""],
  ["נתחי שוק", m("0.7 0.2 0.1; 0.2 0.6 0.2; 0.1 0.4 0.5"), "A, B, C"],
  ["מחזורית", m("0 1/2 0 1/2; 1/2 0 1/2 0; 0 1/2 0 1/2; 1/2 0 1/2 0"), ""],
  ["עם מצבים חולפים", m("1/2 1/2 0 0; 1/4 1/4 1/2 0; 0 0 1/2 1/2; 0 0 1/4 3/4"), ""],
  ["שתי מחלקות סגורות", m("1 0 0 0; 1/2 0 1/2 0; 0 1/2 0 1/2; 0 0 0 1"), ""],
];
const whole = (text: string) => {
  const n = Number(text.trim());
  if (!text.trim() || !Number.isInteger(n)) throw new NoWay("מספר הצעדים הוא מספר שלם, למשל 3");
  return n;
};
/** A state, or a distribution such as 1/2, 1/2, 0. */
const startFrom = (c: Chain, text: string) => (c.names.includes(text.trim()) ? c.P.map((_, i) => (i === c.names.indexOf(text.trim()) ? Q.one : Q.zero)) : splitNames(text).length > 1 ? distribution(splitNames(text), "ההתפלגות ההתחלתית") : c.P.map((_, i) => (i === stateOf(c, text) ? Q.one : Q.zero)));

export function MarkovPanel({ board, onClose, selected }: ToolProps) {
  const [found] = useState(() => (selected ? gridsIn(selected).find((g) => looksLikeChain(g.cells)) : undefined));
  const [grid, setGrid] = useGrid("markov.P", EXAMPLES[1][1], found && { cells: found.cells, bar: false });
  const [keptNames, setKeptNames] = useKept("markov.names", "");
  const [own, setOwn] = useState<string | null>(found ? "" : null);
  const names = own ?? keptNames;
  const setNames = (v: string) => { setOwn(v); setKeptNames(v); };
  const [task, setTask] = useKept<Task>("markov.task", "stationary");
  const [way, setWay] = useKept<Way>("markov.way", "system");
  const [n, setN] = useKept("markov.n", "3");
  // what depends on the names of the states: empty means the ready value for this chain
  const [start, setStart] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [path, setPath] = useState("");
  const [walk, setWalk] = useKept<Walk>("markov.walk", "segment");
  const [p, setP] = useKept("markov.p", "1/3");
  const [size, setSize] = useKept("markov.size", "3");
  const [wall, setWall] = useKept<Wall>("markov.wall", "back");
  const [steps, setSteps] = useKept("markov.steps", "6");
  const [at, setAt] = useKept("markov.at", "2");
  const [edges, setEdges] = useKept("markov.edges", "1-2, 2-3, 3-1, 3-4");
  const clear = () => [setStart, setFrom, setTo, setPath].forEach((set) => set(""));
  const use = (P: GridValue, list: string) => { setGrid(P); setNames(list); clear(); };

  const chain = useMemo(() => attempt(() => readChain(filled(grid), names)), [grid.cells, names]);
  const labels = chain.value?.names ?? grid.cells.map((_, i) => String(i + 1));
  const last = labels[labels.length - 1];
  const [start1, from1, to1, path1] = [start || labels[0], from || labels[0], to || last, path || [labels[0], labels[0], labels[1] ?? labels[0]].join(", ")];
  const { value, error } = useMemo(() => attempt((): { answer: Shown; chain: Chain | null } | null => {
    if (task === "walk") {
      if (walk === "free") return { answer: freeWalk(p, steps, at), chain: null };
      const a = walk === "segment" ? segmentWalk(p, size, wall) : graphWalk(edges);
      return { answer: a, chain: a.chain };
    }
    const c = chain.value;
    if (!c) return null;
    const answer = task === "stationary" ? stationary(c, way)
      : task === "classes" ? classify(c)
      : task === "after" ? afterSteps(c, startFrom(c, start1), whole(n))
      : task === "power" ? transition(c, stateOf(c, from1), stateOf(c, to1), whole(n))
      : pathChance(c, null, splitNames(path1).map((x) => stateOf(c, x)));
    return { answer, chain: c };
  }), [task, walk, p, steps, at, size, wall, edges, chain, way, start1, n, from1, to1, path1]);
  // the picture is there also when the question can't be answered
  const drawn = task === "walk" ? (value?.chain ?? null) : chain.value;
  const problem = task === "walk" ? error : (chain.error ?? error);
  const simulate = () => {
    if (task === "walk" && walk === "free") return board.simulation("walk", { p: Math.min(0.95, Math.max(0.05, value ? numberOf(p) : 0.5)) });
    if (drawn) board.simulation("markov", { P: drawn.P.map((r) => r.map((x) => (x.d === 1n ? String(x.n) : `${x.n}/${x.d}`)).join(" ")).join("; "), names: drawn.names.every((x, i) => x === String(i + 1)) ? "" : drawn.names.join(","), count: 0, start: 1 });
  };
  const free = task === "walk" && walk === "free";

  return (
    <ToolPanel title="שרשראות מרקוב" onClose={onClose}>
      <Pick<Task> label="מה מחשבים" value={task} onChange={setTask} options={Object.entries(TASKS) as [Task, string][]} />
      {task === "walk" ? (
        <>
          <Choice<Walk> label="ההילוך" value={walk} onChange={setWalk} options={Object.entries(WALKS) as [Walk, string][]} />
          {walk === "graph" ? (
            <>
              <Field label="הצלעות של הגרף" value={edges} onChange={setEdges} hint="למשל 1-2, 2-3. שם של קודקוד הוא מספר או אות" />
              <Examples<[string]> list={[["משולש עם זנב", "1-2, 2-3, 3-1, 3-4"], ["ריבוע", "A-B, B-C, C-D, D-A"], ["כוכב", "0-1, 0-2, 0-3, 0-4"]]} use={setEdges} />
            </>
          ) : (
            <>
              <div className="tool-row">
                <Field label="p, ההסתברות לעלות" value={p} onChange={setP} width={90} />
                {walk === "segment" ? <Field label="הקצה N" value={size} onChange={setSize} width={70} /> : (
                  <>
                    <Field label="מספר הצעדים n" value={steps} onChange={setSteps} width={70} />
                    <Field label="המקום k" value={at} onChange={setAt} width={70} />
                  </>
                )}
              </div>
              {walk === "segment"
                ? <Choice<Wall> label="בקצוות" value={wall} onChange={setWall} options={Object.entries(WALLS) as [Wall, string][]} />
                : <Examples<[string, string, string]> list={[["סימטרי", "1/2", "6", "2"], ["נוטה למעלה", "0.6", "10", "4"], ["זוגיות", "2/3", "5", "2"]]} use={(a, b, c) => { setP(a); setSteps(b); setAt(c); }} />}
            </>
          )}
        </>
      ) : (
        <>
          <MatrixGrid label="מטריצת המעברים P: כל שורה היא המעברים ממצב אחד, וסכומה 1" value={grid} onChange={(v) => { setGrid(v); if (v.cells.length !== grid.cells.length) { setNames(""); clear(); } }} numbers="R" square />
          <Examples<[GridValue, string]> list={EXAMPLES} use={use} />
          <Field label="שמות המצבים, אם רוצים" value={names} onChange={(v) => { setNames(v); clear(); }} dir="auto" hint="עם פסיקים, למשל שמש, גשם" />
          {task === "stationary" && <Choice<Way> label="הדרך" value={way} onChange={setWay} options={Object.entries(WAYS) as [Way, string][]} />}
          {task === "after" && (
            <div className="tool-row">
              <Field label="מתחילים במצב, או בהתפלגות" value={start1} onChange={setStart} dir="auto" width={150} hint="למשל 1/2, 1/2, 0" />
              <Field label="מספר הצעדים n" value={n} onChange={setN} width={70} />
            </div>
          )}
          {task === "power" && (
            <div className="tool-row">
              <Field label="ממצב" value={from1} onChange={setFrom} dir="auto" width={80} />
              <Field label="למצב" value={to1} onChange={setTo} dir="auto" width={80} />
              <Field label="מספר הצעדים n" value={n} onChange={setN} width={70} />
            </div>
          )}
          {task === "path" && <Field label="המסלול" value={path1} onChange={setPath} dir="auto" hint="המצבים לפי הסדר, עם פסיקים" />}
        </>
      )}
      {problem && <Problem text={problem} />}
      {!problem && value && <Solution answer={value.answer} board={board} />}
      <div className="tool-row">
        {drawn && <button className="btn small" onClick={() => void board.diagram(chainPicture(drawn))}>הוסף את דיאגרמת המעברים</button>}
        {(free || (drawn && drawn.P.length <= 6)) && !(free && problem) && <button className="btn small" onClick={simulate}>{free ? "הדמיה: הילוך מקרי" : "הדמיה: השרשרת"}</button>}
      </div>
    </ToolPanel>
  );
}
const numberOf = (text: string) => { const [a, b = "1"] = text.split("/"); return Number(a) / Number(b) || 0.5; };

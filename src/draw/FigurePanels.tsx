import { useMemo } from "react";
import type { ToolProps } from "../board/boardActions";
import { AnswerList } from "../ui/AnswerList";
import { BEYOND_FOUR } from "../geo/DynamicPanel";
import { buildDynamic } from "../geo/templates";
import { useFourUnits } from "../profiles/scope";
import { ToolPanel } from "../ui/ToolPanel";
import type { Answer } from "./answers";
import { abs, algebraic, buildGauss, parseComplex, polarForm, roots, type Complex, type GaussConfig } from "./complex";
import { buildGeometry, GEOMETRY } from "./geometry";
import { equals, nice, readNumber } from "./nice";
import { NOTHING, type Inside } from "./inside";
import { buildSolid, SOLIDS, type SolidKind } from "./solids";
import { buildUnitCircle, generalSolution, partner, trigValues, type SameValue } from "./unitCircle";
import { attempt, Check, Choice, Field, Pick, Preview, Problem, useKept } from "./ui";

export function GeometryPanel({ board, onClose, editing }: ToolProps) {
  const [id, setId] = useKept("geometry.id", "triangle");
  const [names, setNames] = useKept("geometry.letters", "");
  const [marks, setMarks] = useKept("geometry.marks", true);
  const four = useFourUnits();
  const template = GEOMETRY.find((g) => g.id === id)!;
  const figure = useMemo(() => buildGeometry(id, names, marks), [id, names, marks]);
  return (
    <ToolPanel title="סרטוטי גאומטריה" onClose={onClose} footer={<><button className="btn primary" onClick={() => board.diagram(figure)}>{editing ? "עדכן את הסרטוט" : "הוסף את הסרטוט"}</button><button className="btn" onClick={() => board.simulation("geo", { doc: JSON.stringify(buildDynamic(id, names, template.letters)) })} title="אותו סרטוט, עם נקודות שאפשר לגרור">הוסף סרטוט דינמי</button></>}>
      <Preview skeletons={figure} />
      <Choice label="הצורה" value={id} onChange={(v) => { setId(v); setNames(""); }} options={GEOMETRY.filter((g) => !(four && BEYOND_FOUR.includes(g.id))).map((g) => [g.id, g.title] as const)} />
      <Field label={`אותיות, לפי הסדר (${template.letters.split(" ").length})`} value={names} onChange={setNames} hint={template.letters} />
      <Check label="סמן זוויות ישרות, צלעות שוות וזוויות" value={marks} onChange={setMarks} />
    </ToolPanel>
  );
}

const SIZES = [["70", "קטן"], ["100", "בינוני"], ["140", "גדול"]] as const;

export function SolidsPanel({ board, onClose, editing }: ToolProps) {
  const [kind, setKind] = useKept<SolidKind>("solids.kind", "box");
  const [names, setNames] = useKept("solids.letters", "");
  const [vectors, setVectors] = useKept("solids.vectors", false);
  const [height, setHeight] = useKept("solids.height", true);
  const [w, setW] = useKept<string>("solids.w", "100");
  const [d, setD] = useKept<string>("solids.d", "100");
  const [h, setH] = useKept<string>("solids.h", "100");
  // the lines and the angles belong to the figure that is changed, and a new one starts without them
  const [inside, setInside] = useKept<Inside>("solids.inside", NOTHING, editing ? null : NOTHING);
  const four = useFourUnits();
  const solid = SOLIDS.find((s) => s.kind === kind)!;
  const round = solid.tag !== undefined;
  const figure = useMemo(() => buildSolid({ kind, letters: names, vectors, height, size: { w: +w, d: +d, h: +h }, inside }), [kind, names, vectors, height, w, d, h, inside]);
  return (
    <ToolPanel title="גופים במרחב" onClose={onClose} footer={<button className="btn primary" onClick={() => board.diagram(figure)}>{editing ? "עדכן את הסרטוט" : "הוסף את הסרטוט"}</button>}>
      <Preview skeletons={figure} />
      <Choice label="הגוף" value={kind} onChange={(v) => { setKind(v); setNames(""); setInside(NOTHING); }} options={SOLIDS.filter((s) => !four || s.tag === undefined).map((s) => [s.kind, s.tag ? `${s.title} (${s.tag})` : s.title] as const)} />
      <Field label={`אותיות, לפי הסדר (${solid.letters.split(" ").length})`} value={names} onChange={setNames} hint={solid.letters} />
      <div className="tool-row">
        <Pick label={round ? "רדיוס" : "רוחב"} value={w} onChange={setW} options={SIZES} />
        {!round && <Pick label="עומק" value={d} onChange={setD} options={SIZES} />}
        {kind !== "sphere" && <Pick label="גובה" value={h} onChange={setH} options={SIZES} />}
      </div>
      {!round && <Check label="שלושה וקטורים מקדקוד אחד: u, v, w" value={vectors} onChange={setVectors} />}
      {kind !== "box" && kind !== "prism" && <Check label={round ? "סמן רדיוס וגובה" : "סמן את גובה הפירמידה"} value={height} onChange={setHeight} />}
    </ToolPanel>
  );
}

type GaussMode = "points" | "roots" | "locus";

export function GaussPanel({ board, onClose, editing }: ToolProps) {
  const [mode, setMode] = useKept<GaussMode>("gauss.mode", "points");
  const [numbers, setNumbers] = useKept("gauss.numbers", "3+2i, -2+i");
  const [vectors, setVectors] = useKept("gauss.vectors", true);
  const [conjugates, setConjugates] = useKept("gauss.conjugates", false);
  const [w, setW] = useKept("gauss.w", "16");
  const [n, setN] = useKept("gauss.n", "4");
  const [join, setJoin] = useKept("gauss.join", true);
  const [centre, setCentre] = useKept("gauss.centre", "2+i");
  const [radius, setRadius] = useKept("gauss.radius", "2");

  const { value, error } = useMemo(() => attempt((): { config: GaussConfig; question?: string; answers: Answer[] } => {
    const describe = (name: string, z: Complex): Answer => ({
      id: name,
      title: `המספר ${name}`,
      question: `נתון $${name} = ${algebraic(z)}$. מצא את הערך המוחלט, את ההצגה הקוטבית ואת הצמוד.`,
      answer: `$${name} = ${algebraic(z)}$\n$${equals(`|${name}|`, abs(z))}$\n${abs(z) > 1e-9 ? `$${name} = ${polarForm(z)}$\n` : ""}$\\bar{${name}} = ${algebraic({ re: z.re, im: -z.im })}$`,
    });
    if (mode === "points") {
      const list = numbers.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean).map(parseComplex);
      if (list.length === 0) throw new Error("צריך לכתוב לפחות מספר אחד, למשל 3+2i");
      return {
        config: { points: list.map((z, i) => ({ label: list.length === 1 ? "z" : `z${"₁₂₃₄₅₆₇₈₉"[i] ?? i + 1}`, z })), vectors, conjugates, polygon: false, circles: [] },
        answers: list.map((z, i) => describe(list.length === 1 ? "z" : `z_{${i + 1}}`, z)).map((a, i) => ({ ...a, id: String(i), title: list.length === 1 ? "המספר" : `המספר ה-${i + 1}` })),
      };
    }
    if (mode === "roots") {
      const target = parseComplex(w);
      const count = Number(n);
      if (!Number.isInteger(count) || count < 2 || count > 12) throw new Error("החזקה צריכה להיות מספר שלם בין 2 ל-12");
      if (abs(target) < 1e-12) throw new Error("למשוואה הזאת יש רק פתרון אחד, 0");
      const list = roots(target, count);
      const equation = `z^{${count}} = ${algebraic(target)}`;
      return {
        config: { points: list.map((z, i) => ({ label: `z${"₀₁₂₃₄₅₆₇₈₉"[i] ?? i}`, z })), vectors, conjugates: false, polygon: join, circles: [] },
        question: `פתור את המשוואה $${equation}$.`,
        answers: [
          { id: "polar", title: "הצגה קוטבית של המספר", answer: `$${algebraic(target)} = ${polarForm(target)}$` },
          { id: "roots", title: "הפתרונות", question: `פתור את המשוואה $${equation}$.`, answer: list.map((z, i) => `$z_{${i}} = ${polarForm(z)} = ${algebraic(z)}$`).join("\n") },
          { id: "shape", title: "הצורה במישור", question: "איזו צורה יוצרים הפתרונות במישור גאוס?", answer: count === 2 ? "שתי נקודות סימטריות ביחס לראשית" : `הפתרונות הם קדקודים של מצולע משוכלל עם ${count} צלעות, חסום במעגל שמרכזו בראשית ורדיוסו $${nice(abs(list[0])).latex}$` },
        ],
      };
    }
    const c = parseComplex(centre);
    const r = readNumber(radius);
    if (r === null || r <= 0) throw new Error("הרדיוס צריך להיות מספר חיובי");
    const shifted = (v: number, name: string) => (v === 0 ? `${name}^2` : `\\left(${name} ${v < 0 ? "+" : "-"} ${nice(Math.abs(v)).latex}\\right)^2`);
    const inside = algebraic(c);
    const condition = inside === "0" ? `|z| = ${nice(r).latex}` : `|z - ${c.re !== 0 && c.im !== 0 || inside.startsWith("-") ? `\\left(${inside}\\right)` : inside}| = ${nice(r).latex}`;
    const question = `מצא את המקום הגאומטרי של הנקודות שמקיימות $${condition}$.`;
    return {
      config: { points: [], vectors: false, conjugates: false, polygon: false, circles: [{ centre: c, r }] },
      question,
      answers: [{ id: "locus", title: "המקום הגאומטרי", question, answer: `מעגל שמרכזו $(${nice(c.re).latex}, ${nice(c.im).latex})$ ורדיוסו $${nice(r).latex}$:\n$${shifted(c.re, "x")} + ${shifted(c.im, "y")} = ${nice(r * r).latex}$` }],
    };
  }), [mode, numbers, vectors, conjugates, w, n, join, centre, radius]);
  const figure = useMemo(() => (value ? buildGauss(value.config) : []), [value]);

  return (
    <ToolPanel title="מישור גאוס" onClose={onClose} footer={<button className="btn primary" disabled={!value} onClick={() => board.diagram(figure)}>{editing ? "עדכן את הסרטוט" : "הוסף את הסרטוט"}</button>}>
      <Preview skeletons={figure} />
      <Choice label="מה לסרטט" value={mode} onChange={setMode} options={[["points", "מספרים"], ["roots", "פתרונות של \u2066zⁿ = w\u2069"], ["locus", "מעגל \u2066|z − z₀| = r\u2069"]]} />
      {mode === "points" && (
        <>
          <Field label="מספרים, מופרדים בפסיק" value={numbers} onChange={setNumbers} hint="3+2i, 2cis60" />
          <Check label="וקטורים מהראשית" value={vectors} onChange={setVectors} />
          <Check label="הוסף את הצמוד של כל מספר" value={conjugates} onChange={setConjugates} />
        </>
      )}
      {mode === "roots" && (
        <>
          <div className="tool-row">
            <Field label="החזקה n" value={n} onChange={setN} width={90} />
            <Field label="המספר w" value={w} onChange={setW} hint="16 או 8cis90" width={200} />
          </div>
          <Check label="חבר את הפתרונות למצולע" value={join} onChange={setJoin} />
          <Check label="וקטורים מהראשית" value={vectors} onChange={setVectors} />
        </>
      )}
      {mode === "locus" && (
        <div className="tool-row">
          <Field label="המרכז z₀" value={centre} onChange={setCentre} width={160} />
          <Field label="הרדיוס r" value={radius} onChange={setRadius} width={110} />
        </div>
      )}
      {error && <Problem text={error} />}
      {value && <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />}
    </ToolPanel>
  );
}

export function UnitCirclePanel({ board, onClose, editing }: ToolProps) {
  const [raw, setRaw] = useKept("unit.deg", "30");
  const [same, setSame] = useKept<SameValue | "none">("unit.same", "none");
  const [values, setValues] = useKept("unit.values", true);
  const typed = readNumber(raw);
  // "π/6" and "2π/3" are radians, plain numbers are degrees
  const deg = typed === null ? null : /π|pi/.test(raw) ? (typed * 180) / Math.PI : typed;
  const figure = useMemo(() => (deg === null ? [] : buildUnitCircle({ deg, same: same === "none" ? null : same, values })), [deg, same, values]);
  const answers = useMemo((): Answer[] => {
    if (deg === null) return [];
    const v = trigValues(deg);
    const d = `${Number(deg.toFixed(2))}^{\\circ}`;
    const list: Answer[] = [{
      id: "values", title: "ערכים", question: `חשב את $\\sin ${d}$, $\\cos ${d}$ ו-$\\tan ${d}$.`,
      answer: `$${equals(`\\sin ${d}`, v.sin)}$\n$${equals(`\\cos ${d}`, v.cos)}$\n${v.tan === null ? `$\\tan ${d}$ לא מוגדר` : `$${equals(`\\tan ${d}`, v.tan)}$`}`,
    }];
    if (same !== "none" && !(same === "tan" && v.tan === null)) {
      const value = same === "tan" ? v.tan! : v[same];
      const other = Number(partner(deg, same).toFixed(2));
      list.push({ id: "equation", title: "פתרון המשוואה", question: `פתור את המשוואה $\\${same} x = ${nice(value).latex}$.`, answer: `הזווית הנוספת בין $0^{\\circ}$ ל-$360^{\\circ}$: $${other}^{\\circ}$\n$${generalSolution(deg, same)}$` });
    }
    return list;
  }, [deg, same]);
  return (
    <ToolPanel title="מעגל היחידה" onClose={onClose} footer={<><button className="btn primary" disabled={deg === null} onClick={() => board.diagram(figure)}>{editing ? "עדכן את הסרטוט" : "הוסף את הסרטוט"}</button><button className="btn" disabled={deg === null} onClick={() => board.simulation("unit-wave", { deg: ((deg! % 360) + 360) % 360, fn: same === "cos" ? "cos" : "sin" })}>הוסף הדמיה</button></>}>
      <Preview skeletons={figure} />
      <Field label="הזווית, במעלות או ברדיאנים" value={raw} onChange={setRaw} hint="30 או π/6" width={200} />
      <div className="chips" role="group" aria-label="זוויות נפוצות">
        {["30", "45", "60", "90", "120", "150", "210", "300"].map((a) => <button key={a} className={`chip-btn ${raw === a ? "on" : ""}`} onClick={() => setRaw(a)}>{a}°</button>)}
      </div>
      <Pick label="סמן זווית נוספת" value={same} onChange={setSame} options={[["none", "בלי"], ["sin", "עם אותו סינוס"], ["cos", "עם אותו קוסינוס"], ["tan", "עם אותו טנגנס"]]} />
      <Check label="כתוב את ערכי הסינוס והקוסינוס" value={values} onChange={setValues} />
      {deg === null ? <Problem text="צריך לכתוב זווית, למשל 30 או π/6" /> : <AnswerList title="תשובות" answers={answers} board={board} resetKey={answers} />}
    </ToolPanel>
  );
}

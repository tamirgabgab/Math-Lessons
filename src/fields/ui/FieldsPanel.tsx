import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import { constant } from "../../analysis/poly";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { attempt, Check, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { call, variable } from "../../investigate/expr";
import { readSurface } from "../../multi/common";
import { fieldOf } from "../../sim/vectorField";
import { readSide, type Region } from "../../stats/region";
import { regionPicture } from "../../stats/joint";
import { readIn } from "../../stats/read";
import { Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { neat, parts, readField, readPath, tex, tuple, type Answer } from "../common";
import { curve, divRot, graphPath, green, greenArea, greenOpen, potential, scalarLine, segment, vectorLine, type Path } from "../line";
import { pathPicture } from "../picture";
import { flux, gauss, onRegion, readPlane, scalarSurface, stokes, type Base, type Body, type Lid, type Surface } from "../space";

const r = String.raw;
type Kind = "line" | "potential" | "green" | "surface" | "gauss" | "stokes" | "div";
type Shape = "param" | "segment" | "graph";
type Loop = "circle" | "region" | "open" | "area";
type Face = "graph" | "plane" | "sphere" | "half" | "cylinder";
type Solid = "ball" | "half" | "between" | "box" | "tetra";
/** Everything that is typed as plain text. */
const START = {
  from: "0", to: "2π", A: "0, 0", B: "1, 2", g: "x^2", x0: "0", x1: "1",
  R: "1", centre: "0, 0", a: "0", b: "1", low: "x^2", high: "x",
  z0: "0", z1: "3", plane: "x+y+z=1", sides: "1, 2, 3", bottom: "x^2+y^2", top: "4",
};
type Texts = typeof START;
interface Choices { kind: Kind; mode: "vector" | "scalar"; shape: Shape; ends: boolean; loop: Loop; turn: "1" | "-1"; face: Face; base: "disc" | "region"; solid: Solid; lid: Lid; rim: "disc" | "plane" }
const FIRST: Choices = { kind: "line", mode: "vector", shape: "graph", ends: true, loop: "circle", turn: "1", face: "graph", base: "disc", solid: "ball", lid: "none", rim: "disc" };
interface Example { name: string; F?: string; F2?: string; F3?: string; f?: string; path?: string; g?: string; set?: Partial<Choices>; text?: Partial<Texts> }

const VORTEX = r`\left(\frac{-y}{x^2+y^2},\frac{x}{x^2+y^2}\right)`;
const EXAMPLES: Record<Kind, Example[]> = {
  line: [
    { name: "לאורך פרבולה", F: "(xy,x^2)", set: { mode: "vector", shape: "graph" }, text: { g: "x^2", x0: "0", x1: "1" } },
    { name: "מעגל", F: r`-y\,dx+x\,dy`, path: r`(\cos t,\sin t)`, set: { mode: "vector", shape: "param" }, text: { from: "0", to: "2π" } },
    { name: "סליל במרחב", F: "(y,z,x)", path: r`(\cos t,\sin t,t)`, set: { mode: "vector", shape: "param" }, text: { from: "0", to: "2π" } },
    { name: "קטע במרחב", F: "(yz,xz,xy)", set: { mode: "vector", shape: "segment" }, text: { A: "0, 0, 0", B: "1, 2, 3" } },
    { name: "סוג ראשון", f: "xy", path: r`(2\cos t,2\sin t)`, set: { mode: "scalar", shape: "param" }, text: { from: "0", to: "π/2" } },
    { name: "אורך של סליל", f: "1", path: r`(\cos t,\sin t,t)`, set: { mode: "scalar", shape: "param" }, text: { from: "0", to: "2π" } },
    { name: "אורך של ציקלואידה", f: "1", path: r`(t-\sin t,1-\cos t)`, set: { mode: "scalar", shape: "param" }, text: { from: "0", to: "2π" } },
  ],
  potential: [
    { name: "במישור", F: "(2xy+3,x^2+2y)", set: { ends: true }, text: { A: "0, 0", B: "1, 2" } },
    { name: "במרחב", F: "(yz+2x,xz+z,xy+y)", set: { ends: true }, text: { A: "0, 0, 0", B: "1, 1, 2" } },
    { name: "לא משמר", F: "(y^2,x)", set: { ends: false } },
    { name: "מערבולת סביב חור", F: VORTEX, set: { ends: false } },
    { name: "עם e ו-cos", F: r`(e^x\cos y,-e^x\sin y)`, set: { ends: false } },
  ],
  green: [
    { name: "מעגל", F2: "(-y^3,x^3)", set: { loop: "circle", turn: "1" }, text: { R: "1", centre: "0, 0" } },
    { name: "מעגל שלא בראשית", F2: "(xy,x^2)", set: { loop: "circle", turn: "-1" }, text: { R: "1", centre: "1, 2" } },
    { name: "תחום בין עקומות", F2: "(xy,x^2)", set: { loop: "region", turn: "1" }, text: { a: "0", b: "1", low: "x^2", high: "x" } },
    { name: "לסגור מסלול פתוח", F2: r`(e^x-y,x+\cos y)`, set: { loop: "open" }, text: { g: "4-x^2", x0: "2", x1: "-2" } },
    { name: "חצי מעגל פתוח", F2: "(x-y^3,x^3)", set: { loop: "open" }, text: { g: "√(1-x^2)", x0: "1", x1: "-1" } },
    { name: "חור בתחום", F2: VORTEX, set: { loop: "circle", turn: "1" }, text: { R: "2", centre: "0, 0" } },
    { name: "שטח אליפסה", path: r`(3\cos t,2\sin t)`, set: { loop: "area" }, text: { from: "0", to: "2π" } },
    { name: "שטח אסטרואידה", path: r`(\cos^3 t,\sin^3 t)`, set: { loop: "area" }, text: { from: "0", to: "2π" } },
  ],
  surface: [
    { name: "שטף דרך פרבולואיד", F3: "(x,y,z)", g: "4-x^2-y^2", set: { mode: "vector", face: "graph", base: "disc", turn: "1" }, text: { R: "2" } },
    { name: "שטף דרך ספירה", F3: "(x^3,y^3,z^3)", set: { mode: "vector", face: "sphere", turn: "1" }, text: { R: "1" } },
    { name: "שטף דרך גליל", F3: "(x,y^2,z)", set: { mode: "vector", face: "cylinder", turn: "1" }, text: { R: "2", z0: "0", z1: "3" } },
    { name: "שטף דרך מישור", F3: "(x,y,z)", set: { mode: "vector", face: "plane", turn: "1" }, text: { plane: "2x+y+z=2" } },
    { name: "שטף דרך חרוט", F3: "(x,y,z^2)", g: r`\sqrt{x^2+y^2}`, set: { mode: "vector", face: "graph", base: "disc", turn: "-1" }, text: { R: "1" } },
    { name: "שטח פנים", f: "1", g: "x^2+y^2", set: { mode: "scalar", face: "graph", base: "disc" }, text: { R: "1" } },
    { name: "סוג ראשון על ספירה", f: "z^2", set: { mode: "scalar", face: "sphere" }, text: { R: "2" } },
  ],
  gauss: [
    { name: "כדור", F3: "(x^3,y^3,z^3)", set: { solid: "ball", lid: "none" }, text: { R: "1" } },
    { name: "גליל", F3: "(xy^2,x^2y,z)", set: { solid: "between", lid: "none" }, text: { R: "2", bottom: "0", top: "3" } },
    { name: "פרבולואיד עם מכסה", F3: "(x,y,z^2)", set: { solid: "between", lid: "none" }, text: { R: "2", bottom: "x^2+y^2", top: "4" } },
    { name: "פרבולואיד בלי מכסה", F3: "(x,y,z)", set: { solid: "between", lid: "top" }, text: { R: "2", bottom: "x^2+y^2", top: "4" } },
    { name: "חצי ספירה בלי בסיס", F3: "(x,y,z+1)", set: { solid: "half", lid: "bottom" }, text: { R: "1" } },
    { name: "חרוט", F3: "(xz,yz,1)", set: { solid: "between", lid: "none" }, text: { R: "1", bottom: "√(x^2+y^2)", top: "1" } },
    { name: "תיבה", F3: "(x^2,xy,yz)", set: { solid: "box", lid: "none" }, text: { sides: "1, 2, 3" } },
    { name: "פירמידה", F3: "(x^2,y,z)", set: { solid: "tetra", lid: "none" }, text: { plane: "x+y+z=1" } },
    { name: "שדה עם חור", F3: r`\left(\frac{x}{(x^2+y^2+z^2)^{3/2}},\frac{y}{(x^2+y^2+z^2)^{3/2}},\frac{z}{(x^2+y^2+z^2)^{3/2}}\right)`, set: { solid: "ball", lid: "none" }, text: { R: "2" } },
  ],
  stokes: [
    { name: "גליל ומישור", F3: "(-y^2,x,z^2)", g: "2-y", set: { rim: "disc", turn: "1" }, text: { R: "1" } },
    { name: "משולש במרחב", F3: "(z,x,y)", set: { rim: "plane", turn: "1" }, text: { plane: "x+y+z=1" } },
    { name: "מעגל בגובה קבוע", F3: "(-y,x,z)", g: "3", set: { rim: "disc", turn: "-1" }, text: { R: "2" } },
    { name: "שדה משמר", F3: "(yz,xz,xy)", g: "3", set: { rim: "disc", turn: "1" }, text: { R: "2" } },
  ],
  div: [
    { name: "במרחב", F: "(x^2y,yz,xz^2)" },
    { name: "סיבוב", F: "(-y,x)" },
    { name: "מקור", F: "(x,y,z)" },
    { name: "שדה משמר", F: "(yz,xz,xy)" },
  ],
};
const KINDS: [Kind, string][] = [["line", "אינטגרל קווי"], ["potential", "שדה משמר ופוטנציאל"], ["green", "משפט גרין"], ["surface", "אינטגרל משטחי ושטף"], ["gauss", "משפט גאוס"], ["stokes", "משפט סטוקס"], ["div", "דיברגנץ ורוטור"]];

function point(raw: string, name: string, size?: number): number[] {
  const list = tuple(raw) ?? parts(raw);
  if (size ? list.length !== size : list.length < 2 || list.length > 3) throw new Error(`${name}: כותבים ${size === 3 ? "שלושה" : size === 2 ? "שני" : "שניים או שלושה"} מספרים עם פסיק ביניהם`);
  return list.map((x) => need(x, name));
}
/** √(x²+y²) typed as plain text */
const plainSurface = (raw: string, name: string) => {
  if (!raw.trim()) throw new Error(`חסר ${name}`);
  return neat(readIn(raw.replace(/√\(([^()]*)\)/g, "\\sqrt{$1}").replace(/√(\w)/g, "\\sqrt{$1}").replace(/π/g, "\\pi "), ["x", "y"], "none").e);
};
const T = variable("t");

export function FieldsPanel({ board, onClose, selected }: ToolProps) {
  const [F, fieldF, setF] = useFormula("fields.F", "(xy,x^2)", selected, (l) => void readField(l));
  const [F2, fieldF2, setF2] = useFormula("fields.F2", "(-y^3,x^3)", selected, (l) => void readField(l, [2]));
  const [F3, fieldF3, setF3] = useFormula("fields.F3", "(x,y,z)", selected, (l) => void readField(l, [3]));
  const [f, fieldf, setf] = useFormula("fields.f", "xy", undefined, () => {});
  const [path, fieldPath, setPath] = useFormula("fields.path", r`(\cos t,\sin t)`, undefined, () => {});
  const [g, fieldg, setG] = useFormula("fields.g", "4-x^2-y^2", undefined, () => {});
  const [c, setC] = useKept<Choices>("fields.choices", FIRST);
  const [t, setT] = useKept<Texts>("fields.texts", START);
  const pick = (part: Partial<Choices>) => setC({ ...c, ...part });
  const text = (key: keyof Texts, label: string, width: number = 110) => <Field key={key} label={label} value={t[key]} onChange={(v) => setT({ ...t, [key]: v })} width={width} />;
  const use = (e: Example) => {
    for (const [value, set] of [[e.F, setF], [e.F2, setF2], [e.F3, setF3], [e.f, setf], [e.path, setPath], [e.g, setG]] as const) if (value !== undefined) set(value);
    pick(e.set ?? {});
    setT({ ...t, ...e.text });
  };

  const { value, error } = useMemo(() => attempt((): Answer & { flat?: { p: string; q: string } } => {
    const turn = c.turn === "1" ? 1 : -1;
    const range = (dim: 2 | 3 | null) => curve(readPath(path, dim), constant(need(t.from, "t מ-")), constant(need(t.to, "t עד")));
    const region = (): Region => ({ outer: "x", a: need(t.a, "x מ-"), b: need(t.b, "x עד"), low: readSide(t.low, "הגבול התחתון של y", "x"), high: readSide(t.high, "הגבול העליון של y", "x") });
    const flat = (list: ReturnType<typeof readField>) => (list.length === 2 ? { p: tex(list[0]), q: tex(list[1]) } : undefined);
    switch (c.kind) {
      case "line": {
        const list = c.mode === "vector" ? readField(F) : null;
        const dim = list ? (list.length as 2 | 3) : null;
        const p: Path = c.shape === "param" ? range(dim)
          : c.shape === "segment" ? segment(point(t.A, "הנקודה A", dim ?? undefined), point(t.B, "הנקודה B", dim ?? undefined))
            : graphPath(plainSurface(t.g, "הגרף"), need(t.x0, "x מ-"), need(t.x1, "x עד"));
        if (list && p.at.length !== list.length) throw new Error("השדה במרחב, ולכן גם העקומה צריכה להיות במרחב");
        return { ...(list ? vectorLine(list, p) : scalarLine(readSurface(f, p.at.length === 2 ? ["x", "y"] : ["x", "y", "z"]), p)), picture: pathPicture(p), flat: list ? flat(list) : undefined };
      }
      case "potential": {
        const list = readField(F);
        return { ...potential(list, c.ends ? [point(t.A, "הנקודה A", list.length), point(t.B, "הנקודה B", list.length)] : null), flat: flat(list) };
      }
      case "green": {
        if (c.loop === "area") {
          const p = range(2);
          return { ...greenArea(p), picture: pathPicture(p) };
        }
        const list = readField(F2, [2]);
        if (c.loop === "open") {
          const [y, a, b] = [plainSurface(t.g, "הגרף"), need(t.x0, "x מ-"), need(t.x1, "x עד")];
          return { ...greenOpen(list, y, a, b), picture: pathPicture(graphPath(y, a, b), true), flat: flat(list) };
        }
        if (c.loop === "region") {
          const R = region();
          return { ...green(list, { kind: "between", region: R }, turn), picture: regionPicture(R, null), flat: flat(list) };
        }
        const [R, [x, y]] = [need(t.R, "הרדיוס"), point(t.centre, "המרכז", 2)];
        const round = [["cos", x], ["sin", y]].map(([fn, by]) => neat({ t: "bin", op: "+", a: constant(by as number), b: { t: "bin", op: "*", a: constant(R), b: call(fn as string, T) } }));
        return { ...green(list, { kind: "circle", R, centre: [x, y] }, turn), picture: pathPicture(curve(round, constant(turn > 0 ? 0 : 2 * Math.PI), constant(turn > 0 ? 2 * Math.PI : 0))), flat: flat(list) };
      }
      case "surface": {
        const base = (): Base => (c.base === "disc" ? { kind: "disc", R: need(t.R, "הרדיוס") } : onRegion(region()));
        const S: Surface = c.face === "graph" ? { kind: "graph", g: readSurface(g), base: base() }
          : c.face === "plane" ? (({ g: z, region: D }) => ({ kind: "graph", g: z, base: onRegion(D) }) as Surface)(readPlane(t.plane))
            : c.face === "cylinder" ? { kind: "cylinder", R: need(t.R, "הרדיוס"), from: need(t.z0, "z מ-"), to: need(t.z1, "z עד") }
              : { kind: "sphere", R: need(t.R, "הרדיוס"), half: c.face === "half" };
        return c.mode === "vector" ? flux(readField(F3, [3]), S, turn) : scalarSurface(readSurface(f, ["x", "y", "z"]), S);
      }
      case "gauss": {
        const R = () => need(t.R, "הרדיוס");
        const B: Body = c.solid === "ball" || c.solid === "half" ? { kind: "ball", R: R(), half: c.solid === "half" }
          : c.solid === "box" ? { kind: "box", sides: point(t.sides, "אורכי התיבה", 3) as [number, number, number] }
            : c.solid === "tetra" ? { kind: "tetra", cuts: readPlane(t.plane).cuts }
              : { kind: "between", R: R(), low: plainSurface(t.bottom, "המשטח התחתון"), high: plainSurface(t.top, "המשטח העליון") };
        return gauss(readField(F3, [3]), B, c.solid === "between" ? c.lid : c.solid === "half" && c.lid !== "none" ? "bottom" : "none");
      }
      case "stokes": {
        const list = readField(F3, [3]);
        if (c.rim === "disc") return stokes(list, readSurface(g), { kind: "disc", R: need(t.R, "הרדיוס") }, turn);
        const P = readPlane(t.plane);
        return stokes(list, P.g, onRegion(P.region), turn, r`המשולש שבו המישור $${P.latex}$ חותך את התומן הראשון`);
      }
      default: {
        const list = readField(F);
        return { ...divRot(list), flat: flat(list) };
      }
    }
  }), [c, t, F, F2, F3, f, path, g]);

  const turnChoice = (label: string, plus: string, minus: string) => <Choice<"1" | "-1"> label={label} value={c.turn} onChange={(turn) => pick({ turn })} options={[["1", plus], ["-1", minus]]} />;
  const row = (...list: React.ReactNode[]) => <div className="tool-row">{list}</div>;
  const regionRows = <>{row(text("a", "x מ-", 90), text("b", "עד", 90))}{row(text("low", "y מ- (לפי x)", 150), text("high", "עד", 150))}</>;
  const pathRows = <>{fieldPath("העקומה r(t)")}{row(text("from", "t מ-", 90), text("to", "עד", 90))}</>;
  const graphRows = <>{row(text("g", "y =", 150), text("x0", "x מ-", 80), text("x1", "עד", 80))}</>;
  const vector = "השדה F, ברכיבים או כ-P dx + Q dy";
  const flat = value?.flat;
  const drawable = (() => {
    if (!flat) return false;
    try { fieldOf(flat.p, flat.q); return true; } catch { return false; }
  })();

  return (
    <ToolPanel title="אינטגרלים קוויים ומשטחיים" onClose={onClose}>
      <Pick label="השאלה" value={c.kind} onChange={(kind) => pick({ kind })} options={KINDS} />
      <div className="tool-row">
        <span className="muted small">דוגמאות:</span>
        {EXAMPLES[c.kind].map((e) => <button key={e.name} type="button" className="chip-btn" onClick={() => use(e)}>{e.name}</button>)}
      </div>
      {c.kind === "line" && (
        <>
          <Choice label="סוג האינטגרל" value={c.mode} onChange={(mode) => pick({ mode })} options={[["vector", "סוג שני: שדה וקטורי"], ["scalar", "סוג ראשון: ds ואורך"]]} />
          {c.mode === "vector" ? fieldF(vector) : fieldf("הפונקציה f (1 נותן אורך)")}
          <Choice<Shape> label="העקומה" value={c.shape} onChange={(shape) => pick({ shape })} options={[["param", "פרמטרית"], ["segment", "קטע ישר"], ["graph", "גרף y = g(x)"]]} />
          {c.shape === "param" ? pathRows : c.shape === "segment" ? row(text("A", "מהנקודה A", 130), text("B", "אל הנקודה B", 130)) : graphRows}
          <p className="tool-hint">כדי להפוך את הכיוון, מתחילים מהערך הגדול ומסיימים בקטן.</p>
        </>
      )}
      {c.kind === "potential" && (
        <>
          {fieldF(vector)}
          <Check label="לחשב גם את האינטגרל בין שתי נקודות" value={c.ends} onChange={(ends) => pick({ ends })} />
          {c.ends && row(text("A", "מהנקודה A", 130), text("B", "אל הנקודה B", 130))}
        </>
      )}
      {c.kind === "green" && (
        <>
          <Choice<Loop> label="המסלול" value={c.loop} onChange={(loop) => pick({ loop })} options={[["circle", "מעגל"], ["region", "שפה של תחום"], ["open", "מסלול פתוח שסוגרים"], ["area", "שטח בעזרת גרין"]]} />
          {c.loop !== "area" && fieldF2(vector)}
          {c.loop === "circle" ? row(text("R", "הרדיוס", 90), text("centre", "המרכז", 110)) : c.loop === "region" ? regionRows : c.loop === "open" ? graphRows : pathRows}
          {(c.loop === "circle" || c.loop === "region") && turnChoice("הכיוון", "נגד כיוון השעון", "עם כיוון השעון")}
          {c.loop === "open" && <p className="tool-hint">המסלול הוא הגרף מהערך הראשון של x אל השני. הכלי סוגר אותו בקטע ישר.</p>}
        </>
      )}
      {c.kind === "surface" && (
        <>
          <Choice label="סוג האינטגרל" value={c.mode} onChange={(mode) => pick({ mode })} options={[["vector", "שטף"], ["scalar", "סוג ראשון: dS ושטח"]]} />
          {c.mode === "vector" ? fieldF3("השדה F") : fieldf("הפונקציה f (1 נותן שטח פנים)")}
          <Pick<Face> label="המשטח" value={c.face} onChange={(face) => pick({ face })} options={[["graph", "גרף z = g(x, y)"], ["plane", "מישור בתומן הראשון"], ["sphere", "ספירה"], ["half", "חצי ספירה עליון"], ["cylinder", "מעטפת של גליל"]]} />
          {c.face === "graph" && (
            <>
              {fieldg("z =")}
              <Choice label="מעל התחום" value={c.base} onChange={(base) => pick({ base })} options={[["disc", "עיגול סביב הראשית"], ["region", "תחום לפי x ו-y"]]} />
              {c.base === "disc" ? row(text("R", "הרדיוס", 90)) : regionRows}
            </>
          )}
          {c.face === "plane" ? row(text("plane", "המישור", 170)) : c.face !== "graph" && row(text("R", "הרדיוס", 90), ...(c.face === "cylinder" ? [text("z0", "z מ-", 80), text("z1", "עד", 80)] : []))}
          {c.mode === "vector" && (c.face === "graph" || c.face === "plane" ? turnChoice("הנורמל", "כלפי מעלה", "כלפי מטה") : turnChoice("הנורמל", "החוצה", "פנימה"))}
        </>
      )}
      {c.kind === "gauss" && (
        <>
          {fieldF3("השדה F")}
          <Pick<Solid> label="הגוף" value={c.solid} onChange={(solid) => pick({ solid })} options={[["ball", "כדור"], ["half", "חצי כדור עליון"], ["between", "גליל, חרוט או פרבולואיד: בין שני משטחים"], ["box", "תיבה"], ["tetra", "פירמידה בתומן הראשון"]]} />
          {c.solid === "box" ? row(text("sides", "האורכים", 130)) : c.solid === "tetra" ? row(text("plane", "המישור", 170)) : row(text("R", "הרדיוס", 80), ...(c.solid === "between" ? [text("bottom", "z מ-", 120), text("top", "עד", 120)] : []))}
          {c.solid === "between" && <Choice<Lid> label="המשטח" value={c.lid} onChange={(lid) => pick({ lid })} options={[["none", "סגור"], ["top", "בלי המכסה העליון"], ["bottom", "בלי הבסיס"]]} />}
          {c.solid === "half" && <Choice<Lid> label="המשטח" value={c.lid === "none" ? "none" : "bottom"} onChange={(lid) => pick({ lid })} options={[["none", "סגור"], ["bottom", "בלי הבסיס"]]} />}
        </>
      )}
      {c.kind === "stokes" && (
        <>
          {fieldF3("השדה F")}
          <Choice label="העקומה" value={c.rim} onChange={(rim) => pick({ rim })} options={[["disc", "חיתוך של גליל ומשטח"], ["plane", "משולש של מישור"]]} />
          {c.rim === "disc" ? <>{fieldg("המשטח z =")}{row(text("R", "רדיוס הגליל", 100))}</> : row(text("plane", "המישור", 170))}
          {turnChoice("הכיוון, במבט מלמעלה", "נגד כיוון השעון", "עם כיוון השעון")}
        </>
      )}
      {c.kind === "div" && fieldF("השדה F")}
      {error && <Problem text={error} />}
      {value && (
        <Solution answer={value} board={board}>
          {value.picture && <Preview skeletons={value.picture} />}
          {(value.picture || drawable) && (
            <div className="tool-row">
              {value.picture && <button className="btn small" onClick={() => board.diagram(value.picture!)}>הוסף את הציור</button>}
              {flat && drawable && <button className="btn small" onClick={() => board.simulation(c.kind === "div" ? "flow" : "work", c.kind === "div" ? { ...flat, t: 0 } : { ...flat, t: 1 })}>{c.kind === "div" ? "הדמיה: דיברגנץ ורוטור" : "הדמיה: עבודה לאורך מסלול"}</button>}
            </div>
          )}
        </Solution>
      )}
    </ToolPanel>
  );
}

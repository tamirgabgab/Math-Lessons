import { Fragment, useMemo, useState } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { StepList } from "../../linalg/ui/parts";
import { ParaView } from "../../para/ParaView";
import { useUniversity } from "../../profiles/scope";
import { Examples } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { complexKind, solveAs, type Kind } from "../read";
import { givenRoot, sumAndProduct } from "../roots";
import { sequence, type Sequence } from "../sequence";

const r = String.raw;
type Question = Kind | "given" | "sum" | "sequence";
const EXAMPLES: Record<Exclude<Question, "sequence">, [string, string][]> = {
  calc: [
    ["חילוק", r`\frac{3+2i}{1-i}`],
    ["לקוטבית", r`-1+\sqrt{3}i`],
    ["לאלגברית", r`4\operatorname{cis}\left(150^{\circ}\right)`],
    ["דה-מואבר", r`\left(\sqrt{3}+i\right)^{7}`],
    ["כפל קוטבי", r`2\operatorname{cis}\left(40^{\circ}\right)\cdot 3\operatorname{cis}\left(80^{\circ}\right)`],
    ["חזקה של i", "i^{2027}"],
  ],
  equation: [
    ["ריבועית", "z^2-6z+25=0"],
    ["שורש של מרוכב", "z^2=5+12i"],
    ["שורשים", "z^3=-27i"],
    ["עם הצמוד", r`3z-\overline{z}=4+8i`],
    ["עם |z|", r`\left|z\right|-z=1+3i`],
    ["הצבה", "z^4-3z^2-4=0"],
    ["שורשי יחידה", "z^6=1"],
  ],
  locus: [
    ["מעגל", r`\left|z-3+i\right|=2`],
    ["אנך אמצעי", r`\left|z-2\right|=\left|z+4i\right|`],
    ["אפולוניוס", r`\left|z+3\right|=2\left|z\right|`],
    ["אליפסה", r`\left|z-4\right|+\left|z+4\right|=10`],
    ["הפרש מרחקים", r`\left|z+5\right|-\left|z-5\right|=6`],
    ["פרבולה", r`\left|z-1\right|=\operatorname{Re}\left(z\right)+1`],
    ["חלק ממשי", r`\operatorname{Re}\left(\frac{z-2}{z+2i}\right)=0`],
  ],
  given: [
    ["שני מקדמים", "z^3+az^2+bz-10=0"],
    ["ריבועית", "z^2+az+b=0"],
    ["בלי אותיות", "z^4-2z^3+6z^2-8z+8=0"],
  ],
  sum: [
    ["שורשים", "z^5=32"],
    ["שורש זוגי", "z^6=1+i"],
    ["פולינום", "2z^3-6z^2+iz+4=0"],
  ],
};
/** The root that goes with each example, by its name. */
const GIVEN: Record<string, string> = { "שני מקדמים": "2+i", ריבועית: "3-2i", "בלי אותיות": "1+i" };
const SEQUENCES: Record<Sequence, [string, string][]> = {
  geometric: [["שני איברים", "1+i, 2i"], ["לפי מקומות", "a_1=2, a_4=16i"], ["מציאת z", "z, 5, z+6i"]],
  arithmetic: [["שני איברים", "1+i, 3+4i"], ["לפי מקומות", "a_3=5+2i, a_7=13-6i"], ["מציאת z", "z, z^2, -z-8"]],
};
const LABELS: Record<keyof typeof EXAMPLES, string> = { calc: "המספר או החישוב", equation: "המשוואה", locus: "התנאי על z", given: "המשוואה", sum: "המשוואה" };

export function ComplexPanel({ board, onClose, selected }: ToolProps) {
  const [from] = useState(() => (selected ? complexKind(selected) : null));
  const [kept, setKept] = useKept<Question>("cx.kind", from ?? "calc");
  const [chosen, setChosen] = useState<Question | null>(from);
  const kind = chosen ?? kept;
  // each kind remembers its own exercise
  const own = (k: Kind) => (from === k ? selected : undefined);
  const forms = {
    calc: useFormula("cx.calc", EXAMPLES.calc[0][1], own("calc"), () => {}),
    equation: useFormula("cx.equation", EXAMPLES.equation[0][1], own("equation"), () => {}),
    locus: useFormula("cx.locus", EXAMPLES.locus[0][1], own("locus"), () => {}),
    given: useFormula("cx.given", EXAMPLES.given[0][1], undefined, () => {}),
    sum: useFormula("cx.sum", EXAMPLES.sum[0][1], undefined, () => {}),
  };
  const [root, setRoot] = useKept("cx.root", "2+i");
  const [order, setOrder] = useKept<Sequence>("cx.order", "geometric");
  const [terms, setTerms] = useKept("cx.terms", SEQUENCES.geometric[0][1]);
  const [n, setN] = useKept("cx.n", "8");
  const [latex, field] = forms[kind === "sequence" ? "calc" : kind];
  // a hyperbola isn't in the program of the school, so there it only works when it's typed
  const more = useUniversity();
  const examples = kind === "sequence" ? [] : EXAMPLES[kind].filter(([name]) => more || name !== "הפרש מרחקים");
  const { value, error } = useMemo(() => attempt(() => (kind === "sequence" ? sequence(order, terms, n) : kind === "given" ? givenRoot(latex, root) : kind === "sum" ? sumAndProduct(latex) : solveAs(kind, latex))), [kind, latex, root, order, terms, n]);
  return (
    <ToolPanel title="מרוכבים בצעדים" onClose={onClose} footer={value?.drawing && <button className="btn primary" onClick={() => board.diagram(value.drawing!)}>הוסף את הציור</button>}>
      <Pick label="השאלה" value={kind} onChange={(k) => { setKept(k); setChosen(k); }} options={[["calc", "חישוב והצגות"], ["equation", "משוואה"], ["locus", "מקום גאומטרי"], ["given", "שורש אחד נתון"], ["sum", "סכום ומכפלה של השורשים"], ["sequence", "סדרה של מרוכבים"]]} />
      {kind === "sequence" ? (
        <>
          <Choice label="הסדרה" value={order} onChange={(o) => { setOrder(o); setTerms(SEQUENCES[o][0][1]); }} options={[["geometric", "הנדסית"], ["arithmetic", "חשבונית"]]} />
          <Field label="האיברים" value={terms} onChange={setTerms} hint="האיברים הראשונים, או למשל a_1=2, a_4=16i" />
          <Examples list={SEQUENCES[order]} use={setTerms} />
          <Field label="n, בשביל האיבר והסכום (רשות)" value={n} onChange={setN} width={70} />
        </>
      ) : <Fragment key={kind}>{field(LABELS[kind], examples, (name) => kind === "given" && setRoot(GIVEN[name]))}</Fragment>}
      {kind === "given" && <Field label="השורש הנתון (או כמה, עם פסיק)" value={root} onChange={setRoot} />}
      <p className="tool-hint">
        {kind === "given" ? <>עד 4 מקדמים באותיות, והם ממשיים. האותיות: <bdi dir="ltr">a, b, c, d, k, m, p, q</bdi>.</> : kind === "sum" ? <>הסכום והמכפלה נמצאים בלי לפתור את המשוואה.</> : kind === "sequence" ? <>אם באיברים מופיע <bdi dir="ltr">z</bdi>, מחפשים אותו לפי התנאי של הסדרה.</> : kind === "calc" ? <>הצגה קוטבית כותבים <bdi dir="ltr">2cis(30°)</bdi>. הזוויות במעלות.</> : <>הצמוד הוא <bdi dir="ltr">\bar z</bdi> (או <bdi dir="ltr">\overline</bdi>), והערך המוחלט <bdi dir="ltr">|z|</bdi>. אפשר גם <bdi dir="ltr">Re(z)</bdi> ו-<bdi dir="ltr">Im(z)</bdi>.</>}
      </p>
      {error && <Problem text={error} />}
      {value && (
        <>
          <section className="tool-section" aria-label="השאלה">
            <ParaView source={value.question} fontSize={14} />
            <div className="tool-row"><button className="btn small" onClick={() => board.paragraph(value.question)}>הוסף את השאלה</button></div>
          </section>
          {!value.verified && <Problem text="הבדיקה המספרית לא אישרה את התוצאה. לא אומת, בדוק ידנית." />}
          <StepList title="הפתרון" steps={value.steps} board={board} explained />
          {value.drawing && <Preview skeletons={value.drawing} />}
        </>
      )}
    </ToolPanel>
  );
}

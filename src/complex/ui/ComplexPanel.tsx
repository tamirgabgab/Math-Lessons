import { Fragment, useMemo, useState } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { StepList } from "../../linalg/ui/parts";
import { ParaView } from "../../para/ParaView";
import { useUniversity } from "../../profiles/scope";
import { ToolPanel } from "../../ui/ToolPanel";
import { complexKind, solveAs, type Kind } from "../read";

const r = String.raw;
const EXAMPLES: Record<Kind, [string, string][]> = {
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
};
const LABELS: Record<Kind, string> = { calc: "המספר או החישוב", equation: "המשוואה", locus: "התנאי על z" };

export function ComplexPanel({ board, onClose, selected }: ToolProps) {
  const [from] = useState(() => (selected ? complexKind(selected) : null));
  const [kept, setKept] = useKept<Kind>("cx.kind", from ?? "calc");
  const [chosen, setChosen] = useState(from);
  const kind = chosen ?? kept;
  // each kind remembers its own exercise
  const own = (k: Kind) => (from === k ? selected : undefined);
  const forms = {
    calc: useFormula("cx.calc", EXAMPLES.calc[0][1], own("calc"), () => {}),
    equation: useFormula("cx.equation", EXAMPLES.equation[0][1], own("equation"), () => {}),
    locus: useFormula("cx.locus", EXAMPLES.locus[0][1], own("locus"), () => {}),
  };
  const [latex, field] = forms[kind];
  // a hyperbola isn't in the program of the school, so there it only works when it's typed
  const more = useUniversity();
  const examples = EXAMPLES[kind].filter(([name]) => more || name !== "הפרש מרחקים");
  const { value, error } = useMemo(() => attempt(() => solveAs(kind, latex)), [kind, latex]);
  return (
    <ToolPanel title="מרוכבים בצעדים" onClose={onClose} footer={value?.drawing && <button className="btn primary" onClick={() => board.diagram(value.drawing!)}>הוסף את הציור</button>}>
      <Pick label="השאלה" value={kind} onChange={(k) => { setKept(k); setChosen(k); }} options={[["calc", "חישוב והצגות"], ["equation", "משוואה"], ["locus", "מקום גאומטרי"]]} />
      <Fragment key={kind}>{field(LABELS[kind], examples)}</Fragment>
      <p className="tool-hint">
        {kind === "calc" ? <>הצגה קוטבית כותבים <bdi dir="ltr">2cis(30°)</bdi>. הזוויות במעלות.</> : <>הצמוד הוא <bdi dir="ltr">\bar z</bdi> (או <bdi dir="ltr">\overline</bdi>), והערך המוחלט <bdi dir="ltr">|z|</bdi>. אפשר גם <bdi dir="ltr">Re(z)</bdi> ו-<bdi dir="ltr">Im(z)</bdi>.</>}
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

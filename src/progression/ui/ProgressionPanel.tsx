import { useMemo, useState } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { Examples, Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { progressionWays } from "../../ways/progression";
import { OtherWay } from "../../ways/ui/OtherWay";
import type { Kind } from "../givens";
import { fromRule, fromSum, fromTerm, threeTerms } from "../kinds";
import { solveSum } from "../sigma";
import { solveProgression } from "../solve";
import { LettersProgression } from "./LettersProgression";

const r = String.raw;
type Mode = "givens" | "letters" | "three" | "term" | "sum" | "rule" | "sigma";
type Data = readonly [givens: string, asks: string];
const GIVENS: Record<Kind, readonly (readonly [string, ...Data])[]> = {
  arith: [
    ["איבר וסכום", "a_3=7; S_10=120", "a_20; S_15"],
    ["סכומי איברים", "a_2+a_5=20; a_3*a_4=96", "a_n"],
    ["מספר האיברים", "a_1=3; d=4; a_n=83", "S_n"],
    ["ראשון, אחרון וסכום", "a_1=2; a_n=50; S_n=338", ""],
    ["נתון אחד", "a_5=10", "S_9"],
    ["החל מאיזה n", "a_1=3; d=4", "S_n>100"],
  ],
  geo: [
    ["שני איברים", "a_2=6; a_5=48", "a_10; S_8"],
    ["שני סכומים", "S_3=21; S_6=189", "a_n"],
    ["סכומי איברים", "a_1+a_3=10; a_2+a_4=20", "S_10"],
    ["ראשון, אחרון וסכום", "a_1=5; a_n=1280; S_n=2555", ""],
    ["החל מאיזה n", "a_3=12; a_5=48; q>0", "S_n>5000"],
  ],
  inf: [
    ["סכום ואיבר", "S=12; a_2=3", "a_5"],
    ["סכום הריבועים", "S=6; R=12", ""],
    ["זוגיים ואי־זוגיים", "E=4; O=12", "S"],
  ],
};
const THREE: Record<"arith" | "geo", readonly (readonly [string, string, string, string])[]> = {
  arith: [["עם x", "x+1", "3x-1", "4x"], ["ריבועית", "x", "x^2", "5x-4"]],
  geo: [["עם x", "x-2", "x+2", "3x+6"], ["שלושה מספרים", "2", "6", "18"]],
};

export function ProgressionPanel({ board, onClose, selected }: ToolProps) {
  const [kept, keep] = useKept<Mode>("prog.mode", "givens");
  // a selected Σ opens its own part
  const [asked, setAsked] = useState<Mode | null>(() => (/^\s*\\sum/.test(selected ?? "") ? "sigma" : null));
  const mode = asked ?? kept;
  const setMode = (m: Mode) => { setAsked(null); keep(m); };
  const [kind, setKind] = useKept<Kind>("prog.kind", "arith");
  // each kind of sequence remembers its own data
  const [data, setData] = useKept<Record<Kind, Data>>("prog.data", { arith: [GIVENS.arith[0][1], GIVENS.arith[0][2]], geo: [GIVENS.geo[0][1], GIVENS.geo[0][2]], inf: [GIVENS.inf[0][1], GIVENS.inf[0][2]] });
  const [three, setThree] = useKept<readonly [string, string, string]>("prog.three", ["x+1", "3x-1", "4x"]);
  const [term, termField] = useFormula("prog.term", "3n+2", selected, fromTerm);
  const [sum, sumField] = useFormula("prog.sum", "n^2+3n", undefined, fromSum);
  const [rule, ruleField, setRule] = useFormula("prog.rule", "2a_n+3", undefined, () => {});
  const [sigma, sigmaField] = useFormula("prog.sigma", r`\sum_{k=1}^{20}\left(3k-1\right)`, selected, solveSum);
  const [first, setFirst] = useKept("prog.first", "1");
  const finite = kind === "inf" ? "geo" : kind;
  const { value, error } = useMemo(() => attempt(() => {
    if (mode === "letters") return null;
    if (mode === "givens") return solveProgression(kind, ...data[kind]);
    if (mode === "three") return threeTerms(finite, three);
    if (mode === "term") return fromTerm(term);
    if (mode === "sum") return fromSum(sum);
    if (mode === "sigma") return solveSum(sigma);
    return fromRule(rule, first);
  }), [mode, kind, finite, data, three, term, sum, sigma, rule, first]);
  const ways = useMemo(() => (value && mode === "givens" ? progressionWays(kind, ...data[kind]) : []), [value]);
  const [givens, asks] = data[kind];
  return (
    <ToolPanel title="סדרות בצעדים" onClose={onClose}>
      <Pick label="מה נתון" value={mode} onChange={setMode} options={[["givens", "איברים וסכומים"], ["letters", "נתונים עם פרמטרים"], ["three", "שלושה איברים עוקבים עם נעלם"], ["term", "נוסחה לאיבר ה-n"], ["sum", "נוסחה לסכום של n איברים"], ["sigma", "סכום עם הסימן Σ"], ["rule", "כלל נסיגה וסדרת עזר"]]} />
      {mode === "givens" && (
        <>
          <Choice label="הסדרה" value={kind} onChange={setKind} options={[["arith", "חשבונית"], ["geo", "הנדסית"], ["inf", "הנדסית אינסופית"]]} />
          <Field label="הנתונים, עם ; ביניהם" value={givens} onChange={(v) => setData({ ...data, [kind]: [v, asks] })} width="100%" />
          <Field label="מה עוד לחשב (אפשר להשאיר ריק)" value={asks} onChange={(v) => setData({ ...data, [kind]: [givens, v] })} width="100%" />
          <Examples<Data> list={GIVENS[kind]} use={(g, a) => setData({ ...data, [kind]: [g, a] })} />
          <p className="tool-hint">{kind === "inf" ? "S הוא סכום כל האיברים, E סכום המקומות הזוגיים, O סכום האי־זוגיים ו-R סכום ריבועי האיברים." : <>כותבים <bdi dir="ltr">a_3</bdi> לאיבר, <bdi dir="ltr">S_10</bdi> לסכום, ו-<bdi dir="ltr">a_n</bdi> כשמספר האיברים לא ידוע. אפשר גם לשאול <bdi dir="ltr">S_n&gt;100</bdi>, ולהוסיף לנתונים <bdi dir="ltr">q&gt;0</bdi>.</>}</p>
        </>
      )}
      {mode === "three" && (
        <>
          <Choice label="הסדרה" value={finite} onChange={setKind} options={[["arith", "חשבונית"], ["geo", "הנדסית"]]} />
          <div className="tool-row">
            {["האיבר הראשון", "השני", "השלישי"].map((label, i) => <Field key={label} label={label} value={three[i]} onChange={(v) => setThree(three.map((x, j) => (i === j ? v : x)) as unknown as typeof three)} width={105} />)}
          </div>
          <Examples<readonly [string, string, string]> list={THREE[finite]} use={(a, b, c) => setThree([a, b, c])} />
        </>
      )}
      {mode === "term" && termField("האיבר הכללי", [["חשבונית", "3n+2"], ["הנדסית", r`5\cdot 2^n`], ["לא זו ולא זו", "n^2+1"]])}
      {mode === "sum" && sumField("הסכום", [["חשבונית", "n^2+3n"], ["הנדסית", "3^n-1"], ["איבר ראשון שונה", "2n^2-n+1"]])}
      {mode === "sigma" && sigmaField("הסכום", [["חשבונית", r`\sum_{k=1}^{20}\left(3k-1\right)`], ["הנדסית", r`\sum_{k=0}^{n}3\cdot 2^k`], ["ריבועים", r`\sum_{k=1}^{n}k^2`], ["טלסקופי", r`\sum_{k=1}^{n}\frac{1}{k(k+1)}`]])}
      {mode === "rule" && (
        <>
          {ruleField("האיבר הבא שווה ל-")}
          <Field label="האיבר הראשון" value={first} onChange={setFirst} width={110} />
          <Examples<Data> list={[["עם סדרת עזר", "2a_n+3", "1"], ["מנה שהיא שבר", r`\frac{1}{2}a_n+3`, "10"], ["ההופכי", r`\frac{a_n}{1+2a_n}`, "1"]]} use={(f, a) => { setRule(f); setFirst(a); }} />
        </>
      )}
      {mode === "letters" && <LettersProgression board={board} />}
      {error && <Problem text={error} />}
      {value && <Solution answer={value} board={board} />}
      <OtherWay ways={ways} board={board} />
    </ToolPanel>
  );
}

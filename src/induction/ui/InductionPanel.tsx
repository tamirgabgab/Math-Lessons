import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import { useFormula } from "../../analysis/ui/useFormula";
import { StepList } from "../../linalg/ui/parts";
import { ParaView } from "../../para/ParaView";
import { ToolPanel } from "../../ui/ToolPanel";
import { readClaim } from "../claim";
import { proveClaim, proveDivisible, proveRule } from "../prove";

const r = String.raw;
type Kind = "claim" | "divisible" | "rule";
const CLAIMS: [string, string][] = [
  ["סכום", r`1+2+3+\cdots+n=\frac{n(n+1)}{2}`],
  ["ריבועים", r`\sum_{i=1}^{n} i^2=\frac{n(n+1)(2n+1)}{6}`],
  ["שברים", r`\frac{1}{1\cdot 2}+\frac{1}{2\cdot 3}+\cdots+\frac{1}{n(n+1)}=\frac{n}{n+1}`],
  ["חזקות", r`1+2+4+\cdots+2^{n-1}=2^n-1`],
  ["עצרת", r`1\cdot 1!+2\cdot 2!+\cdots+n\cdot n!=(n+1)!-1`],
  ["מ-n+1 עד 2n", r`\sum_{i=n+1}^{2n} i=\frac{n(3n+1)}{2}`],
  ["אי־שוויון", r`2^n\ge n+1`],
  ["אי־שוויון עם סכום", r`\sum_{i=1}^{n}\frac{1}{i^2}\le 2-\frac{1}{n}`],
];
const DIVISIONS: [string, string, string][] = [
  ["n³ − n", r`n^3-n`, "6"],
  ["8ⁿ − 1", r`8^n-1`, "7"],
  ["4ⁿ + 15n − 1", r`4^n+15n-1`, "9"],
  ["שני בסיסים", r`3^{2n-1}+2^{n+1}`, "7"],
];
const RULES: [string, string, string, string][] = [
  ["לינארית", r`2a_n+1`, "1", r`2^n-1`],
  ["עם n", r`a_n+2n+1`, "1", r`n^2`],
  ["שבר", r`\frac{a_n}{1+a_n}`, "1", r`\frac{1}{n}`],
];

export function InductionPanel({ board, onClose, selected }: ToolProps) {
  const [kind, setKind] = useKept<Kind>("ind.kind", "claim");
  const [claim, claimField] = useFormula("ind.claim", CLAIMS[0][1], selected, readClaim);
  const [term, termField, setTerm] = useFormula("ind.term", DIVISIONS[0][1], undefined, () => {});
  const [by, setBy] = useKept("ind.by", DIVISIONS[0][2]);
  const [rule, ruleField, setRule] = useFormula("ind.rule", RULES[0][1], undefined, () => {});
  const [first, setFirst] = useKept("ind.first", RULES[0][2]);
  const [formula, formulaField, setFormula] = useFormula("ind.formula", RULES[0][3], undefined, () => {});
  const [from, setFrom] = useKept("ind.from", "1");
  const { value, error } = useMemo(() => attempt(() => {
    const start = from.trim() ? Number(from) : NaN;
    if (kind === "claim") return proveClaim(claim, start);
    if (kind === "divisible") return proveDivisible(term, by.trim() ? Number(by) : NaN, start);
    return proveRule(rule, first, formula, start);
  }), [kind, claim, term, by, rule, first, formula, from]);
  const examples = <T extends readonly string[]>(list: readonly T[], use: (item: T) => void) => (
    <div className="tool-row">
      <span className="muted small">דוגמאות:</span>
      {list.map((item) => <button key={item[0]} type="button" className="chip-btn" onClick={() => use(item)}><bdi dir={/[א-ת]/.test(item[0]) ? "rtl" : "ltr"}>{item[0]}</bdi></button>)}
    </div>
  );
  return (
    <ToolPanel title="אינדוקציה" onClose={onClose}>
      <Choice label="מה מוכיחים" value={kind} onChange={setKind} options={[["claim", "שוויון או אי־שוויון"], ["divisible", "התחלקות"], ["rule", "נוסחה לסדרה"]]} />
      {kind === "claim" && claimField("הטענה", CLAIMS)}
      {kind === "divisible" && (
        <>
          {termField("הביטוי")}
          {examples(DIVISIONS, ([, e, m]) => { setTerm(e); setBy(m); })}
          <Field label="מתחלק ב-" value={by} onChange={setBy} width={90} />
        </>
      )}
      {kind === "rule" && (
        <>
          {ruleField("כלל הנסיגה: האיבר הבא שווה ל-")}
          {formulaField("הנוסחה לאיבר ה-n")}
          {examples(RULES, ([, f, a, g]) => { setRule(f); setFirst(a); setFormula(g); })}
          <Field label="האיבר הראשון" value={first} onChange={setFirst} width={110} />
        </>
      )}
      <Field label="הערך הראשון של n" value={from} onChange={setFrom} width={130} />
      {error && <Problem text={error} />}
      {value && (
        <>
          {value.note && <Problem text={value.note} />}
          <section className="tool-section" aria-label="השאלה">
            <ParaView source={value.question} fontSize={14} />
            <div className="tool-row"><button className="btn small" onClick={() => void board.paragraph(value.question)}>הוסף את השאלה</button></div>
          </section>
          <StepList title="ההוכחה" steps={value.steps} board={board} explained />
        </>
      )}
    </ToolPanel>
  );
}

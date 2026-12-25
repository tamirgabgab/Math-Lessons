import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import type { Answer } from "../../draw/answers";
import { attempt, Choice, Pick, Problem, useKept } from "../../draw/ui";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { caseAnswers, dependence, membership, twoSpaces, conditioned, type Step } from "../answers";
import type { El } from "../cases";
import { readVectors, writeIn, type Space } from "../input";
import { beside, rankOf, solve, transpose } from "../matrix";
import { StepList, useCases, useNumbers } from "./parts";

type Mode = "dependence" | "member" | "two";
export const Lines = ({ label, value, onChange, hint, rows = 3 }: { label: string; value: string; onChange: (v: string) => void; hint?: string; rows?: number }) => (
  <label className="tool-field">
    <span>{label}</span>
    <textarea className="lin-text" dir="ltr" rows={rows} value={value} placeholder={hint} spellCheck={false} onChange={(e) => onChange(e.target.value)} />
  </label>
);
const START: Record<Space, Record<"v" | "w" | "U" | "W", string>> = {
  tuple: { v: "1, 2, 3\n2, 4, 6\n1, 0, 1", w: "3, 2, 5", U: "1, 0, 0\n0, 1, 0", W: "0, 1, 1\n1, 1, 1" },
  poly: { v: "1+x\n1-x\nx^2+x", w: "2x^2+3x+1", U: "1\nx", W: "1+x\nx^2" },
  matrix: { v: "1 0; 0 1\n0 1; 1 0\n1 1; 1 1", w: "2 3; 3 2", U: "1 0; 0 0\n0 1; 0 0", W: "1 1; 0 0\n0 0; 0 1" },
};
const HINTS: Record<Space, string> = { tuple: "כל וקטור בשורה: ‎1, 2, 3", poly: "כל פולינום בשורה: ‎1+2x-x^2", matrix: "כל מטריצה בשורה, ובין השורות שלה נקודה-פסיק: ‎1 2; 3 4" };

export function SpacePanel({ board, onClose }: ToolProps) {
  const [numbers, numbersField] = useNumbers();
  const [mode, setMode] = useKept<Mode>("space.mode", "dependence");
  const [space, setSpace] = useKept<Space>("space.kind", "tuple");
  const [texts, setTexts] = useKept("space.texts", START);
  const now = texts[space];
  const field = (key: "v" | "w" | "U" | "W", label: string, rows = 3) => <Lines label={label} value={now[key]} rows={rows} onChange={(v) => setTexts({ ...texts, [space]: { ...now, [key]: v } })} />;

  const { value, error } = useMemo(() => attempt(() => {
    const keys = mode === "dependence" ? (["v"] as const) : mode === "member" ? (["v", "w"] as const) : (["U", "W"] as const);
    const used = keys.map((k) => now[k]);
    const set = readVectors(numbers, space, used, ["רשימת הווקטורים", mode === "member" ? "w" : "W"]);
    const [a, b] = set.sets.map((vs) => transpose(vs));
    if (mode === "member" && set.sets[1].length !== 1) throw new Error("ב-w צריך להיות וקטור אחד");
    return { ...set, used, set, cores: mode === "dependence" ? [a] : mode === "member" ? [beside(a, b), a] : [a, b, beside(a, b)] };
  }), [mode, space, now, numbers]);
  const { cases, current, chooser } = useCases(value);
  const result = useMemo(() => {
    if (!value || !current) return null;
    return attempt((): { given: string; steps: readonly Step[]; answers: Answer[] } => {
      const { F } = current;
      const [a, b] = value.sets.map((vs) => vs.map((v) => v.map(current.value) as El[]));
      const write = writeIn(space, F, value.set, value.used);
      const list = (vs: readonly El[][], name: string) => vs.map((v, i) => `$${name}_{${i + 1}} = ${write(v)}$`).join(", ");
      const at = (vs: readonly El[][], c: typeof current) => transpose(vs).map((r) => r.map(c.value));
      if (mode === "dependence")
        return {
          given: `נתונים הווקטורים ${list(a, "v")}.`,
          ...(() => {
            const w = dependence(F, a, write);
            const line = (c: typeof current) => {
              const rank = rankOf(c.F, at(value.sets[0], c));
              return `${rank < a.length ? "תלויים" : "בלתי תלויים"}, והממד של הפרישה הוא ${rank}`;
            };
            return { steps: w.steps, answers: [...caseAnswers(cases, line), ...w.answers] };
          })(),
        };
      if (mode === "member") {
        const w = membership(F, a, b[0], write, value.s.letter);
        const line = (c: typeof current) => (solve(c.F, at(value.sets[0], c), value.sets[1][0].map(c.value)).point ? "$w$ שייך לפרישה" : "$w$ לא שייך לפרישה");
        return { given: `נתונים הווקטורים ${list(a, "v")}, ו-$w = ${write(b[0])}$.`, steps: w.steps, answers: [...caseAnswers(cases, line), ...w.answers] };
      }
      const span = (vs: readonly El[][]) => `\\operatorname{span}\\left\\{${vs.map(write).join(",\\ ")}\\right\\}`;
      return { given: `נתונים $U = ${span(a)}$ ו-$W = ${span(b)}$.`, ...twoSpaces(F, a, b, write) };
    });
  }, [value, current, cases, mode, space]);
  return (
    <ToolPanel title="תלות, בסיס וחיתוך" onClose={onClose}>
      <Choice<Mode> label="מה לבדוק" value={mode} onChange={setMode} options={[["dependence", "תלות, בסיס וממד"], ["member", "האם w בפרישה"], ["two", "חיתוך וסכום"]]} />
      <Pick<Space> label="המרחב" value={space} onChange={setSpace} options={[["tuple", "וקטורים של מספרים"], ["poly", "פולינומים ב-x"], ["matrix", "מטריצות"]]} />
      {numbersField}
      {mode === "two" ? <>{field("U", "וקטורים שפורשים את U")}{field("W", "וקטורים שפורשים את W")}</> : field("v", "הווקטורים", 4)}
      {mode === "member" && field("w", "הווקטור w", 1)}
      <p className="tool-hint">{HINTS[space]}. אפשר גם פרמטר אחד.</p>
      {(error ?? result?.error) && <Problem text={(error ?? result?.error)!} />}
      {chooser}
      {result?.value && (
        <>
          <button className="btn small self-start" onClick={() => board.paragraph(result.value.given)}>הוסף את הנתונים ללוח</button>
          <StepList title="הפתרון בצעדים" steps={result.value.steps} board={board} />
          <AnswerList title="תשובות" answers={current ? conditioned(result.value.answers, current) : result.value.answers} board={board} resetKey={result.value} />
        </>
      )}
    </ToolPanel>
  );
}

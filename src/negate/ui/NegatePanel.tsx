import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Problem } from "../../draw/ui";
import { ParaView } from "../../para/ParaView";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { hasQuantifier, negation } from "../claim";
import { DEFINITION_LIST, DEFINITIONS } from "../definitions";

const accepts = (latex: string) => { if (!hasQuantifier(latex)) throw new Error(); negation(latex); };

export function NegatePanel({ board, onClose, selected }: ToolProps) {
  const [latex, field, setLatex] = useFormula("negate.claim", DEFINITION_LIST[0].latex, selected, accepts);
  const { value, error } = useMemo(() => attempt(() => negation(latex)), [latex]);
  // the editor of the field writes the same formula in other words
  const ready = value && DEFINITION_LIST.find((d) => negation(d.latex).claim === value.claim);
  const answers = useMemo(() => value ? [
    { id: "steps", title: "שורה אחרי שורה", question: `שלול את הטענה:\n$$${value.claim}$$`, answer: value.lines.map((l) => `$$${l}$$`).join("\n") },
    { id: "words", title: "במילים", answer: ready ? `**${ready.not}:** ${value.words}` : value.words },
  ] : [], [value, ready]);
  return (
    <ToolPanel title="שלילה של טענה" onClose={onClose} footer={<button className="btn primary" disabled={!value} onClick={() => board.equation(value!.claim)}>הוסף את הטענה ללוח</button>}>
      <label className="tool-field">
        <span>הגדרה</span>
        <select value={ready?.id ?? ""} onChange={(e) => setLatex(DEFINITION_LIST.find((d) => d.id === e.target.value)!.latex)}>
          {!ready && <option value="" disabled>טענה שלי</option>}
          {DEFINITIONS.map((g) => <optgroup key={g.title} label={g.title}>{g.items.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</optgroup>)}
        </select>
      </label>
      {field("הטענה")}
      {error && <Problem text={error} />}
      {value && <ParaView source={value.claimWords} />}
      {value && <AnswerList title="השלילה" answers={answers} board={board} resetKey={value.claim} />}
      <p className="tool-hint">כשטענה עם ∀ או ∃ נבחרת בלוח, הכפתור ״שלול״ כותב מתחתיה את כל הדרך, ואת המשפט במילים מכוסה.</p>
    </ToolPanel>
  );
}

import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import { Examples, Solution } from "../../steps/ui/Solution";
import type { Kind } from "../givens";
import { solveLetterProgression } from "../letters";

type Data = readonly [givens: string, asks: string, known: string, find: string];
const EXAMPLES: Record<Kind, readonly (readonly [string, ...Data])[]> = {
  arith: [
    ["שני איברים", "a_3=7b; a_8=22b", "a_20; S_10", "", ""],
    ["שני פרמטרים", "a_2=m; a_5=k", "S_6", "", ""],
    ["מוצאים את k", "a_1=2k; d=3k; S_10=310", "a_7", "", ""],
    ["עם סכום", "a_4=2b+1; S_4=5b-2; a_1+a_2=b", "", "", ""],
    ["מספר האיברים", "a_1=b; a_n=9b; S_n=25b", "", "b>0", "n"],
    ["מקום באותיות", "S_k=k^2; a_1=1", "a_{2k}", "k>1", ""],
  ],
  geo: [
    ["שני איברים", "a_2=6b; a_5=48b", "a_7; S_5", "", ""],
    ["איבר וסכום", "a_1=k; S_3=7k", "a_4", "", ""],
    ["מוצאים את k", "a_1=k-2; a_2=k+2; a_3=3k+6", "", "", ""],
    ["סכומי איברים", "a_1+a_3=5m; a_2+a_4=10m", "S_n", "", ""],
  ],
  inf: [
    ["סכום ואיבר", "S=4k; a_2=k", "a_5", "", ""],
    ["זוגיים", "S=3b; E=b", "", "", ""],
    ["המנה באותיות", "a_1=b; S=b^2/(b-1)", "", "b>1", ""],
  ],
};
const FIRST = (kind: Kind): Data => EXAMPLES[kind][0].slice(1) as unknown as Data;

/** Givens with up to four letters: everything in letters, or the letters themselves. */
export function LettersProgression({ board }: { board: ToolProps["board"] }) {
  const [kind, setKind] = useKept<Kind>("prog.letters.kind", "arith");
  const [all, setAll] = useKept<Record<Kind, Data>>("prog.letters.data", { arith: FIRST("arith"), geo: FIRST("geo"), inf: FIRST("inf") });
  const data = all[kind];
  const { value, error } = useMemo(() => attempt(() => solveLetterProgression(kind, ...data)), [kind, data]);
  const set = (i: number, v: string) => setAll({ ...all, [kind]: data.map((x, k) => (k === i ? v : x)) as unknown as Data });
  return (
    <>
      <Choice label="הסדרה" value={kind} onChange={setKind} options={[["arith", "חשבונית"], ["geo", "הנדסית"], ["inf", "הנדסית אינסופית"]]} />
      <Field label="הנתונים, עם ; ביניהם" value={data[0]} onChange={(v) => set(0, v)} width="100%" />
      <Field label="מה עוד לחשב (אפשר להשאיר ריק)" value={data[1]} onChange={(v) => set(1, v)} width="100%" />
      <div className="tool-row">
        <Field label="תנאים על האותיות" value={data[2]} onChange={(v) => set(2, v)} width={150} hint="למשל b>0" />
        <Field label="האותיות שמחפשים" value={data[3]} onChange={(v) => set(3, v)} width={120} />
      </div>
      <Examples<Data> list={EXAMPLES[kind]} use={(...next) => setAll({ ...all, [kind]: next })} />
      <p className="tool-hint">אפשר עד ארבע אותיות. עם שני נתונים מביעים את הסדרה באמצעות האותיות, ועם שלושה נתונים או יותר מוצאים גם אותן.</p>
      {error && <Problem text={error} />}
      {value && <Solution answer={value} board={board} />}
    </>
  );
}

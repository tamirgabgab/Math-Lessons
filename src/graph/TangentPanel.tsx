import { useEffect, useRef, useState } from "react";
import type { Point } from "../board/placement";
import { Choice } from "../draw/ui";
import { MathView } from "../math/MathView";
import { toast } from "../ui/dialogs";
import { ToolPanel } from "../ui/ToolPanel";
import type { DesmosItem } from "./list";
import type { GraphSeed } from "./seed";
import { boardLine, otherLine, tangentOn, tangentsOf, withoutTangent, type Seen } from "./tangent";

interface Props {
  read: () => { items: DesmosItem[]; view: Seen };
  change: (seed: GraphSeed) => void;
  /** Waits for a click on the graph. null: not any more. */
  pick: (done: ((at: Point) => void) | null) => void;
  onLine: (latex: string) => void;
  onClose: () => void;
}
type Kind = "tangent" | "normal";
const NAMES = { tangent: "משיק", normal: "נורמל" };

/** Tangents and normals of a graph: a click on the function puts one, and the point is dragged in the graph itself. */
export function TangentPanel({ read, change, pick, onLine, onClose }: Props) {
  const [list, setList] = useState(() => tangentsOf(read().items));
  const [kind, setKind] = useState<Kind>("tangent");
  const [waiting, setWaiting] = useState(false);
  const kindNow = useRef(kind);
  kindNow.current = kind;
  const safely = (run: () => void) => {
    try {
      run();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const apply = (seed: GraphSeed) => {
    change(seed);
    setList(tangentsOf(read().items));
  };
  const wait = () =>
    safely(() => {
      pick((at) => {
        setWaiting(false);
        safely(() => {
          const { items, view } = read();
          apply(tangentOn(items, view, at, kindNow.current === "normal"));
        });
      });
      setWaiting(true);
    });
  useEffect(() => {
    if (!list.length) wait();
    return () => pick(null);
    // only when the panel opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <ToolPanel title="משיק ונורמל בגרף" onClose={onClose} footer={<button className="btn primary" disabled={waiting} onClick={wait}>{waiting ? "מחכה ללחיצה על הגרף…" : `הוסף ${NAMES[kind]}`}</button>}>
      <Choice label="מה להוסיף" value={kind} onChange={setKind} options={[["tangent", NAMES.tangent], ["normal", NAMES.normal]]} />
      <p className="tool-hint">{waiting ? "לוחצים על הקו של הפונקציה, במקום שבו הישר צריך לגעת." : "את הנקודה גוררים בגרף, והישר זז איתה. הנקודה נעצרת בערכים עגולים של x."}</p>
      {list.map((t) => (
        <section key={t.n} className="tool-section graph-tangent">
          <h3>{t.normal ? NAMES.normal : NAMES.tangent} ל־<MathView latex={t.of} /></h3>
          <div className="tool-row">
            <button className="btn small" title="כותב בלוח את משוואת הישר, במקום שבו הנקודה עכשיו" onClick={() => safely(() => onLine(boardLine(read().items, t)))}>משוואה ללוח</button>
            <button className="btn small" onClick={() => safely(() => apply(otherLine(t)))}>{`החלף ל${t.normal ? NAMES.tangent : NAMES.normal}`}</button>
            <button className="btn small" onClick={() => safely(() => apply(withoutTangent(t)))}>מחק</button>
          </div>
        </section>
      ))}
    </ToolPanel>
  );
}

import { useEffect, useState } from "react";
import type { BoardActions } from "../../board/boardActions";
import { Choice } from "../../draw/ui";
import { StepList } from "../../linalg/ui/parts";
import { Rich } from "../../math/Rich";
import type { Way } from "../common";

/** The button "דרך אחרת" beside a solution: another way to the same answer, and which of the two is shorter here. */
export function OtherWay({ ways, board }: { ways: readonly Way[]; board: BoardActions }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  // another exercise starts closed
  useEffect(() => { setOpen(false); }, [ways]);
  if (!ways.length) return null;
  const way = ways.find((w) => w.title === title) ?? ways[0];
  return (
    <>
      <button className="btn small self-start" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "הסתר את הדרך האחרת" : "דרך אחרת"}</button>
      {open && (
        <section className="tool-section" aria-label="דרך אחרת">
          {ways.length > 1 && <Choice label="הדרך" value={way.title} onChange={setTitle} options={ways.map((w) => [w.title, w.title] as const)} />}
          <p className="tool-hint"><Rich text={way.compare} /></p>
          <StepList key={way.title} title={`דרך אחרת: ${way.title}`} steps={way.steps} board={board} explained />
        </section>
      )}
    </>
  );
}

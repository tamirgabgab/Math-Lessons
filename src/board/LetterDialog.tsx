import { useMemo, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { latexToSvg, svgToDataURL } from "../math/latexToSvg";
import { readLetter } from "../math/replaceLetter";
import { toast } from "../ui/dialogs";
import { Modal } from "../ui/Modal";
import { changeLetter, letterItems, lettersOf } from "./changeItems";

const Letter = ({ latex }: { latex: string }) => {
  const picture = useMemo(() => latexToSvg(latex, { fontSize: 20, color: "#1e1e1e" }), [latex]);
  return <img className="math-img" src={svgToDataURL(picture.svg)} width={picture.width} height={picture.height} alt={latex.replace("\\", "")} />;
};

/** One letter instead of another, in the selected items or in the whole page. */
export function LetterDialog({ api, onClose }: { api: ExcalidrawImperativeAPI; onClose: () => void }) {
  const { items, selected } = useMemo(() => letterItems(api), [api]);
  const letters = useMemo(() => lettersOf(items), [items]);
  const [from, setFrom] = useState(() => (letters.some((l) => l.letter === "x") ? "x" : (letters[0]?.letter ?? "")));
  const [typed, setTyped] = useState("");
  const to = readLetter(typed);
  const count = letters.find((l) => l.letter === from)?.count ?? 0;
  const already = to && to !== from ? letters.find((l) => l.letter === to) : undefined;
  const ready = Boolean(from && to && to !== from);

  const submit = () => {
    if (!ready) return;
    const n = changeLetter(api, new Set(items.map((el) => el.id)), from, to!);
    onClose();
    toast(n === 1 ? "האות הוחלפה בפריט אחד. Ctrl+Z מחזיר." : `האות הוחלפה ב-${n} פריטים. Ctrl+Z מחזיר.`);
  };

  const where = selected ? (items.length === 1 ? "בפריט המסומן" : `ב-${items.length} הפריטים המסומנים`) : "בכל העמוד";
  return (
    <Modal
      title="החלפת אות"
      onClose={onClose}
      className="letter-dialog"
      footer={letters.length > 0 && <><button className="btn primary" disabled={!ready} onClick={submit}>{already ? "החלף בכל זאת" : "החלף"}</button><button className="btn" onClick={onClose}>ביטול</button></>}
    >
      {letters.length === 0 ? (
        <p>אין {selected ? "בפריטים המסומנים" : "בעמוד הזה"} משוואות עם אותיות.</p>
      ) : (
        <>
          <p className="muted small">ההחלפה היא {where}: במשוואות ובנוסחאות שבתוך הפסקאות. מילים ושמות של פונקציות לא משתנים.</p>
          <div className="field">
            <span id="letter-from">האות להחלפה</span>
            <div className="letter-list" role="radiogroup" aria-labelledby="letter-from">
              {letters.map((l) => (
                <button key={l.letter} type="button" role="radio" aria-checked={l.letter === from} className={l.letter === from ? "on" : ""} aria-label={l.letter.replace("\\", "")} title={l.count === 1 ? "מופיעה פעם אחת" : `מופיעה ${l.count} פעמים`} onClick={() => setFrom(l.letter)}>
                  <Letter latex={l.letter} />
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            האות החדשה
            <input data-autofocus dir="ltr" value={typed} placeholder="t" spellCheck={false} autoComplete="off" onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } }} />
            <span className="muted small">אות אנגלית אחת, או שם של אות יוונית, למשל alpha</span>
          </label>
          <p role="status" className={already ? "letter-warning" : "muted small"}>
            {typed.trim() && !to ? "צריך אות אחת, למשל t או alpha." : already ? <>האות <Letter latex={to!} /> כבר מופיעה שם ({already.count === 1 ? "פעם אחת" : `${already.count} פעמים`}). אחרי ההחלפה אי אפשר יהיה להבדיל בין שתי האותיות.</> : count === 1 ? "תוחלף פעם אחת." : `יוחלפו ${count} הופעות.`}
          </p>
        </>
      )}
    </Modal>
  );
}

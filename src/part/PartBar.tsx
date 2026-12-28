import { useMemo, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { singleSelected } from "../board/sceneUtils";
import { boxOf } from "../board/units";
import { useBarPlace } from "../board/useBarPlace";
import { useBoardFocus, useEscape, useParts, type Spot } from "../board/useParts";
import { plainLatex } from "../math/insertEquation";
import { MathView } from "../math/MathView";
import { readParts, rowAt, withoutColors, write, type Range } from "../math/parts";
import { ParaView } from "../para/ParaView";
import { loadSetting, saveSetting } from "../settings";
import type { Outcome } from "../both/operate";
import { crosses, moved, movingOf, takenAt, type Moving } from "./across";
import { identitiesFor } from "./identities";
import { hasLetter, isName, nameIt } from "./name";
import { partBetween, partsAt, replaceWith, work, type Changed, type PartOp } from "./work";

const OPS: { id: PartOp; label: string; title: string }[] = [
  { id: "simplify", label: "פשט ופתח סוגריים", title: "כינוס איברים, צמצום ופתיחת סוגריים בחלק המסומן בלבד" },
  { id: "factor", label: "פרק לגורמים", title: "החלק המסומן נכתב כמכפלה" },
  { id: "common", label: "מכנה משותף", title: "סכום של שברים נכתב כשבר אחד" },
  { id: "square", label: "השלמה לריבוע", title: "ביטוי ריבועי נכתב כריבוע ועוד מספר" },
];

/** The next line. */
export interface PartLine {
  latex: string;
  /** What is new in it. */
  ranges: Range[];
  /** What to know about it. */
  notes?: string[];
}
const lineFrom = ({ latex, range, note }: Changed): PartLine => ({ latex, ranges: [range], notes: note ? [note] : [] });

interface Props {
  api: ExcalidrawImperativeAPI;
  id: string;
  /** What to know about the line that was just written. */
  notes?: string[];
  /** The profile of 4 units: only the identities of its program. */
  four?: boolean;
  /** Writes the next line. `range`: the part that was changed, in the equation itself. */
  onAdd: (el: ExcalidrawImageElement, range: Range, next: PartLine) => void;
  onClose: () => void;
}

/** What moves to the other side, and the line that it makes. */
interface Carry { latex: string; moving: Moving; next?: Outcome; error?: string; inHand?: boolean }
function carry(latex: string, moving: Moving | null): Carry | null {
  if (!moving) return null;
  try {
    return { latex, moving, next: moved(latex, moving) };
  } catch (e) {
    return { latex, moving, error: (e as Error).message };
  }
}

/** Work on one part of an equation: a click chooses it, and the next line has only this part changed. A drag over the relation sign moves it. */
export function PartBar({ api, id, notes, four, onAdd, onClose }: Props) {
  const bar = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [pick, setPick] = useState<{ latex: string; range: Range | null; spot: Spot; level: number } | null>(null);
  const [typed, setTyped] = useState("");
  const [carried, setHeld] = useState<Carry | null>(null);
  /** The part that was marked when the drag began. */
  const start = useRef<{ from: Spot; pick: typeof pick } | null>(null);
  const [colour, setColour] = useState(loadSetting("partColor"));
  const view = useParts(api, id, () => singleSelected(api)?.id === id && api.getAppState().activeTool.type === "selection", onClose);
  useEscape(onClose);
  useBoardFocus();
  useBarPlace(api, bar, () => (view ? boxOf([view.el]) : null));

  const latex = plainLatex(view?.el) ?? "";
  // Ctrl+Z may have brought another equation back
  const range = pick?.latex === latex ? pick.range : null;
  const held = carried?.latex === latex ? carried : null;
  const ops = useMemo(() => OPS.map((op) => ({ ...op, next: range && work(latex, range, op.id) })), [latex, range]);
  const identities = useMemo(() => (range ? identitiesFor(latex, range, four) : []), [latex, range, four]);
  const across = useMemo(() => range && carry(latex, movingOf(latex, range)), [latex, range]);
  const own = useMemo((): { next: PartLine | null; error?: string } => {
    if (!range || !typed.trim()) return { next: null };
    try {
      if (isName(typed) && !hasLetter(latex, typed.trim())) {
        const { left, ...named } = nameIt(latex, range, typed);
        return { next: { ...named, notes: left ? [`נשאר $${left}$ בשורה. ${/\\int/.test(latex) ? "באינטגרל מחליפים גם אותו ואת ה-d" : "כדי שתהיה משוואה באות אחת צריך להחליף גם אותו"}`] : [] } };
      }
      return { next: lineFrom(replaceWith(latex, range, typed)) };
    } catch (e) {
      return { next: null, error: (e as Error).message };
    }
  }, [latex, range, typed]);
  if (!view) return null;

  const click = (spot: Spot) => {
    setHeld(null);
    const steps = partsAt(readParts(latex), spot.path);
    const again = range && pick!.spot.path.join() === spot.path.join();
    const level = again ? (pick!.level + 1) % steps.length : 0;
    setPick({ latex, range: steps[level] ?? null, spot, level });
  };
  const drag = (from: Spot, to: Spot) => {
    if (start.current?.from !== from) start.current = { from, pick };
    if (crosses(latex, from.path, to.path)) {
      const was = start.current.pick;
      const moving = takenAt(latex, from.path, was?.latex === latex ? was.range : null, partsAt(readParts(latex), from.path));
      const now = carry(latex, moving);
      setHeld(now && { ...now, inHand: true });
      return setPick(moving ? was : { latex, range: null, spot: from, level: 0 });
    }
    setHeld(null);
    const between = partBetween(readParts(latex), from.path, to.path);
    if (between) setPick({ latex, range: between, spot: from, level: -1 });
  };
  const drop = () => { if (held?.next) move(held); else setHeld(held && { ...held, inHand: false }); };
  const move = ({ moving, next }: Carry) => (next ? onAdd(view.el, moving.range, { latex: next.next, ranges: [], notes: next.notes }) : undefined);
  const add = (next: PartLine) => onAdd(view.el, range!, next);
  const shown = held?.next ? { latex: held.next.next, notes: held.next.notes } : held ? null : own.next;
  const error = held?.error ? held.error : pick && !range ? "כאן אין ביטוי שאפשר לעבוד עליו. לוחצים על איבר, על סוגריים או על שבר" : typed.trim() && !range ? "קודם לוחצים על החלק במשוואה" : own.error;

  return (
    <>
      {view.layer([held ? view.boxOf(held.moving.range) : range && view.boxOf(range)], { onClick: click, onDrag: drag, onDrop: drop, carried: held?.inHand && <MathView latex={cut(latex, held.moving.range)} fontSize={17} /> })}
      <form ref={bar} className="context-bar substitute-bar" aria-label="פעולה על חלק" onSubmit={(e) => { e.preventDefault(); if (own.next) add(own.next); }}>
        <div className="row signs">
          {ops.map((op) => (
            <button key={op.id} type="button" disabled={!op.next} title={op.title} onMouseDown={(e) => e.preventDefault()} onClick={() => add(lineFrom(op.next!))}>{op.label}</button>
          ))}
          <button type="button" disabled={!across} title="החלק המסומן עובר לאגף השני, והשורה מחושבת. אפשר גם לגרור אותו מעבר לסימן השווה" onMouseDown={(e) => e.preventDefault()} onClick={() => (across!.next ? move(across!) : setHeld(across))}>העבר לאגף השני</button>
          <label className="end" title="החלק נצבע בשתי השורות, כדי לראות מה השתנה">
            <input type="checkbox" checked={colour} onChange={(e) => { setColour(e.target.checked); saveSetting("partColor", e.target.checked); field.current?.focus(); }} /> צבע את החלק
          </label>
        </div>
        {identities.length > 0 && !held && !typed.trim() && (
          <div className="identities" role="group" aria-label="זהויות שמתאימות לחלק">
            {identities.map((x) => (
              <button key={x.line.latex} type="button" title="לחיצה כותבת את השורה הבאה עם הזהות הזאת" onMouseDown={(e) => e.preventDefault()} onClick={() => add(x.line)}>
                <span>{x.title}</span>
                <MathView latex={x.formula} fontSize={13} />
                <span className="identity-result" dir="ltr"><MathView latex={x.result} fontSize={16} /></span>
              </button>
            ))}
          </div>
        )}
        <div className="row">
          <input ref={field} autoFocus dir="ltr" aria-label="ביטוי אחר או אות במקום החלק" placeholder="2(x+3) / t" value={typed} onChange={(e) => { setTyped(e.target.value); setHeld(null); }} />
          <button type="submit" disabled={!own.next}>הוסף שורה</button>
          <button type="button" onClick={onClose}>סיום</button>
        </div>
        {shown ? (
          <div className="substitute-line" dir="ltr"><MathView latex={shown.latex} fontSize={17} /></div>
        ) : (
          <p className="muted small">{error ? <ParaView source={error} fontSize={13} /> : range ? "בוחרים פעולה, או כותבים ביטוי ששווה לחלק המסומן, או אות אחת שתחליף אותו, למשל t" : "לחיצה בוחרת חלק, ועוד לחיצה באותו מקום מרחיבה. גרירה באותו אגף בוחרת כמה איברים, וגרירה מעבר לסימן השווה מעבירה אגף"}</p>
        )}
        {(shown?.notes ?? (pick ? [] : notes))?.map((n) => <p key={n} className="line-note small"><ParaView source={n} fontSize={13} /></p>)}
      </form>
    </>
  );
}

const cut = (latex: string, { path, from, to }: Range) => write(rowAt(readParts(withoutColors(latex)), path).slice(from, to));

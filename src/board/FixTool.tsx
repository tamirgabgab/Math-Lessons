import { useEffect, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { MathfieldElement } from "mathlive";
import { cleanLatex } from "../math/EquationEditor";
import { fixPart } from "../math/fixPart";
import { MathInput } from "../math/MathInput";
import { ladder, readParts, type Range } from "../math/parts";
import { focusNow } from "../writer/PageField";
import { texOf } from "./bond";
import { keepFocus } from "./overlay";
import { useBoardFocus, useEscape, useParts, type Spot } from "./useParts";

export interface At { clientX: number; clientY: number }

/** Another value for one part of an equation, in the line itself: a click takes a number, a letter or a sign, and another click on it takes more. */
export function FixTool({ api, id, at, onClose }: { api: ExcalidrawImperativeAPI; id: string; /** Where the click was that opened it. */ at?: At; onClose: () => void }) {
  const view = useParts(api, id, () => true, onClose);
  const [pick, setPick] = useState<{ spot: Spot; range: Range; level: number; was: string } | null>(null);
  const [wrong, setWrong] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const field = () => box.current?.querySelector<MathfieldElement>("math-field");
  /** What the field wrote before anything was typed. It's read from the field itself, whose events come late. */
  const before = useRef("");
  const isSame = () => !pick || !field() || cleanLatex(field()!) === before.current;
  const first = useRef(at);
  useEscape(onClose);
  useBoardFocus();

  const take = (spot: Spot) => {
    const formula = view!.item.formulas[spot.formula];
    const steps = ladder(readParts(formula), spot.path);
    const level = pick && pick.spot.path.join() === spot.path.join() && pick.spot.formula === spot.formula ? (pick.level + 1) % steps.length : 0;
    const was = texOf(formula, steps[level]);
    setPick({ spot, range: steps[level], level, was });
    setWrong(false);
  };
  /** False: what was typed can't be there. */
  const save = (): boolean => {
    if (!pick || !view || isSame()) return true;
    const next = fixPart(view.item.formulas[pick.spot.formula], pick.range, cleanLatex(field()!));
    if (next === null) return setWrong(true), false;
    view.item.change(api, pick.spot.formula, next);
    return true;
  };
  // the places of the parts are known only after the copy of the equation is drawn
  useEffect(() => {
    const spot = first.current && view?.spotAt(first.current);
    if (!spot) return;
    first.current = undefined;
    take(spot);
  });
  useEffect(() => {
    const mf = field();
    if (!mf) return;
    focusNow(mf);
    mf.executeCommand("selectAll");
    before.current = cleanLatex(mf);
  }, [pick]); // eslint-disable-line react-hooks/exhaustive-deps
  const latest = useRef(save);
  latest.current = save;
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Element && e.target.closest(".fix-part")) return;
      latest.current();
      onClose();
    };
    window.addEventListener("pointerdown", outside, true);
    return () => window.removeEventListener("pointerdown", outside, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!view) return null;

  const part = pick && view.boxOf(pick.range, pick.spot.formula);
  return (
    <div className="fix-part">
      {view.layer([part], {
        rangeOf: (spot) => ladder(readParts(view.item.formulas[spot.formula]), spot.path)[0],
        // what was typed is for the part that it was typed for
        onClick: (spot) => { if (isSame()) take(spot); else if (save()) onClose(); },
      })}
      {pick && part ? (
        <div ref={box} className={wrong ? "fix-field wrong" : "fix-field"} style={{ left: view.left + part.x + part.width / 2, top: view.top + part.y + part.height }}>
          <MathInput label="ערך אחר במקום החלק" value={pick.was} onChange={() => setWrong(false)} onEnter={() => save() && onClose()} />
          {wrong && <p role="alert">כאן חייב להיות משהו שאפשר לקרוא</p>}
        </div>
      ) : !at && (
        <div className="hand-bar wide" role="toolbar" aria-label="תיקון חלק" onMouseDown={keepFocus}>
          <span className="hint">לוחצים על מספר, על אות או על סימן וכותבים אחר במקומו. עוד לחיצה באותו מקום לוקחת חלק גדול יותר. בלי הכפתור: Alt ולחיצה</span>
          <span className="divider" />
          <button type="button" onClick={onClose}>סיום (Esc)</button>
        </div>
      )}
    </div>
  );
}

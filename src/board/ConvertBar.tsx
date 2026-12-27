import { useEffect } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { getMathData } from "../math/insertEquation";
import { convert, quantityIn, unitsFor } from "../units/convert";
import { unitText } from "../units/units";
import { LineBar } from "./LineBar";

export function convertTo(latex: string, typed: string): string {
  const quantity = quantityIn(latex);
  if (!quantity) throw new Error("אין כאן מספר עם יחידה.");
  return convert(quantity, typed);
}

/** 72 km/h to m/s: the unit is clicked or typed, and the way there goes under the line. */
export function ConvertBar({ api, id, onAdd, onClose }: { api: ExcalidrawImperativeAPI; id: string; onAdd: (el: ExcalidrawImageElement, typed: string) => void; onClose: () => void }) {
  const quantity = quantityIn(getMathData(api.getSceneElements().find((el) => el.id === id))?.latex ?? "");
  // the page may have changed under the bar
  useEffect(() => { if (!quantity) onClose(); });
  if (!quantity) return null;
  const units = unitsFor(quantity);
  return (
    <LineBar
      api={api}
      id={id}
      title="המרת יחידות"
      label="לאיזו יחידה"
      initial={units[0] ?? ""}
      offered
      placeholder="m/s"
      work={convertTo}
      show={(latex) => ({ latex })}
      hint={<>לוחצים על יחידה, או כותבים אחרת, למשל <bdi dir="ltr">m/s</bdi> או <bdi dir="ltr">kg*m^2</bdi></>}
      onAdd={(el, typed) => { onAdd(el, typed); onClose(); }}
      onClose={onClose}
    >
      {(type, typed) => units.length > 0 && (
        <div className="row signs" dir="ltr">
          {units.map((u) => <button key={u} type="button" aria-pressed={typed === u} onClick={() => type(u)}>{unitText(u).replace(/^u(?=.)/, "μ")}</button>)}
        </div>
      )}
    </LineBar>
  );
}

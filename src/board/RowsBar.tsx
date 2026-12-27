import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { afterRows, rowsIn } from "../linalg/rowOps";
import { plainLatex } from "../math/insertEquation";
import { LineBar } from "./LineBar";

/** R2-3R1 on a matrix: the next one is written beside it. */
export function RowsBar({ api, id, onAdd, onClose }: { api: ExcalidrawImperativeAPI; id: string; onAdd: (el: ExcalidrawImageElement, typed: string) => void; onClose: () => void }) {
  return (
    <LineBar
      api={api}
      id={id}
      title="פעולת שורה"
      label="הפעולה על השורות"
      initial=""
      placeholder="R2-3R1"
      // an operation that isn't finished yet
      work={(latex, typed) => (/[+\-−*·/,;(↔]\s*$|^\s*[Rr]?_?\d*\s*$/.test(typed) ? null : afterRows(latex, typed))}
      show={(done) => done}
      hint={<><bdi dir="ltr">R2-3R1</bdi>, <bdi dir="ltr">2R1</bdi>, <bdi dir="ltr">R1↔R2</bdi>. כמה פעולות בבת אחת: פסיק ביניהן</>}
      submit="הוסף מטריצה"
      onAdd={onAdd}
      onClose={onClose}
    >
      {(type, typed, el) => (
        <div className="row signs" dir="ltr">
          {Array.from({ length: rowsIn(plainLatex(el)!) }, (_, i) => `R${i + 1}`).map((row) => <button key={row} type="button" onClick={() => type(typed + row)}>{row}</button>)}
          <button type="button" title="החלפת שורות" aria-label="החלפת שורות" onClick={() => type(`${typed}↔`)}>↔</button>
        </div>
      )}
    </LineBar>
  );
}

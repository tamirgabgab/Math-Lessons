import { useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { tableOf } from "../values/values";
import { LineBar } from "./LineBar";

/** A list of x for the selected function, and the table that comes out of it. */
export function ValuesBar({ api, id, onAdd, onClose }: { api: ExcalidrawImperativeAPI; id: string; onAdd: (el: ExcalidrawImageElement, typed: string, empty: boolean) => void; onClose: () => void }) {
  const [empty, setEmpty] = useState(false);
  return (
    <LineBar
      api={api}
      id={id}
      title="טבלת ערכים"
      label="ערכי x, עם פסיקים ביניהם"
      initial="-2, -1, 0, 1, 2"
      offered
      placeholder="-2, -1, 0, 1, 2"
      submit="הוסף טבלה"
      work={tableOf}
      show={({ full, blank }) => ({ latex: empty ? blank : full })}
      hint="כותבים את ערכי x עם פסיקים ביניהם. אפשר גם 1/2,‏ √3 או 2π"
      onAdd={(el, typed) => onAdd(el, typed, empty)}
      onClose={onClose}
    >
      {() => (
        <div className="row signs" role="group" aria-label="איך להוסיף את הטבלה">
          <button type="button" aria-pressed={!empty} onClick={() => setEmpty(false)}>טבלה מלאה</button>
          <button type="button" aria-pressed={empty} onClick={() => setEmpty(true)}>ריקה, למילוי</button>
        </div>
      )}
    </LineBar>
  );
}

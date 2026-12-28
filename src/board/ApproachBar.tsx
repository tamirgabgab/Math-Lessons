import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { useState } from "react";
import { attempt } from "../draw/ui";
import { plainLatex } from "../math/insertEquation";
import { answersHidden } from "../settings";
import { firstXs, limitTable } from "../values/limitTable";
import { LineBar } from "./LineBar";

/** The x that come closer to the point of a limit, and the table that comes out of them. */
export function ApproachBar({ api, id, onAdd, onClose }: { api: ExcalidrawImperativeAPI; id: string; onAdd: (el: ExcalidrawImageElement, typed: string) => void; onClose: () => void }) {
  const [initial] = useState(() => attempt(() => firstXs(plainLatex(api.getSceneElements().find((el: ExcalidrawElement) => el.id === id)) ?? "")).value ?? "");
  return (
    <LineBar
      api={api}
      id={id}
      title="טבלת ערכים לגבול"
      label="ערכי x שמתקרבים, עם פסיקים ביניהם"
      initial={initial}
      placeholder={initial}
      submit="הוסף טבלה"
      work={limitTable}
      show={({ look }) => ({ latex: look(answersHidden()) })}
      hint="כותבים את הערכים שמתקרבים לנקודה, עם פסיקים ביניהם"
      onAdd={onAdd}
      onClose={onClose}
    />
  );
}

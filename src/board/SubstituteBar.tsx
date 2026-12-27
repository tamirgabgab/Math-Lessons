import { useMemo } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { plainLatex } from "../math/insertEquation";
import { readFormula, substitution } from "../substitute/substitute";
import { LineBar } from "./LineBar";

/** x=3 puts the number in the equation, and the calculation goes under it. */
export function SubstituteBar({ api, id, onAdd, onClose }: { api: ExcalidrawImperativeAPI; id: string; onAdd: (el: ExcalidrawImageElement, typed: string) => void; onClose: () => void }) {
  const formula = useMemo(() => {
    try {
      return readFormula(plainLatex(api.getSceneElements().find((el) => el.id === id)) ?? "");
    } catch {
      return null;
    }
  }, [api, id]);
  if (!formula) return null;
  const { letters, main } = formula;
  return (
    <LineBar
      api={api}
      id={id}
      title="הצבה"
      label="מה מציבים"
      initial={`${main}=`}
      placeholder={letters.length > 1 ? letters.slice(0, 2).map((x, i) => `${x}=${i + 2}`).join(", ") : `${main}=3`}
      work={(latex, typed) => (/=\s*$/.test(typed) ? null : substitution(latex, typed))}
      show={(latex) => ({ latex })}
      hint={letters.length > 1 ? `אפשר גם כמה אותיות יחד: ${letters.join(", ")}` : "מספר, שבר, √2, π או ביטוי כמו a+h"}
      onAdd={(el, typed) => { onAdd(el, typed); onClose(); }}
      onClose={onClose}
    />
  );
}

import { useEffect, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { scenePoint } from "../board/overlay";
import { colorable } from "../math/colorable";
import { svgToDataURL } from "../math/latexToSvg";
import { withoutColors } from "../math/parts";
import { functionIn, smallGraph } from "./small";

interface At { clientX: number; clientY: number }

/** The formula under the mouse. In a paragraph it's found on a copy of its picture, which has an id on every part. */
function formulaAt(el: ExcalidrawElement, at: { x: number; y: number }): string | null {
  const item = colorable(el);
  if (!item) return null;
  const formulas = item.formulas.map(withoutColors);
  if (formulas.length < 2 || !formulas.some(functionIn)) return formulas[0] ?? null;
  const { svg, width } = item.picture();
  const copy = document.createElement("div");
  copy.style.cssText = "position:fixed;left:0;top:0;visibility:hidden";
  copy.innerHTML = svg;
  document.body.append(copy);
  const scale = width / el.width;
  const [x, y] = [(at.x - el.x) * scale, (at.y - el.y) * scale];
  const frame = copy.firstElementChild!.getBoundingClientRect();
  const found = formulas.findIndex((_, i) => [...copy.querySelectorAll(`[id^="p${i}_"]`)].some((g) => {
    const b = g.getBoundingClientRect();
    return x > b.left - frame.left - 6 && x < b.right - frame.left + 6 && y > b.top - frame.top - 6 && y < b.bottom - frame.top + 6;
  }));
  copy.remove();
  return formulas[found] ?? null;
}

/** While Alt is held over a function, its graph is beside the mouse. */
export function SmallGraph({ api }: { api: ExcalidrawImperativeAPI }) {
  const [shown, setShown] = useState<{ url: string; width: number; height: number; at: At } | null>(null);
  useEffect(() => {
    let [mouse, over]: [At | null, string] = [null, ""];
    let timer = 0;
    const hide = () => { clearTimeout(timer); over = ""; setShown(null); };
    const show = () => {
      if (!mouse) return hide();
      const p = scenePoint(api, mouse);
      const el = [...api.getSceneElements()].reverse().find((x) => !x.angle && colorable(x) && p.x >= x.x && p.x <= x.x + x.width && p.y >= x.y && p.y <= x.y + x.height);
      const latex = el && formulaAt(el, p);
      if (latex === over) return;
      const graph = latex ? smallGraph(latex) : null;
      over = latex ?? "";
      setShown(graph && { url: svgToDataURL(graph.svg), width: graph.width, height: graph.height, at: mouse });
    };
    const move = (e: PointerEvent) => {
      mouse = e.target instanceof HTMLCanvasElement && e.target.closest(".canvas-wrap") && !e.buttons ? e : null;
      if (e.altKey) show();
      else if (over) hide();
    };
    const down = (e: KeyboardEvent) => {
      if (e.key !== "Alt") return hide(); // a shortcut
      clearTimeout(timer);
      if (!e.repeat) timer = window.setTimeout(show, 150);
    };
    const up = (e: KeyboardEvent) => {
      if (e.key !== "Alt") return;
      if (over) e.preventDefault(); // the browser would open its menu
      hide();
    };
    const off = new AbortController();
    const how = { capture: true, signal: off.signal };
    window.addEventListener("pointermove", move, how);
    window.addEventListener("keydown", down, how);
    window.addEventListener("keyup", up, how);
    for (const type of ["pointerdown", "blur", "wheel"]) window.addEventListener(type, hide, how);
    return () => {
      clearTimeout(timer);
      off.abort();
    };
  }, [api]);
  if (!shown) return null;
  const { at, width, height } = shown;
  const left = at.clientX + 20 + width > window.innerWidth ? at.clientX - width - 20 : at.clientX + 20;
  const top = at.clientY + 24 + height > window.innerHeight ? at.clientY - height - 24 : at.clientY + 24;
  return <img className="math-img small-graph" src={shown.url} alt="גרף קטן של הפונקציה" style={{ left, top, width, height }} />;
}

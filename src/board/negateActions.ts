import { newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { getMathData, plainLatex } from "../math/insertEquation";
import { negation } from "../negate/claim";
import { paraDefaults, renderPara } from "../para/insertParagraph";
import { answersHidden, loadSetting } from "../settings";
import { withPlace } from "./changeItems";
import { addFile, pictureElement } from "./svgElement";
import { column, put } from "./systemActions";
import { boxOf } from "./units";

/** The whole way to the negation of a claim under it, and under that the same thing in words, which waits under a "?". The lines begin at the same place, because the ">" of ∀ε>0 isn't a sign to meet at. One step of undo. */
export function negateUnder(api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement) {
  const { lines, words } = negation(plainLatex(el)!);
  const { fontSize, color, baseWidth, lead = 0 } = getMathData(el)!;
  const [scale, gap, covered] = [el.width / baseWidth, loadSetting("lineGap"), answersHidden()];
  const x = el.x + lead * scale;
  const more = column(api, lines.map((latex) => ({ latex, fontSize, color })), { y: el.y + el.height + gap, scale, x: () => x });
  const { y, height } = boxOf(more);
  const { rendered, data } = renderPara({ source: words, ...paraDefaults(), covered });
  const said = newElementWith(pictureElement(addFile(api, rendered.svg), rendered, data, { x, y: y + height + gap * 2 }), { locked: covered });
  const all = [...more, said];
  put(api, [...withPlace(api.getSceneElementsIncludingDeleted(), boxOf(all), gap), ...all], [more[more.length - 1].id]);
}

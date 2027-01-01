import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { isCovered } from "../board/svgElement";
import { getParaData, renderPara, upsertParagraph } from "../para/insertParagraph";
import { formulaSpans, mathFragments, parseParagraph } from "../para/parse";
import { parsePage } from "../writer/source";
import { getMathData, renderEquation, upsertEquation } from "./insertEquation";
import { withIds } from "./parts";

/** An equation, or a paragraph with equations, whose parts can be coloured on the board. */
export interface Colorable {
  /** The LaTeX of every equation in it. */
  formulas: string[];
  /** The same picture with ids: `p` + number of the formula + `_` + path of the part. */
  picture: () => { svg: string; width: number; height: number };
  /** Changes one equation on the board. */
  change: (api: ExcalidrawImperativeAPI, index: number, latex: string) => void;
}

const mark = (latex: string, index: number) => withIds(latex, `p${index}_`);

export function colorable(el: ExcalidrawElement | null | undefined): Colorable | null {
  const image = el as ExcalidrawImageElement;
  // what is clicked lies over the board and isn't turned
  if (!el || el.angle || isCovered(el)) return null;
  const math = getMathData(el);
  if (math)
    return {
      formulas: [math.latex],
      picture: () => renderEquation(math, "p0_").rendered,
      change: (api, _, latex) => upsertEquation(api, { ...math, latex }, image),
    };
  const para = getParaData(el);
  if (!para) return null;
  const spans = formulaSpans(para.source, Boolean(para.page));
  const formulas = spans.map((x) => para.source.slice(x.from, x.to).trim());
  const drawn = mathFragments(para.page ? parsePage(para.source) : parseParagraph(para.source));
  // the two ways to read the source have to agree on which formula is which
  if (!formulas.length || formulas.join("\n") !== drawn.join("\n")) return null;
  return {
    formulas,
    picture: () => renderPara(para, mark).rendered,
    change: (api, index, latex) => upsertParagraph(api, { ...para, source: para.source.slice(0, spans[index].from) + latex + para.source.slice(spans[index].to) }, image),
  };
}

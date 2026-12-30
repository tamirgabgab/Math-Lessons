import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import type { Box, Point } from "../board/placement";
import { coverPicture, PIXEL_SCALE, upsertSvg } from "../board/svgElement";
import { loadSetting } from "../settings";
import { parsePage, type PageLook } from "../writer/source";
import { wordsOf, type Span } from "./marker";
import { parseParagraph } from "./parse";
import { END, renderParagraph, WORD, wordBoxes, type Mention, type ParaRenderOptions } from "./renderParagraph";

export interface ParagraphValue {
  source: string;
  fontSize: number;
  color: string;
  /** Wrap width in board pixels. */
  width: number;
  /** It was written on the writing page, and opens there again. */
  page?: PageLook;
  /** An answer that is drawn as a box until it's clicked. */
  covered?: boolean;
}

export interface ParaData extends ParagraphValue {
  kind: "para";
  baseWidth: number;
  /** Where (1) is written in it, at scale 1. */
  refs?: Mention[];
}

/** What a new paragraph starts with. */
export const paraDefaults = (): Pick<ParagraphValue, "fontSize" | "color" | "width"> => ({ fontSize: loadSetting("paragraphSize"), color: loadSetting("paragraphColor"), width: loadSetting("paragraphWidth") });

export function getParaData(el: ExcalidrawElement | null | undefined): ParaData | null {
  const data = el?.customData as ParaData | undefined;
  return el?.type === "image" && data?.kind === "para" ? data : null;
}

export function isParaElement(el: ExcalidrawElement | null | undefined): el is ExcalidrawImageElement {
  return getParaData(el) !== null;
}

const readPara = (source: string, page?: PageLook) => (page ? parsePage(source) : parseParagraph(source));
const looksOf = ({ fontSize, color, width, page }: ParagraphValue): ParaRenderOptions => ({ fontSize, color, width, pixelScale: PIXEL_SCALE, align: page?.align, even: page !== undefined && page.even !== false });
/** Every word of a paragraph: where it is in the source, and in the picture at scale 1. */
export function wordPlaces(value: ParagraphValue): { word: Span; box: Box }[] {
  const words = wordsOf(value.source, Boolean(value.page));
  let [source, done] = ["", 0];
  for (const { from, to } of words) {
    source += value.source.slice(done, from) + WORD + value.source.slice(from, to) + END;
    done = to;
  }
  const boxes = wordBoxes(readPara(source + value.source.slice(done), value.page), looksOf(value));
  return words.map((word, i) => ({ word, box: boxes[i] }));
}

/** The picture of a paragraph, and what its element remembers. */
export function renderPara(value: ParagraphValue, mark?: ParaRenderOptions["mark"]) {
  const { source, fontSize, color, width, page, covered } = value;
  const rendered = renderParagraph(readPara(source, page), { ...looksOf(value), mark });
  const data: ParaData = { kind: "para", source, fontSize, color, width, ...(page ? { page } : {}), ...(covered ? { covered } : {}), baseWidth: rendered.width, ...(rendered.refs.length ? { refs: rendered.refs } : {}) };
  return { rendered: covered ? { ...rendered, svg: coverPicture(rendered.width, rendered.height) } : rendered, data };
}

export function upsertParagraph(api: ExcalidrawImperativeAPI, input: ParagraphValue, existing?: ExcalidrawImageElement, corner?: Point) {
  const { rendered, data } = renderPara(input);
  upsertSvg(api, rendered, data, existing, "right", { corner });
}

import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import type { Point } from "../board/placement";
import { PIXEL_SCALE, upsertSvg } from "../board/svgElement";
import { loadSetting } from "../settings";
import { parsePage, type PageLook } from "../writer/source";
import { parseParagraph } from "./parse";
import { renderParagraph, type Mention, type ParaRenderOptions } from "./renderParagraph";

export interface ParagraphValue {
  source: string;
  fontSize: number;
  color: string;
  /** Wrap width in board pixels. */
  width: number;
  /** It was written on the writing page, and opens there again. */
  page?: PageLook;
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

/** The picture of a paragraph, and what its element remembers. */
export function renderPara({ source, fontSize, color, width, page }: ParagraphValue, mark?: ParaRenderOptions["mark"]) {
  const rendered = renderParagraph(page ? parsePage(source) : parseParagraph(source), { mark, fontSize, color, width, pixelScale: PIXEL_SCALE, align: page?.align, even: page !== undefined && page.even !== false });
  const data: ParaData = { kind: "para", source, fontSize, color, width, ...(page ? { page } : {}), baseWidth: rendered.width, ...(rendered.refs.length ? { refs: rendered.refs } : {}) };
  return { rendered, data };
}

export function upsertParagraph(api: ExcalidrawImperativeAPI, input: ParagraphValue, existing?: ExcalidrawImageElement, corner?: Point) {
  const { rendered, data } = renderPara(input);
  upsertSvg(api, rendered, data, existing, "right", { corner });
}

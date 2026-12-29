import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { BinaryFileData, BinaryFiles, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { getMathData, redrawEquation, type EquationValue } from "../math/insertEquation";
import { lettersIn, replaceLetter } from "../math/replaceLetter";
import { getParaData, renderPara, type ParagraphValue } from "../para/insertParagraph";
import { formulaSpans } from "../para/parse";
import { loadSetting } from "../settings";
import type { Page } from "../storage/db";
import { getBraceData, redrawBrace } from "./braceActions";
import { withInk } from "./inkActions";
import type { Box } from "./placement";
import { beside, bottom, pushDown } from "./space";
import { redrawn, type FileStore } from "./svgElement";
import { boxOf, unitsOf } from "./units";

/** Changes of many equations and paragraphs at once: another letter, or the sizes and colours of the settings. */

type Scene = readonly ExcalidrawElement[];

/** The same scene with other equations and paragraphs. null from `math` or `para`: the item stays. */
function changed(store: FileStore, scene: Scene, change: { math?: (d: EquationValue) => EquationValue | null; para?: (d: ParagraphValue) => ParagraphValue | null }): Map<string, ExcalidrawElement> {
  const out = new Map<string, ExcalidrawElement>();
  for (const el of scene) {
    if (el.isDeleted) continue;
    const [math, para, brace] = [getMathData(el), getParaData(el), getBraceData(el)];
    if (brace && change.para) {
      const next = change.para({ source: brace.source, fontSize: brace.fontSize, color: brace.color, width: loadSetting("paragraphWidth") });
      if (next) out.set(el.id, redrawBrace(store, el as ExcalidrawImageElement, { source: next.source, fontSize: next.fontSize, color: next.color }));
    } else if (math && change.math) {
      const next = change.math(math);
      if (next) out.set(el.id, redrawEquation(store, el as ExcalidrawImageElement, next));
    } else if (para && change.para) {
      const next = change.para(para);
      if (!next) continue;
      const { rendered, data } = renderPara(next);
      out.set(el.id, redrawn(store, el as ExcalidrawImageElement, rendered, data, "right"));
    }
  }
  return out;
}

/** The scene with the items that changed. When one of them grew, what is under it moves down. */
export function withRoom(scene: Scene, changed: ReadonlyMap<string, ExcalidrawElement>): ExcalidrawElement[] {
  const next = withInk(scene, changed);
  const units = unitsOf(scene.filter((el) => !el.isDeleted));
  const items = [...units].map(([id, els]) => {
    const box = boxOf(els);
    const after = boxOf(els.map((el) => next.get(el.id) ?? el));
    return { id, box, grow: after.y + after.height - box.y - box.height };
  });
  return lowered(scene, units, pushDown(items), next);
}
/** The scene with an empty place for new lines: what is under it goes down, and only as much as it must. */
export function withPlace(scene: Scene, place: Box, gap: number): ExcalidrawElement[] {
  const units = unitsOf(scene.filter((el) => !el.isDeleted));
  const items = [...units].map(([id, els]) => ({ id, box: boxOf(els), grow: 0 }));
  // from the end of the line above the place: the next one may be closer to it than the gap
  const top = Math.min(...items.filter(({ box }) => box.y >= place.y - gap - 4 && beside(box, place)).map(({ box }) => box.y));
  return lowered(scene, units, pushDown([{ id: "", box: { ...place, y: Math.min(place.y, top), height: 0 }, grow: Math.max(0, bottom(place) + gap - top) }, ...items]));
}
function lowered(scene: Scene, units: ReturnType<typeof unitsOf>, down: ReadonlyMap<string, number>, next: ReadonlyMap<string, ExcalidrawElement> = new Map()): ExcalidrawElement[] {
  const home = new Map([...units].flatMap(([key, els]) => els.map((el) => [el.id, key] as const)));
  return scene.map((old) => {
    const el = next.get(old.id) ?? old;
    const dy = down.get(home.get(old.id) ?? "") ?? 0;
    return dy ? newElementWith(el, { y: el.y + dy }) : el;
  });
}

// ---------- a letter ----------

/** The LaTeX of every equation, and of every formula inside a paragraph. */
const formulasOf = (el: ExcalidrawElement): string[] => {
  const math = getMathData(el);
  if (math) return [math.latex];
  const para = getParaData(el) ?? getBraceData(el);
  return para ? formulaSpans(para.source, "page" in para && Boolean(para.page)).map((s) => para.source.slice(s.from, s.to)) : [];
};

/** What a change of a letter works on: the selected equations and paragraphs, or all those of the page. */
export function letterItems(api: ExcalidrawImperativeAPI): { items: ExcalidrawElement[]; selected: boolean } {
  const own = api.getSceneElements().filter((el) => getMathData(el) || getParaData(el) || getBraceData(el));
  const { selectedElementIds } = api.getAppState();
  const chosen = own.filter((el) => selectedElementIds[el.id]);
  return { items: chosen.length ? chosen : own, selected: chosen.length > 0 };
}

/** The letters of these items with how many times each one is there, the most common first. */
export function lettersOf(items: Scene): { letter: string; count: number }[] {
  const all = new Map<string, number>();
  for (const latex of items.flatMap(formulasOf)) {
    try {
      for (const [letter, n] of lettersIn(latex)) all.set(letter, (all.get(letter) ?? 0) + n);
    } catch {
      // not balanced: it stays as it is
    }
  }
  return [...all].map(([letter, count]) => ({ letter, count })).sort((a, b) => b.count - a.count);
}

const swapIn = (latex: string, from: string, to: string) => {
  try {
    return replaceLetter(latex, from, to);
  } catch {
    return latex;
  }
};

/** Puts one letter instead of another in these items, in one step of undo. Returns how many items changed. */
export function changeLetter(api: ExcalidrawImperativeAPI, ids: ReadonlySet<string>, from: string, to: string): number {
  const go = (latex: string) => swapIn(latex, from, to);
  const next = changed(api, api.getSceneElements().filter((el) => ids.has(el.id)), {
    math: (d) => {
      const out = { ...d, latex: go(d.latex), ...(d.mark ? { mark: go(d.mark) } : {}), ...(d.from ? { from: go(d.from) } : {}), ...(d.split ? { split: { ...d.split, of: go(d.split.of) } } : {}) };
      return out.latex === d.latex && out.mark === d.mark && out.from === d.from && out.split?.of === d.split?.of ? null : out;
    },
    para: (d) => {
      let source = d.source;
      for (const s of formulaSpans(d.source, Boolean(d.page)).reverse()) source = source.slice(0, s.from) + go(d.source.slice(s.from, s.to)) + source.slice(s.to);
      return source === d.source ? null : { ...d, source };
    },
  });
  if (next.size) {
    api.updateScene({ elements: api.getSceneElementsIncludingDeleted().map((el) => next.get(el.id) ?? el), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    api.addFiles([]); // draws the new pictures now, and not half a second later
  }
  return next.size;
}

// ---------- the settings on a lesson that is already written ----------

export type ApplyKey = "equationSize" | "equationColor" | "paragraphSize" | "paragraphColor" | "paragraphWidth" | "textFont" | "frameStyle" | "pageBackground";

/** How many items each setting would change. A setting that changes nothing isn't in the list. */
export function wouldChange(pages: readonly Page[]): Map<ApplyKey, number> {
  const out = new Map<ApplyKey, number>();
  const add = (key: ApplyKey, yes: boolean) => yes && out.set(key, (out.get(key) ?? 0) + 1);
  for (const page of pages) {
    add("pageBackground", (page.background ?? "squares") !== loadSetting("pageBackground"));
    for (const el of page.elements) {
      if (el.isDeleted) continue;
      const [math, para, brace] = [getMathData(el), getParaData(el), getBraceData(el)];
      if (brace) {
        add("paragraphSize", brace.fontSize !== loadSetting("paragraphSize"));
        add("paragraphColor", brace.color !== loadSetting("paragraphColor"));
        add("textFont", Boolean(brace.source.trim()));
      }
      if (math) {
        add("equationSize", math.fontSize !== loadSetting("equationSize"));
        add("equationColor", math.color !== loadSetting("equationColor"));
        add("frameStyle", Boolean(math.frame) && math.frame !== loadSetting("frameStyle"));
      }
      if (para) {
        add("paragraphSize", para.fontSize !== loadSetting("paragraphSize"));
        add("paragraphColor", para.color !== loadSetting("paragraphColor"));
        add("paragraphWidth", !para.page && para.width !== loadSetting("paragraphWidth"));
        add("textFont", true); // the picture doesn't say which font it was drawn with
      }
    }
  }
  return out;
}

/** The page by the settings that were chosen. When items grow, what is under them moves down. */
export function restyle(page: Page, keys: ReadonlySet<ApplyKey>, files: BinaryFiles): Page {
  const store: FileStore = { addFiles: (list: BinaryFileData[]) => list.forEach((f) => (files[f.id] = f)) };
  const has = (key: ApplyKey) => keys.has(key);
  const next = changed(store, page.elements, {
    math: (d) => {
      const out = { ...d, ...(has("equationSize") ? { fontSize: loadSetting("equationSize") } : {}), ...(has("equationColor") ? { color: loadSetting("equationColor") } : {}), ...(has("frameStyle") && d.frame ? { frame: loadSetting("frameStyle") } : {}) };
      return out.fontSize === d.fontSize && out.color === d.color && out.frame === d.frame ? null : out;
    },
    para: (d) => {
      const out = { ...d, ...(has("paragraphSize") ? { fontSize: loadSetting("paragraphSize") } : {}), ...(has("paragraphColor") ? { color: loadSetting("paragraphColor") } : {}), ...(has("paragraphWidth") && !d.page ? { width: loadSetting("paragraphWidth") } : {}) };
      return !has("textFont") && out.fontSize === d.fontSize && out.color === d.color && out.width === d.width ? null : out;
    },
  });
  const elements = withRoom(page.elements, next);
  const { background: before, ...rest } = page;
  const background = has("pageBackground") ? loadSetting("pageBackground") : before;
  return { ...rest, elements, ...(background && background !== "squares" ? { background } : {}) };
}

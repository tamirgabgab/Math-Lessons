import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { getMathData, redrawEquation } from "../math/insertEquation";
import { paint, readParts, write, type Range } from "../math/parts";
import { selectionKey, type Compared } from "../part/ChangesView";
import { changesBetween } from "../part/diff";
import { givenIn } from "../part/name";
import { checkAnswer, startsExercise } from "../substitute/solutions";
import { getParaData } from "../para/insertParagraph";
import { loadSetting } from "../settings";
import { isEditable } from "./boardItems";
import { isBrace } from "./braceActions";
import { closeGaps, nextLine, swapLines, type PageItem } from "./lines";
import { ensureVisible, isNote, selectItem, viewBox } from "./sceneUtils";
import { isCovered } from "./svgElement";
import { isDrawing, units as unitsOnPage } from "./tidyPage";
import { boxOf } from "./units";

type Units = Map<string, ExcalidrawElement[]>;

/** The equation or the paragraph of a unit, without its notes and what was drawn on it. One that is covered is no line to go to: its editor would show the answer. */
const lineOf = (els: readonly ExcalidrawElement[]): ExcalidrawImageElement | null => {
  const own = els.filter((el) => !isNote(el));
  return own.length === 1 && isEditable(own[0]) && !isCovered(own[0]) ? own[0] : null;
};
const pageOf = (api: ExcalidrawImperativeAPI) => {
  const units: Units = unitsOnPage(api);
  const items = [...units].map(([id, els]): PageItem => {
    const line = lineOf(els) !== null;
    return { id, box: boxOf(els), line, ink: !line && isDrawing(els), locked: els.some((el) => el.locked) };
  });
  return { units, items };
};
/** The units with something selected in them, from the top. */
const chosenOf = (api: ExcalidrawImperativeAPI, { units, items }: ReturnType<typeof pageOf>): PageItem[] => {
  const { selectedElementIds } = api.getAppState();
  return items.filter((x) => units.get(x.id)!.some((el) => selectedElementIds[el.id])).sort((a, b) => a.box.y - b.box.y);
};

/** Selects the next line. When nothing is selected it's the first or the last one on the screen. */
export function goToLine(api: ExcalidrawImperativeAPI, by: 1 | -1): void {
  const page = pageOf(api);
  const chosen = chosenOf(api, page);
  let next: string | null | undefined;
  if (chosen.length) next = nextLine(page.items, chosen[by > 0 ? chosen.length - 1 : 0].id, by);
  else {
    const view = viewBox(api);
    const lines = page.items.filter((x) => x.line).sort((a, b) => by * (a.box.y - b.box.y));
    next = (lines.find((x) => x.box.y + x.box.height > view.y && x.box.y < view.y + view.height) ?? lines[0])?.id;
  }
  if (!next) return;
  selectItem(api, page.units.get(next)!);
  ensureVisible(api, page.units.get(next)!);
}

/** Moves whole units up or down, and takes away others, in one step of undo. */
function shift(api: ExcalidrawImperativeAPI, units: Units, moves: ReadonlyMap<string, number>, gone: ReadonlySet<ExcalidrawElement> = new Set()) {
  const down = new Map([...moves].flatMap(([key, dy]) => units.get(key)!.map((el) => [el, dy] as const)));
  api.updateScene({
    elements: api.getSceneElementsIncludingDeleted().map((el) => (gone.has(el) ? newElementWith(el, { isDeleted: true }) : down.get(el) ? newElementWith(el, { y: el.y + down.get(el)! }) : el)),
    ...(gone.size ? { appState: { selectedElementIds: {}, selectedGroupIds: {} } } : {}),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}

/** The selected line changes places with the one beside it. Returns what to say when it can't. */
export function moveLine(api: ExcalidrawImperativeAPI, by: 1 | -1): string | null {
  const page = pageOf(api);
  const [one, more] = chosenOf(api, page);
  if (!one?.line || more) return "מסמנים קודם משוואה או פסקה אחת, ואז מזיזים אותה.";
  if (one.locked) return "השורה נעולה. לחיצה ימנית עליה משחררת אותה.";
  const moves = swapLines(page.items, one.id, by);
  if (!moves) return by > 0 ? "זו השורה האחרונה בטור." : "זו השורה הראשונה בטור.";
  shift(api, page.units, moves);
  ensureVisible(api, api.getSceneElements().filter((el) => page.units.get(one.id)!.some((x) => x.id === el.id)));
  return null;
}

/** Deletes the selected equations and paragraphs, and what is under them comes up. false: the board deletes as usual. */
export function deleteLines(api: ExcalidrawImperativeAPI): boolean {
  const { selectedElementIds, editingGroupId } = api.getAppState();
  if (!loadSetting("closeGaps") || editingGroupId) return false;
  const page = pageOf(api);
  const chosen = chosenOf(api, page);
  if (!chosen.length || chosen.some((x) => !x.line || x.locked || !selectedElementIds[lineOf(page.units.get(x.id)!)!.id])) return false;
  const gone = new Set([...chosen.flatMap((x) => page.units.get(x.id)!), ...api.getSceneElements().filter((el) => isBrace(el) && selectedElementIds[el.id])]);
  // an arrow that is tied to a line has to be let go, and the board knows how
  const ids = new Set([...gone].map((el) => el.id));
  if ([...gone].some((el) => el.boundElements?.some((x) => !ids.has(x.id)))) return false;
  shift(api, page.units, new Map([...closeGaps(page.items, new Set(chosen.map((x) => x.id)))].map(([id, up]) => [id, -up])), gone);
  return true;
}

/** The LaTeX of the equations above an item in its column, the nearest first, up to a paragraph that `ends` them. */
function* equationsAbove({ units, items }: ReturnType<typeof pageOf>, id: string, ends?: (source: string) => boolean) {
  const own = [...units].find(([, els]) => els.some((el) => el.id === id))?.[0];
  for (let above = own && nextLine(items, own, -1); above; above = nextLine(items, above, -1)) {
    const line = lineOf(units.get(above)!);
    const math = getMathData(line);
    if (math) yield math.latex;
    else if (ends?.(getParaData(line)?.source ?? "")) return;
  }
}
/** The equation that a new one goes on from, or the one above an equation that is changed. */
export function equationAbove(api: ExcalidrawImperativeAPI, existing?: string): string | null {
  const page = pageOf(api);
  if (existing) return equationsAbove(page, existing).next().value ?? null;
  const chosen = chosenOf(api, page);
  return chosen.length === 1 ? (getMathData(lineOf(page.units.get(chosen[0].id)!))?.latex ?? null) : null;
}
/** What a letter stands for, t = x², in the nearest line above that says it. */
export function givenAbove(api: ExcalidrawImperativeAPI, id: string): ReturnType<typeof givenIn> {
  for (const latex of equationsAbove(pageOf(api), id)) {
    const given = givenIn(latex);
    if (given) return given;
  }
  return null;
}

/** Every solution of an answer put in the equation it came from: the first of the lines above it, or `equation`. null: there is nothing to check. */
export const solutionLines = (api: ExcalidrawImperativeAPI, el: ExcalidrawElement, equation?: ExcalidrawElement): string[] | null =>
  checkAnswer(getMathData(el)?.latex ?? "", equation ? [getMathData(equation)?.latex ?? ""] : equationsAbove(pageOf(api), el.id, startsExercise));

/** What changed between the two selected equations, or between the selected one and the one above it. A string says why there is nothing to show. */
export function compareLines(api: ExcalidrawImperativeAPI): Compared | string {
  const page = pageOf(api);
  const mathOf = (id: string) => { const el = lineOf(page.units.get(id)!); return el && !el.angle && getMathData(el) ? el : null; }; // the marks can't be put on a line that is turned
  const chosen = chosenOf(api, page);
  const lines = chosen.map((x) => mathOf(x.id));
  if (!lines.length || lines.length > 2 || lines.some((x) => !x)) return "מסמנים שתי משוואות, או משוואה אחת שמשווים לזו שמעליה.";
  if (lines.length === 1) {
    let above = nextLine(page.items, chosen[0].id, -1);
    while (above && !mathOf(above)) above = nextLine(page.items, above, -1);
    if (!above) return "אין משוואה מעל המשוואה המסומנת.";
    lines.unshift(mathOf(above));
  }
  const [a, b] = lines as ExcalidrawImageElement[];
  try {
    const { from, to } = changesBetween(getMathData(a)!.latex, getMathData(b)!.latex);
    if (!from.length && !to.length) return "שתי השורות זהות.";
    return { lines: [{ id: a.id, latex: getMathData(a)!.latex, marks: from }, { id: b.id, latex: getMathData(b)!.latex, marks: to }], selected: selectionKey(api) };
  } catch {
    return "לא הצלחתי לקרוא את אחת השורות.";
  }
}

/** The equation with these parts in a colour. */
export const painted = (latex: string, marks: readonly Range[], color: string) => write(marks.reduce((root, m) => paint(root, m, color), readParts(latex)));

/** What changed stays coloured, in one step of undo. */
export function keepChanges(api: ExcalidrawImperativeAPI, { lines }: Compared, color: string) {
  const marks = new Map(lines.map((x) => [x.id, x.marks]));
  api.updateScene({
    elements: api.getSceneElementsIncludingDeleted().map((el) => {
      const math = getMathData(el);
      return math && marks.get(el.id)?.length ? redrawEquation(api, el as ExcalidrawImageElement, { ...math, latex: painted(math.latex, marks.get(el.id)!, color) }) : el;
    }),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  api.addFiles([]); // draws the new pictures now, and not half a second later
}

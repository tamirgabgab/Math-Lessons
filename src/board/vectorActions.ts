import { convertToExcalidrawElements, FONT_FAMILY, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { equationDefaults } from "../math/insertEquation";
import { loadSetting } from "../settings";
import { partsOf, type VectorSpec } from "../vectors/components";
import { nextName, resultant, type Arrow } from "../vectors/resultant";
import { withPlace } from "./changeItems";
import { around } from "./ink";
import { isInk, lineOf } from "./inkActions";
import { textPlace } from "./labels";
import type { Point } from "./placement";
import { isNote } from "./sceneUtils";
import { column, put } from "./systemActions";
import { boxOf } from "./units";

/**
 * An arrow that was drawn, with its components. The arrow remembers what was typed for it (`vector` in its data), and what is
 * drawn for it is a group with it, like the names of a shape: `label.at` is "vector".
 */

const PART = "vector";
const RESULT = "#e03131";
const GUIDE = "#868e96";

export const vectorOf = (el: ExcalidrawElement | undefined): (VectorSpec & { sum?: true }) | null => el?.customData?.vector ?? null;
/** A straight arrow that was drawn by hand. */
export const isArrow = (el: ExcalidrawElement): boolean => el.type === "arrow" && !el.locked && el.points.length === 2 && !el.customData?.label && (!isNote(el) || isInk(el)) && !el.customData?.kind;
/** The arrows, when nothing else is selected with them. */
export const arrowsIn = (items: readonly ExcalidrawElement[]): ExcalidrawElement[] | null => {
  const own = items.filter((el) => !isNote(el) || isInk(el));
  return own.length > 1 && own.every(isArrow) && own.filter((el) => !vectorOf(el)?.sum).length > 1 ? own : null;
};
/** What the fields start with. */
export function specFor(api: ExcalidrawImperativeAPI, el: ExcalidrawElement | undefined): VectorSpec {
  const names = api.getSceneElements().flatMap((x) => vectorOf(x)?.name ?? []);
  return vectorOf(el) ?? { name: nextName(names), size: "", angle: "", from: "x", tilt: "" };
}

type Skeletons = Parameters<typeof convertToExcalidrawElements>[0];
const partsIn = (scene: readonly ExcalidrawElement[], el: ExcalidrawElement) => scene.filter((x) => !x.isDeleted && x.customData?.label?.at === PART && el.groupIds.length > 0 && x.groupIds[0] === el.groupIds[0]);

/** The arrow as it is now, and what is drawn for it. `move`: another place for it, when all are drawn in one scale. */
function dressed(scene: readonly ExcalidrawElement[], el: ExcalidrawElement, spec: VectorSpec & { sum?: true }, move?: { tail: Point; tip: Point }, bare = false): { arrow: ExcalidrawElement; parts: ExcalidrawElement[]; old: ExcalidrawElement[] } {
  const [from, to] = lineOf(el);
  const [tail, end] = move ? [move.tail, move.tip] : [from, to];
  const { tip, arrows, guides, arc, texts } = partsOf(spec, tail, end, bare);
  const path = (line: readonly Point[], more: object) => ({ ...around(line), x: line[0].x, y: line[0].y, points: line.map((p) => [p.x - line[0].x, p.y - line[0].y]), strokeColor: el.strokeColor, strokeWidth: 1.5, roughness: 0, ...more });
  const made = convertToExcalidrawElements([
    ...guides.map((g) => path(g, { type: "line", strokeColor: GUIDE, strokeStyle: "dotted" })),
    ...arrows.map((a) => path(a, { type: "arrow", strokeStyle: "dashed", strokeWidth: el.strokeWidth, endArrowhead: "arrow" })),
    ...(arc ? [path(arc, { type: "line" })] : []),
    ...texts.map(({ text }) => ({ type: "text", x: 0, y: 0, text, fontSize: 22, fontFamily: FONT_FAMILY.Helvetica, strokeColor: el.strokeColor })),
  ] as unknown as Skeletons);
  const old = partsIn(scene, el);
  // the names of the arrow may already be a group with it
  const labels = el.groupIds.length > 0 && scene.some((x) => !x.isDeleted && x.customData?.label && x.groupIds[0] === el.groupIds[0]);
  const groupIds = labels ? el.groupIds : [crypto.randomUUID(), ...el.groupIds];
  const customData = { note: true, ...(isInk(el) ? { ink: true } : {}), label: { at: PART, text: "" } };
  const first = made.length - texts.length;
  const parts = made.map((x, i) => ({ ...x, ...(i >= first ? textPlace({ ...texts[i - first], key: PART, kind: "side", dot: texts[i - first].from }, x.width, x.height) : {}), groupIds, customData, index: null }) as ExcalidrawElement);
  const line = [tail, tip];
  const arrow = newElementWith(el, { ...around(line), x: tail.x, y: tail.y, angle: 0, points: [[0, 0], [tip.x - tail.x, tip.y - tail.y]], groupIds, customData: { ...el.customData, vector: spec } } as object);
  return { arrow, parts, old };
}
/** The scene after these arrows were drawn again. */
function swapped(scene: readonly ExcalidrawElement[], next: readonly ReturnType<typeof dressed>[]): ExcalidrawElement[] {
  const gone = new Set(next.flatMap((n) => n.old.map((el) => el.id)));
  const arrows = new Map(next.map((n) => [n.arrow.id, n]));
  return scene.flatMap((el) => {
    if (gone.has(el.id)) return [newElementWith(el, { isDeleted: true })];
    const own = arrows.get(el.id);
    return own ? [own.arrow, ...own.parts] : [el];
  });
}

/** Draws the components of an arrow, instead of those that it had. Throws a message about what was typed. */
export function resolveArrow(api: ExcalidrawImperativeAPI, el: ExcalidrawElement, spec: VectorSpec) {
  const scene = api.getSceneElementsIncludingDeleted();
  put(api, swapped(scene, [dressed(scene, el, spec)]), [el.id]);
}
/** Only the arrow stays, with the names that were given to it. */
export function clearArrow(api: ExcalidrawImperativeAPI, el: ExcalidrawElement) {
  const scene = api.getSceneElementsIncludingDeleted();
  const old = partsIn(scene, el);
  const named = scene.some((x) => !x.isDeleted && x.customData?.label && !old.includes(x) && x.groupIds[0] === el.groupIds[0]);
  const { vector: _, ...data } = el.customData ?? {};
  const arrow = newElementWith(el, { groupIds: old.length && !named ? el.groupIds.slice(1) : el.groupIds, customData: Object.keys(data).length ? data : undefined });
  put(api, swapped(scene, [{ arrow, parts: [], old }]), [el.id]);
}

/** The sum of the arrows, instead of one that was already there. When all the sizes are known, also the way to it, under the drawing. Says whether it was calculated. */
export function addResultant(api: ExcalidrawImperativeAPI, all: readonly ExcalidrawElement[]): boolean {
  const scene = api.getSceneElementsIncludingDeleted();
  const [arrows, before] = [all.filter((el) => !vectorOf(el)?.sum), all.filter((el) => vectorOf(el)?.sum)];
  const sum = resultant(arrows.map((el): Arrow => { const [tail, tip] = lineOf(el); return { tail, tip, spec: vectorOf(el) ?? undefined }; }));
  const next = sum.tips ? arrows.map((el, i) => dressed(scene, el, vectorOf(el)!, { tail: sum.tail, tip: sum.tips![i] })) : [];
  const [plain] = convertToExcalidrawElements([{ type: "arrow", x: sum.tail.x, y: sum.tail.y, points: [[0, 0], [sum.tip.x - sum.tail.x, sum.tip.y - sum.tail.y]], strokeColor: RESULT, strokeWidth: Math.max(...arrows.map((el) => el.strokeWidth)) + 1, roughness: 0, endArrowhead: "arrow" }] as unknown as Skeletons);
  // on a photo the sum goes with it, like the arrows
  const host = arrows.every(isInk) && arrows.every((el) => el.groupIds.at(-1) === arrows[0].groupIds.at(-1)) && arrows[0].groupIds.at(-1);
  const result = dressed(scene, host ? newElementWith(plain, { groupIds: [host], customData: { note: true, ink: true } }) : plain, { ...sum.spec, sum: true }, sum, true);
  const gone = new Set(before.flatMap((el) => [el.id, ...partsIn(scene, el).map((x) => x.id)]));
  const drawn = [...swapped(scene.map((el) => (gone.has(el.id) ? newElementWith(el, { isDeleted: true }) : el)), next), result.arrow, ...result.parts];
  const gap = loadSetting("lineGap");
  const under = boxOf([...(next.length ? next.flatMap((n) => [n.arrow, ...n.parts]) : arrows), result.arrow, ...result.parts]);
  const lines = column(api, sum.lines.map((latex) => ({ latex, ...equationDefaults() })), { y: under.y + under.height + gap * 2, scale: 1, x: () => under.x });
  put(api, lines.length ? [...withPlace(drawn, boxOf(lines), gap), ...lines] : drawn, lines.length ? lines.map((el) => el.id) : [result.arrow.id]);
  return lines.length > 0;
}

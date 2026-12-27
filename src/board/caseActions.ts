import { newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { casesOf, joinCases } from "../cases/cases";
import { columnsOf, type Columns } from "../cases/columns";
import { getMathData, plainLatex, redrawEquation } from "../math/insertEquation";
import { loadSetting } from "../settings";
import { withPlace, withRoom } from "./changeItems";
import { column, put } from "./systemActions";
import { boxOf, unitsOf } from "./units";

/** An equation that is divided into cases side by side, and one line with all their answers. Each is one step of undo. */

/** Room for the lines that will be written in a column, beside its first one. */
const ROOM = 280;
const BETWEEN = 40;

const casesHere = (api: ExcalidrawImperativeAPI, id: string): Columns | null => {
  const all = api.getSceneElements();
  // most lessons have none
  if (!all.some((el) => getMathData(el)?.case)) return null;
  return columnsOf(all.flatMap((el) => { const math = getMathData(el); return math ? [{ id: el.id, ...boxOf([el]), mark: math.case }] : []; }), id);
};
/** The cases that this line can be joined with. */
export const canJoin = (api: ExcalidrawImperativeAPI, el: ExcalidrawElement): boolean => casesHere(api, el.id) !== null;

export function splitCases(api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement) {
  const math = getMathData(el)!;
  const cases = casesOf(math.latex)!;
  const [gap, scale, of] = [loadSetting("lineGap"), el.width / math.baseWidth, crypto.randomUUID()];
  let x = el.x + (math.lead ?? 0) * scale;
  const columns = cases.map(({ when, line }, n) => {
    const style = { fontSize: math.fontSize, color: math.color };
    const made = column(api, [
      ...(when === null ? [] : [{ ...style, latex: `${when}:`, case: { of, n, when: true as const } }]),
      { ...style, latex: line, ...(when === null ? { case: { of, n } } : {}) },
    ], { y: el.y + el.height + gap, scale, x: () => x });
    x += Math.max(ROOM, boxOf(made).width * 1.5) + BETWEEN;
    return made;
  });
  const made = columns.flat();
  const all = boxOf(made);
  let scene: readonly ExcalidrawElement[] = api.getSceneElementsIncludingDeleted();
  // inside a case: the ones after it make room, and only then what is under it goes down
  const outer = casesHere(api, el.id);
  const after = outer?.columns.slice(outer.at + 1) ?? [];
  const by = after.length ? x - after[0].head.x : 0;
  if (by > 0) {
    const ids = new Set(after.flatMap((c) => c.lines.map((l) => l.id)));
    const right = new Set([...unitsOf(scene.filter((e) => !e.isDeleted)).values()].filter((els) => els.some((e) => ids.has(e.id))).flat().map((e) => e.id));
    scene = scene.map((e) => (right.has(e.id) ? newElementWith(e, { x: e.x + by }) : e));
  }
  put(api, [...withPlace(scene, all, gap), ...made], [columns[0].at(-1)!.id]);
}

/** All the answers in one line under the cases. Says what was left out, and throws when a case isn't finished. */
export function uniteCases(api: ExcalidrawImperativeAPI, el: ExcalidrawElement): string | null {
  const { of, columns, end } = casesHere(api, el.id)!;
  const scene = api.getSceneElements();
  const find = (id: string) => scene.find((x) => x.id === id) as ExcalidrawImageElement;
  const name = (i: number) => `במקרה ${i + 1} (משמאל)`;
  const divided = columns.findIndex((c) => c.open);
  if (divided >= 0) throw new Error(`${name(divided)} יש עוד פיצול. קודם מאחדים אותו, ואז את כולם.`);
  if (columns.length < 2) throw new Error("נשאר כאן רק מקרה אחד, ואין מה לאחד.");
  const latex = columns.map(({ lines, head }) => ({ when: head.mark!.when ? plainLatex(find(head.id))!.replace(/:\s*$/, "") : null, last: plainLatex(find(lines.reduce((a, b) => (b.y + b.height > a.y + a.height ? b : a)).id))! }));
  const out = joinCases(latex);
  if ("open" in out) throw new Error(`${name(out.open)} עוד אין תשובה. השורה האחרונה בכל טור צריכה להיות למשל x=4, או "אין פתרון".`);
  const old = end && find(end.id);
  if (old) {
    const next = redrawEquation(api, old, { ...getMathData(old)!, latex: out.line });
    put(api, withRoom(api.getSceneElementsIncludingDeleted(), new Map([[old.id, next]])), [old.id]);
  } else {
    const first = find(columns[0].head.id);
    const { fontSize, color, baseWidth } = getMathData(first)!;
    const all = boxOf(columns.flatMap((c) => c.lines.map((l) => find(l.id))));
    const made = column(api, [{ latex: out.line, fontSize, color, case: { of, n: 0, end: true } }], { y: all.y + all.height + loadSetting("lineGap"), scale: first.width / baseWidth, x: () => first.x });
    put(api, [...withPlace(api.getSceneElementsIncludingDeleted(), boxOf(made), loadSetting("lineGap")), ...made], [made[0].id]);
  }
  return out.dropped.length ? `לא נכנס לתשובה, כי לא מתאים לתנאי של המקרה: ${out.dropped.map((d) => d.answer).join(", ")}` : null;
}

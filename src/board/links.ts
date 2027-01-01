/** Links from an item to a page of the lesson, and where "עמוד 3" is written. Pure: works on the stored elements. */

import type { Mention } from "../para/renderParagraph";
import type { Box } from "./placement";

/** Kept in `goto` of the item's customData. A page is known by its id, so the link is right after pages are moved. */
export interface Goto {
  page: string;
  /** An item of that page. When it's gone the link still leads to the page. */
  item?: string;
}
interface WithData { customData?: Record<string, unknown> }

export function gotoOf(el: WithData | null | undefined): Goto | null {
  const to = el?.customData?.goto as Goto | undefined;
  return typeof to?.page === "string" ? to : null;
}

/** An item that is drawn again gets new data, and its link stays, and what its parts are connected to (`bond.ts`). */
export function keepGoto<T extends object>(old: WithData | null | undefined, data: T): T {
  const to = gotoOf(old);
  const bonds = old?.customData?.bonds;
  return { ...data, ...(to ? { goto: to } : {}), ...(bonds ? { bonds } : {}) };
}

/** The same data with a link, or without one. */
export function withGoto(data: Record<string, unknown> | undefined, to: Goto | null): Record<string, unknown> | undefined {
  const { goto: _, ...rest } = data ?? {};
  if (to) return { ...rest, goto: to };
  return Object.keys(rest).length ? rest : undefined;
}

/** Pages that were copied get new ids. A link between two of them leads to the copy, and a link to another page stays. */
export function relinked<T extends WithData>(elements: readonly T[], ids: ReadonlyMap<string, string>): readonly T[] {
  if (!elements.some((el) => ids.has(gotoOf(el)?.page ?? ""))) return elements;
  return elements.map((el) => {
    const to = gotoOf(el);
    const page = to && ids.get(to.page);
    return page ? { ...el, customData: { ...el.customData, goto: { ...to, page } } } : el;
  });
}

/** Items that moved to another page and have new ids there (`items`): a link to one of them leads there. */
export function followed<T extends WithData>(elements: readonly T[], items: ReadonlyMap<string, string>, from: string, to: string): readonly T[] {
  const moved = (el: T): Goto | null => { const at = gotoOf(el); const item = at?.page === from && items.get(at.item ?? ""); return item ? { page: to, item } : null; };
  if (!elements.some(moved)) return elements;
  return elements.map((el) => { const at = moved(el); return at ? { ...el, customData: { ...el.customData, goto: at } } : el; });
}

/** Every "עמוד 3" and (1) that is written in a paragraph, with its place on the board. */
export function refsOn(el: Box & WithData & { angle: number }): { n: number; page?: true; box: Box }[] {
  const { refs = [], baseWidth } = (el.customData ?? {}) as { refs?: Mention[]; baseWidth: number };
  const k = el.width / baseWidth;
  return el.angle ? [] : refs.map(({ n, page, x, y, width, height }) => ({ n, page, box: { x: el.x + x * k, y: el.y + y * k, width: width * k, height: height * k } }));
}

/** Every "עמוד 3" in a text, also "בעמוד 3" and "עמ' 3". A page of a book isn't one of ours. */
export const pageMentions = (text: string): { n: number; from: number; to: number }[] =>
  [...text.matchAll(/(?<![א-ת])([ובלמהשכ]{0,2})(עמוד|עמ['׳]) ?(\d{1,2})(?![\d]|[.,:]\d)(?! (?:ב|של ה)(?:ספר|חוברת|שאלון|מחברת))/g)].map((m) => ({ n: Number(m[3]), from: m.index + m[1].length, to: m.index + m[0].length }));

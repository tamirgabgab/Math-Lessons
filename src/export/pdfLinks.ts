import { numberedIn } from "../board/numbers";
import { gotoOf, refsOn, type Goto } from "../board/links";
import type { Box } from "../board/placement";
import type { PdfPart } from "./pdfLayout";

/** The links of a lesson, from places on the board to places on the sheets of the PDF. Pure. */

type El = Box & { id: string; angle: number; isDeleted?: boolean; customData?: Record<string, unknown> };
/** A page of the lesson, and where it is in the PDF. `sheet`: the number of its first sheet. A page that is empty has none. */
export interface PlacedPage { id: string; elements: readonly El[]; at?: { sheet: number; box: Box; parts: readonly PdfPart[] } }
/** In millimetres. `top`: how far down the other sheet the reader opens. */
export interface PdfLink extends Box { sheet: number; to: number; top: number }

/** Above the item that a link leads to. */
const ROOM = 8;

/** `whole`: what belongs to an element, such as the rest of its figure. */
export function linksOf(pages: readonly PlacedPage[], whole: (page: PlacedPage, el: El) => Box): PdfLink[] {
  const place = ({ page: id, item }: Goto): Pick<PdfLink, "to" | "top"> | null => {
    const page = pages.find((p) => p.id === id);
    if (!page?.at) return null;
    const { sheet, box, parts } = page.at;
    const el = page.elements.find((x) => x.id === item && !x.isDeleted);
    if (!el) return { to: sheet, top: 0 };
    const y = whole(page, el).y - box.y;
    const i = Math.max(0, parts.findIndex((p) => y < p.to));
    const { from, to, height, y: top } = parts[i];
    return { to: sheet + i, top: Math.max(0, top + ((y - from) * height) / (to - from) - ROOM) };
  };
  return pages.flatMap((page, n) => {
    if (!page.at) return [];
    const numbers = numberedIn(pages, n);
    const { sheet, box, parts } = page.at;
    /** What a place on the board is on its sheets. It's on two of them when the page is cut there. */
    const placed = (area: Box, goal: Goto | null | undefined): PdfLink[] => {
      const to = goal && place(goal);
      return !to ? [] : parts.flatMap((part, i): PdfLink[] => {
        const k = part.width / box.width;
        const [top, bottom] = [Math.max(part.from, area.y - box.y), Math.min(part.to, area.y - box.y + area.height)];
        return bottom <= top ? [] : [{ sheet: sheet + i, x: part.x + (area.x - box.x) * k, y: part.y + (top - part.from) * k, width: area.width * k, height: (bottom - top) * k, ...to }];
      });
    };
    return page.elements.filter((el) => !el.isDeleted).flatMap((el) => {
      const written = refsOn(el).flatMap((r) => {
        const equation = numbers.get(r.n);
        const goal = r.page ? pages[r.n - 1] && { page: pages[r.n - 1].id } : equation && { page: pages[equation.page].id, item: equation.id };
        return goal?.page === page.id && r.page ? [] : placed(r.box, goal);
      });
      const goal = gotoOf(el);
      // the words in a paragraph come after it, because a reader takes the link that was added last
      return [...(goal ? placed(whole(page, el), goal) : []), ...written];
    });
  });
}

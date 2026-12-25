/** A4 in millimetres. */
export const A4 = { long: 297, short: 210 };

export interface PdfPageLayout {
  orientation: "landscape" | "portrait";
  pageWidth: number;
  pageHeight: number;
  /** Where the page image goes, in mm. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Fits content of the given pixel size onto an A4 page: picks the orientation that
 * matches the content's shape, keeps the aspect ratio and centres it inside the margins.
 * `header` and `footer` reserve space for the title of the lesson and for the page number.
 */
export function layoutOnA4(
  contentWidth: number,
  contentHeight: number,
  { margin = 12, header = 0, footer = 8 }: { margin?: number; header?: number; footer?: number } = {},
): PdfPageLayout {
  const orientation = contentWidth >= contentHeight ? "landscape" : "portrait";
  const pageWidth = orientation === "landscape" ? A4.long : A4.short;
  const pageHeight = orientation === "landscape" ? A4.short : A4.long;
  const boxW = pageWidth - 2 * margin;
  const boxH = pageHeight - 2 * margin - header - footer;
  const scale = Math.min(boxW / contentWidth, boxH / contentHeight);
  const width = contentWidth * scale;
  const height = contentHeight * scale;
  return {
    orientation,
    pageWidth,
    pageHeight,
    x: (pageWidth - width) / 2,
    y: margin + header + (boxH - height) / 2,
    width,
    height,
  };
}

/** The vertical extent of something that shouldn't be cut in the middle. */
export type Span = [top: number, bottom: number];

export interface PdfPart extends PdfPageLayout {
  /** The strip of the content on this sheet, in pixels from the top of the content. */
  from: number;
  to: number;
}

/** Millimetres per board pixel at which the usual text (22px) is printed at about 12pt. */
const READABLE = 0.2;
/** Splitting is worth it only when the text becomes noticeably bigger. */
const WORTH = 1.15;
/** A sheet that is cut early, at a clean place, is still at least this full. */
const MIN_FULL = 0.35;

/**
 * Divides a page of the board into A4 sheets. Content that is readable on one sheet stays on one;
 * a long page is cut between its items. `header` is needed only on the first sheet.
 */
export function splitOnA4(
  width: number,
  height: number,
  spans: readonly Span[],
  { margin = 12, header = 0, footer = 8 }: { margin?: number; header?: number; footer?: number } = {},
): PdfPart[] {
  const single = layoutOnA4(width, height, { margin, header, footer });
  const boxW = (side: number) => side - 2 * margin;
  // sideways only when the content is too wide for readable text on an upright sheet
  const upright = boxW(A4.short) / width >= READABLE;
  const [pageWidth, pageHeight] = upright ? [A4.short, A4.long] : [A4.long, A4.short];
  const scale = Math.min(READABLE, boxW(pageWidth) / width);
  if (scale < (single.width / width) * WORTH) return [{ ...single, from: 0, to: height }];

  const parts: PdfPart[] = [];
  let from = 0;
  while (from < height) {
    const top = margin + (parts.length === 0 ? header : 0);
    const room = (pageHeight - top - margin - footer) / scale;
    const to = from + room >= height ? height : bestCut(spans, from, room);
    parts.push({
      orientation: upright ? "portrait" : "landscape",
      pageWidth,
      pageHeight,
      x: (pageWidth - width * scale) / 2,
      y: top,
      width: width * scale,
      height: (to - from) * scale,
      from,
      to,
    });
    if (spans.every(([, bottom]) => bottom <= to)) break; // only the margin of the content is left
    from = to;
  }
  return parts;
}

/** The lowest place that cuts through the fewest items. */
function bestCut(spans: readonly Span[], from: number, room: number): number {
  const lowest = from + room;
  const highest = from + room * MIN_FULL;
  const places = [lowest];
  for (const [top, bottom] of spans) {
    // half way to the next item, so that neither of them touches the edge
    const next = Math.min(...spans.map(([t]) => t).filter((t) => t >= bottom), Infinity);
    if (bottom >= highest && bottom <= lowest) places.push(Math.min(lowest, next === Infinity ? bottom : (bottom + next) / 2));
    if (top >= highest && top <= lowest) places.push(top);
  }
  const cuts = (y: number) => spans.filter(([top, bottom]) => top < y && y < bottom).length;
  return places.reduce((best, y) => {
    const difference = cuts(y) - cuts(best);
    return difference < 0 || (difference === 0 && y > best) ? y : best;
  });
}

/** The number of blocks that go in the first of two columns, in reading order, so that the columns are as even as possible. */
export function splitColumns(heights: readonly number[]): number {
  const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
  let best = heights.length;
  let least = Infinity;
  for (let k = heights.length; k > 0; k--) {
    const tall = Math.max(sum(heights.slice(0, k)), sum(heights.slice(k)));
    if (tall <= least) [best, least] = [k, tall];
  }
  return best;
}

/** Puts blocks one below the other, and moves a block that doesn't fit to the next page. */
export function stackOnPages(heights: readonly number[], room: number, gap: number): { page: number; y: number }[] {
  let page = 0;
  let y = 0;
  return heights.map((height) => {
    if (y > 0 && y + height > room) [page, y] = [page + 1, 0];
    const place = { page, y };
    y += height + gap;
    return place;
  });
}

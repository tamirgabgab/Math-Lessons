import { COLORS, estimateTextWidth, rect, text, type Skeleton } from "../probability/shapes";

const LINE = 26;

/** Splits text into lines that fit the width. */
export function wrap(value: string, width: number, size = 20): string[] {
  const out: string[] = [];
  for (const paragraph of value.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && estimateTextWidth(next, size) > width) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

/** A table of texts; the first row is a header. Every cell stays editable on the board. */
export function grid(rows: string[][], { rtl = false, headerColumn = false, maxWidth = 320, minWidth = 60, widths: fixed = [] as number[], align = "center" as "center" | "start" } = {}): Skeleton[] {
  const cols = Math.max(...rows.map((r) => r.length));
  const widths = Array.from({ length: cols }, (_, c) =>
    Math.min(maxWidth, Math.max(minWidth, fixed[c] ?? 0, ...rows.map((r) => estimateTextWidth(r[c] ?? "", 20) + 28))),
  );
  const total = widths.reduce((a, b) => a + b, 0);
  const out: Skeleton[] = [];
  let y = 0;
  rows.forEach((row, r) => {
    const cells = widths.map((w, c) => wrap(row[c] ?? "", w - 24));
    const height = Math.max(44, ...cells.map((lines) => lines.length * LINE + 16));
    let offset = 0;
    widths.forEach((w, c) => {
      const x = rtl ? total - offset - w : offset;
      offset += w;
      const header = r === 0 || (headerColumn && c === 0);
      out.push(rect(x, y, w, height, { fill: header ? COLORS.header : "transparent" }));
      const value = cells[c].join("\n");
      if (!value.trim()) return;
      const start = align === "start" && !header;
      out.push(text(start ? (rtl ? x + w - 12 : x + 12) : x + w / 2, y + height / 2, value, { size: 20, anchor: start ? (rtl ? "right" : "left") : "center" }));
    });
    y += height;
  });
  return out;
}

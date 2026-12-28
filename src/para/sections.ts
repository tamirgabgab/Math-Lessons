/**
 * Sections of a question: "א. …", "1. …", and inside them a Tab and "(1) …" (inside a number it's "(א)").
 * Pure: reads the mark at the start of a line, and says what Enter and Tab do to the lines.
 */
export interface Mark {
  kind: "letter" | "number";
  n: number;
  /** What comes after a mark that isn't in parentheses. */
  close: "." | ")";
  /** A section inside a section. */
  deep?: true;
}

const LETTERS = [..."אבגדהוזחטי", "יא", "יב", "יג", "יד", "טו", "טז", "יז", "יח", "יט", "כ", "כא", "כב"];
const nameOf = ({ kind, n }: Mark) => (kind === "number" ? String(n) : (LETTERS[n - 1] ?? String(n)));

/** The mark as it's shown: א. or (1). */
export const labelOf = (m: Mark) => (m.deep ? `(${nameOf(m)})` : `${nameOf(m)}${m.close}`);
export const written = (m: Mark) => `${m.deep ? "\t" : ""}${labelOf(m)} `;

/** The mark that a line starts with, and how many characters it takes. */
export function readMark(line: string): { mark: Mark; length: number } | null {
  const m = /^(?:(\t)\s*\((\d+|[א-ת]{1,2})\)|[ \u00a0]*(\d+|[א-ת]{1,2})([.)]))(\s|$)/.exec(line);
  if (!m) return null;
  const name = m[2] ?? m[3];
  const n = /\d/.test(name) ? Number(name) : LETTERS.indexOf(name) + 1;
  // "לא. " is a word
  if (!n) return null;
  return { mark: { kind: /\d/.test(name) ? "number" : "letter", n, close: m[4] === ")" ? ")" : ".", ...(m[1] ? { deep: true } : {}) }, length: m[0].length };
}

/** Can this mark go on in a list that has these? */
export function goesOn(marks: readonly Mark[], next: Mark): boolean {
  if (next.deep) return true;
  const top = marks.filter((m) => !m.deep).pop();
  return !top || top.kind === next.kind;
}

/** The section that line `i` is in: itself, or the one above it. Only lines one after the other are together. */
function parentOf(lines: readonly string[], i: number): Mark | null {
  for (let k = i; k >= 0; k--) {
    const m = readMark(lines[k])?.mark;
    if (!m) return null;
    if (!m.deep) return m;
  }
  return null;
}

const withMark = (line: string, mark: Mark | null) => `${mark ? written(mark) : ""}${line.slice(readMark(line)?.length ?? 0)}`;

/** The marks after line `i` go on from it, up to the first line without one. */
function recount(lines: string[], i: number) {
  let last = readMark(lines[i])?.mark;
  let top = parentOf(lines, i);
  if (!last) return lines;
  for (let k = i + 1; k < lines.length; k++) {
    const m = readMark(lines[k])?.mark;
    if (!m || (!m.deep && top && top.kind !== m.kind)) break;
    const next: Mark = m.deep ? { ...m, n: last.deep ? last.n + 1 : 1 } : top ? { ...m, n: top.n + 1 } : m;
    lines[k] = withMark(lines[k], next);
    last = next;
    if (!next.deep) top = next;
  }
  return lines;
}

export const isEmptyItem = (line: string) => {
  const m = readMark(line);
  return m !== null && !line.slice(m.length).trim();
};

/** Without the empty sections at the end, which were waiting for something to be written in them. */
export function withoutEmptyEnd(source: string): string {
  const lines = source.trimEnd().split("\n");
  while (lines.length > 1 && isEmptyItem(lines[lines.length - 1])) lines.pop();
  return lines.join("\n").trimEnd();
}

/** After Enter cut line `i` in two: the second part is the next section. null: the line isn't one. */
export function continued(lines: readonly string[], i: number): string[] | null {
  const m = readMark(lines[i]);
  if (!m) return null;
  const out = [...lines];
  out[i + 1] = `${written({ ...m.mark, n: m.mark.n + 1 })}${lines[i + 1].trimStart()}`;
  return recount(out, i + 1);
}

/** Enter in an empty section goes out: from (2) to the next section, and from there to plain text. */
export function leaveItem(lines: readonly string[], i: number): string[] {
  const out = [...lines];
  const top = readMark(lines[i])?.mark.deep ? parentOf(lines, i) : null;
  out[i] = withMark(lines[i], top && { ...top, n: top.n + 1 });
  return top ? recount(out, i) : out;
}

/** Tab makes the line a part of the section above it, and Shift+Tab takes it out. null: it can't be done here. */
export function moveItem(lines: readonly string[], i: number, way: "in" | "out"): string[] | null {
  const mark = readMark(lines[i])?.mark;
  if (!mark || Boolean(mark.deep) !== (way === "out")) return null;
  const top = parentOf(lines, way === "in" ? i - 1 : i);
  if (!top) return null;
  const out = [...lines];
  const above = readMark(lines[i - 1])!.mark;
  out[i] = withMark(lines[i], way === "out" ? { ...top, n: top.n + 1 } : { kind: top.kind === "letter" ? "number" : "letter", close: ".", deep: true, n: above.deep ? above.n + 1 : 1 });
  return recount(out, i);
}

/** Someone who is used to write "ב. " alone writes it after the one that was added: the second one isn't needed. `before` is the line up to the caret. */
export function isDoubled(before: string): boolean {
  const m = readMark(before);
  return m !== null && before.slice(m.length) === labelOf(m.mark);
}

/** What a key does in a text of lines. `at`: the place of the caret. null: the key does what it always does. */
export function sectionKey(value: string, at: number, key: "Enter" | "Tab" | "Shift+Tab" | "Backspace" | " "): { value: string; at: number } | null {
  const lines = value.split("\n");
  const start = value.lastIndexOf("\n", at - 1) + 1;
  const i = value.slice(0, start).split("\n").length - 1;
  const column = at - start;
  const m = readMark(lines[i]);
  if (!m || column < m.length) return null;
  const done = (next: string[], row: number, place: number) => ({ value: next.join("\n"), at: next.slice(0, row).reduce((s, l) => s + l.length + 1, 0) + place });
  const line = (text: string) => lines.map((l, k) => (k === i ? text : l));
  const length = (next: string[], row: number) => readMark(next[row])?.length ?? 0;
  if (key === " ") return isDoubled(lines[i].slice(0, column)) ? done(line(lines[i].slice(0, m.length) + lines[i].slice(column)), i, m.length) : null;
  if (key === "Backspace") return column === m.length ? done(line(lines[i].slice(m.length)), i, 0) : null;
  if (key === "Enter") {
    if (isEmptyItem(lines[i])) {
      const next = leaveItem(lines, i);
      return done(next, i, length(next, i));
    }
    const next = continued([...lines.slice(0, i), lines[i].slice(0, column), lines[i].slice(column), ...lines.slice(i + 1)], i)!;
    return done(next, i + 1, length(next, i + 1));
  }
  const next = moveItem(lines, i, key === "Tab" ? "in" : "out");
  // the focus doesn't jump to the next button in the middle of a list
  return next ? done(next, i, column - m.length + length(next, i)) : { value, at };
}

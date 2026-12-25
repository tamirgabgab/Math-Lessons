import { matrixLatex, SLASH_COMMANDS, type SlashCommand } from "./slashCommands";

export type SlashContext = "para" | "latex";

/** The "/word" being typed right before the caret, if any. "a/b" is a fraction, not a command. */
export function findTrigger(value: string, caret: number): { start: number; query: string } | null {
  const m = /(^|[\s$({[])\/([^\s/$]{0,20})$/.exec(value.slice(0, caret));
  return m ? { start: caret - m[2].length - 1, query: m[2] } : null;
}

/** Is the caret between $…$ or $$…$$? */
export function isInsideMath(value: string, caret: number): boolean {
  let open = ""; // the mark that opened the current formula
  for (let i = 0; i < caret; i++) {
    if (value[i] === "\\") {
      i++;
    } else if (value[i] === "$") {
      const mark = value[i + 1] === "$" && open !== "$" ? "$$" : "$";
      open = open === mark ? "" : open || mark;
      if (mark === "$$") i++;
    }
  }
  return open !== "";
}

export function filterCommands(query: string, context: SlashContext, inMath: boolean): SlashCommand[] {
  const q = query.toLowerCase();
  // "/3x4" is a matrix of that size
  const size = /^([1-9])[x×*]([1-9])$/.exec(q);
  if (size) {
    const [rows, cols] = [Number(size[1]), Number(size[2])];
    return [{ id: q, label: `מטריצה ${rows}×${cols}`, keywords: [], group: "vectors", latex: matrixLatex(rows, cols) }];
  }
  const usable = SLASH_COMMANDS.filter((c) => (context === "latex" || inMath ? c.latex : true));
  if (!q) return usable;
  const score = (c: SlashCommand) => {
    const words = [c.id.toLowerCase(), c.label, ...c.keywords.map((k) => k.toLowerCase())];
    if (words.some((w) => w === q)) return 0;
    if (words.some((w) => w.startsWith(q))) return 1;
    return words.some((w) => w.includes(q)) ? 2 : 9;
  };
  return usable
    .map((c, i) => ({ c, i, s: score(c) }))
    .filter((x) => x.s < 9)
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .map((x) => x.c);
}

/** Replaces the "/word" with the command's content and puts the caret where typing continues. */
export function applyCommand(
  value: string,
  trigger: { start: number },
  caret: number,
  cmd: SlashCommand,
  context: SlashContext,
): { value: string; caret: number } {
  const inMath = context === "latex" || isInsideMath(value, trigger.start);
  const snippet = inMath ? (cmd.latex ?? cmd.text ?? "") : (cmd.text ?? `$${cmd.latex}$`);
  const mark = snippet.indexOf("|");
  const clean = mark < 0 ? snippet : snippet.slice(0, mark) + snippet.slice(mark + 1);
  return {
    value: value.slice(0, trigger.start) + clean + value.slice(caret),
    caret: trigger.start + (mark < 0 ? clean.length : mark),
  };
}

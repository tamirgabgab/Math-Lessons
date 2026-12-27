/** The teacher's own words on a lesson, beside its subject. Pure. */

/** As they were typed: without #, spaces at the ends, and the same one twice. */
export const cleanTags = (typed: readonly string[]): string[] =>
  [...new Set(typed.flatMap((t) => t.split(/[,،;\n]/)).map((t) => t.replace(/^[\s#]+/, "").replace(/\s+/g, " ").trim()).filter(Boolean))];

/** Those that are on more lessons come first. */
export function tagsOf(boards: readonly { tags?: string[] }[]): string[] {
  const count = new Map<string, number>();
  for (const t of boards.flatMap((b) => b.tags ?? [])) count.set(t, (count.get(t) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "he")).map(([t]) => t);
}

export const hasTags = (board: { tags?: string[] }, wanted: readonly string[]) => wanted.every((t) => board.tags?.includes(t));

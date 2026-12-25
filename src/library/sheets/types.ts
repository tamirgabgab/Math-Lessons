import type { ProfileId } from "../../profiles/profiles";
import type { LibraryItem } from "../types";

export interface SheetRow {
  latex: string;
  /** A few Hebrew words before the formula. */
  label?: string;
}

export interface SheetGroup {
  title: string;
  rows: SheetRow[];
  /** Formulas side by side when the whole sheet is added. Rows with a label are always one below the other. */
  columns: 1 | 2;
}

/** A page of short formulas on one subject. */
export interface Sheet {
  id: string;
  title: string;
  keywords: string[];
  profiles: ProfileId[];
  groups: SheetGroup[];
}

type Row = string | [label: string, latex: string];

export const group = (title: string, rows: Row[], columns: 1 | 2 = 1): SheetGroup => ({
  title,
  columns,
  rows: rows.map((x) => (typeof x === "string" ? { latex: x } : { label: x[0], latex: x[1] })),
});

export const sheet = (id: string, title: string, profiles: ProfileId[], keywords: string, groups: SheetGroup[]): Sheet => ({
  id,
  title,
  profiles,
  keywords: keywords.split(",").map((k) => k.trim()),
  groups,
});

/** One formula of a sheet, as something the board can add. */
export const rowItem = (s: Sheet, row: SheetRow): LibraryItem => ({
  id: `sheet/${s.id}`, topic: "", kind: "formula", title: row.label ?? s.title, body: row.latex, keywords: [], builtin: true,
});

/** The formulas of a group as paragraph source. */
export function groupSource(g: SheetGroup): string {
  const lines: string[] = [];
  let plain: string[] = [];
  const flush = () => {
    if (!plain.length) return;
    const rows: string[] = [];
    for (let i = 0; i < plain.length; i += g.columns) rows.push(plain.slice(i, i + g.columns).map((x) => `\\displaystyle ${x}`).join(" & \\qquad "));
    lines.push(`$$\\begin{array}{${"l".repeat(g.columns)}} ${rows.join(" \\\\[6pt] ")} \\end{array}$$`);
    plain = [];
  };
  for (const { label, latex } of g.rows) {
    if (label === undefined) plain.push(latex);
    else {
      flush();
      lines.push(`- ${label}: $\\displaystyle ${latex}$`);
    }
  }
  flush();
  return `**${g.title}**\n${lines.join("\n")}`;
}

/** The whole sheet as one paragraph, which can be edited on the board like any other. */
export const sheetItem = (s: Sheet): LibraryItem => ({
  id: `sheet/${s.id}`, topic: "", kind: "definition", title: s.title, body: `# ${s.title}\n${s.groups.map(groupSource).join("\n\n")}`, keywords: s.keywords, builtin: true,
});

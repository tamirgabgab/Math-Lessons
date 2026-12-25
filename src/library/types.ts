/** Topic ids look like "calc.derivative". The full list is in topics.ts. */
export type TopicId = string;

export type ItemKind = "formula" | "definition" | "theorem" | "method" | "pitfall";

export interface LibraryItem {
  id: string;
  topic: TopicId;
  kind: ItemKind;
  title: string;
  /** LaTeX for a formula; otherwise paragraph source (Hebrew text with $…$). */
  body: string;
  keywords: string[];
  related?: string[];
  /** false for the teacher's own snippets (editable, stored in the database). */
  builtin: boolean;
}

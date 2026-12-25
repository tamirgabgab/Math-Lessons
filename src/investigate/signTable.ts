import type { Column, Investigation } from "./investigate";

const KIND = { max: "\\max", min: "\\min", inflection: "\\text{פיתול}" } as const;
const gap = "\\times"; // not in the domain

/** The investigation table as LaTeX, so on the board it is one editable formula. */
export function signTableLatex(r: Pick<Investigation, "columns" | "f">, { filled = true } = {}): string {
  const { name, v } = r.f;
  const row = (head: string, cell: (c: Column) => string) => [head, ...r.columns.map(cell)].join(" & ");
  const fx = name === "y" ? ["y", "y'", "y''"] : [`${name}(${v})`, `${name}'(${v})`, `${name}''(${v})`];
  const only = (f: (c: Column) => string) => (c: Column) => (filled ? (c.defined ? f(c) : gap) : c.at ? "\\phantom{\\max}" : "\\quad\\quad");
  const lines = [
    // the space keeps the empty columns wide enough to write in
    row(v, (c) => c.at?.latex ?? "\\quad\\quad"),
    row(fx[1], only((c) => c.sign)),
    row(fx[2], only((c) => c.second)),
    row(fx[0], only((c) => (c.at ? (c.kind ? KIND[c.kind] : "") : c.sign === "+" ? "\\nearrow" : c.sign === "-" ? "\\searrow" : "\\rightarrow"))),
  ];
  return `\\begin{array}{|c|${"c|".repeat(r.columns.length)}} \\hline ${lines.join(" \\\\ \\hline ")} \\\\ \\hline \\end{array}`;
}

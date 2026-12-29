import type { MathfieldElement } from "mathlive";

/** Rows, columns and cells of the matrix or the system that the caret is in, inside a MathLive field. */

/** What is read of MathLive's own model: its public API doesn't know about cells. */
interface Atom {
  type: string;
  parent?: Atom;
  parentBranch?: string | [number, number];
}
interface Table extends Atom {
  environmentName: string;
  rowCount: number;
  colCount: number;
  minColumns: number;
  maxColumns: number;
  /** The columns of \begin{array}{cc|c}, with the lines between them. */
  colFormat: { align?: string }[];
  getCell(row: number, col: number): Atom[];
}
interface Model {
  root: Atom;
  position: number;
  at(offset: number): Atom;
  offsetOf(atom: Atom): number;
}
interface Field {
  model: Model;
  /** Writes a step of undo. */
  snapshot(): void;
}
interface Place {
  model: Model;
  table: Table;
  row: number;
  col: number;
}

const fieldOf = (mf: MathfieldElement) => (mf as unknown as { _mathfield?: Field })._mathfield;

/** The innermost matrix or system with the caret in it. */
function placeOf(mf: MathfieldElement): Place | null {
  const model = fieldOf(mf)?.model;
  let atom = model?.at(model.position);
  while (atom && !(Array.isArray(atom.parentBranch) && atom.parent?.type === "array")) atom = atom.parent;
  // several lines without an environment are a table too, which is the field itself
  if (!model || !atom || atom.parent === model.root) return null;
  const [row, col] = atom.parentBranch as [number, number];
  return { model, table: atom.parent as Table, row, col };
}

const endOf = (model: Model, cell: Atom[]) => model.offsetOf(cell[cell.length - 1]);
const isEmpty = (cell: Atom[]) => cell.every((a) => a.type === "first" || a.type === "placeholder");

/** The caret goes to the end of a cell, or takes its empty place. */
function enter(mf: MathfieldElement, { model, table }: Place, row: number, col: number) {
  const cell = table.getCell(row, col);
  const [from, to] = [model.offsetOf(cell[0]), endOf(model, cell)];
  mf.selection = { ranges: [[isEmpty(cell) ? from : to, to]] };
}

/** MathLive keeps a step of undo only for what adds. */
function remove(mf: MathfieldElement, what: "removeRow" | "removeColumn") {
  mf.executeCommand(what);
  fieldOf(mf)!.snapshot();
}

export type CellChange = "row" | "column" | "-row" | "-column";

/** What can be done where the caret is. null: it isn't in a matrix or a system. */
export function cellChanges(mf: MathfieldElement): Record<CellChange, boolean> | null {
  const at = placeOf(mf);
  if (!at) return null;
  const { rowCount, colCount, minColumns, maxColumns, environmentName } = at.table;
  return { row: true, column: environmentName === "array" || colCount < maxColumns, "-row": rowCount > 1, "-column": colCount > minColumns };
}

/** Adds a row or a column after the one with the caret, or takes that one away. */
export function changeCells(mf: MathfieldElement, change: CellChange) {
  const at = placeOf(mf);
  if (!at || !cellChanges(mf)![change]) return;
  const { table, row, col } = at;
  if (change === "row") {
    mf.position = endOf(at.model, table.getCell(row, col)); // in some environments MathLive cuts the cell at the caret
    mf.executeCommand("addRowAfter");
    return enter(mf, at, row + 1, 0);
  }
  if (change === "-row") return remove(mf, "removeRow");
  if (table.environmentName === "array") {
    const format = [...table.colFormat]; // the undo of MathLive keeps the old one
    const place = format.flatMap((c, i) => (c.align ? [i] : []))[col];
    if (change === "column") format.splice(place + 1, 0, { align: format[place].align });
    else format.splice(place, 1);
    table.colFormat = format;
  }
  if (change === "-column") return remove(mf, "removeColumn");
  mf.executeCommand("addColumnAfter");
  enter(mf, at, row, col + 1);
}

/**
 * Tab in a matrix or a system: the next cell, and after the last one a new row. An empty last row goes away instead, and the caret
 * leaves. false: the caret isn't in one, and Tab is MathLive's.
 */
export function tabInCells(mf: MathfieldElement, by: 1 | -1): boolean {
  const at = mf.mode === "latex" ? null : placeOf(mf); // there Tab completes the command
  if (!at) return false;
  const { model, table, row, col } = at;
  const cell = table.getCell(row, col);
  if (by > 0 && !isEmpty(cell)) {
    const end = endOf(model, cell);
    for (let i = Math.max(...mf.selection.ranges.flat()) + 1; i <= end; i++) if (model.at(i).type === "placeholder") return Boolean(mf.executeCommand("moveToNextPlaceholder"));
  }
  const next = row * table.colCount + col + by;
  const cells = table.rowCount * table.colCount;
  const empty = (r: number) => Array.from({ length: table.colCount }, (_, c) => table.getCell(r, c)).every(isEmpty);
  if (next >= 0 && next < cells) enter(mf, at, Math.floor(next / table.colCount), next % table.colCount);
  else if (by < 0) mf.position = model.offsetOf(table.getCell(0, 0)[0]) - 1;
  else if (!empty(row)) changeCells(mf, "row");
  else {
    if (row > 0 && !empty(row - 1)) remove(mf, "removeRow");
    mf.position = model.offsetOf(table);
  }
  return true;
}

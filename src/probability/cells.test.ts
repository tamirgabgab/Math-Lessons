import { describe, expect, it } from "vitest";
import { canPickCell, cellsTex, placeOf, tableOf, toggledCell, type CellMark } from "./cells";
import { buildTable, tableGrid, type TableConfig } from "./table";

const r = String.raw;
const config: TableConfig = { rowHeaders: ["A", "Ā"], colHeaders: ["B", "B̄"], cells: [["12", "8"], ["10", "20"]], corner: "", totals: true, rtl: true };
/** The table as the board reads it: the marks of the drawing, with the text of each cell. */
const read = (change: Partial<TableConfig> = {}) => {
  const c = { ...config, ...change };
  const grid = tableGrid(c);
  const marks = buildTable(c).flatMap((s) => { const cell = s.customData?.cell as CellMark | undefined; return cell ? [{ ...cell, text: grid[cell.row][cell.col] }] : []; });
  return { marks, table: tableOf(marks) };
};
const counts = read().table;
const chances = read({ cells: [["0.24", "0.16"], ["0.2", "0.4"]] }).table;

describe("a two-way table on the board", () => {
  it("is read from the drawing", () => {
    expect(counts).toEqual({ rows: ["A", "Ā"], cols: ["B", "B̄"], cells: [["12", "8"], ["10", "20"]], rowSums: ["20", "30"], colSums: ["22", "28"], all: "50" });
    expect(read({ totals: false }).table.rowSums).toEqual(["", ""]);
  });
  it("has a place for every cell and every line", () => {
    expect(read().marks.map((m) => placeOf(m, true)).filter(Boolean)).toEqual(["0,0", "0,1", "0,", "1,0", "1,1", "1,", ",0", ",1"]);
    expect(read({ totals: false }).marks.map((m) => placeOf(m, false)).filter(Boolean)).toEqual([",0", ",1", "0,", "0,0", "0,1", "1,", "1,0", "1,1"]);
  });
  it("divides counts by the total", () => {
    expect(cellsTex(counts, ["0,0"], null)).toBe(r`P(A\cap B)=\frac{12}{50}=\frac{6}{25}`);
    expect(cellsTex(counts, ["0,"], null)).toBe(r`P(A)=\frac{20}{50}=\frac{2}{5}`);
    expect(cellsTex(read({ totals: false }).table, ["0,"], null)).toBe(r`P(A)=\frac{20}{50}=\frac{2}{5}`);
  });
  it("writes probabilities as they are", () => {
    expect(cellsTex(chances, ["0,0"], null)).toBe(r`P(A\cap B)=0.24`);
    expect(cellsTex(chances, ["0,0", "1,1"], null)).toBe(r`P(A\cap B)+P(\overline{A}\cap \overline{B})=0.24+0.4=0.64`);
    expect(cellsTex(read({ cells: [["1/4", "1/4"], ["1/6", "1/3"]] }).table, [",0"], null)).toBe(r`P(B)=\frac{5}{12}`);
  });
  it("takes all the cells of a line as the line", () => expect(cellsTex(counts, ["0,0", "1,0"], null)).toBe(r`P(B)=\frac{22}{50}=\frac{11}{25}`));
  it("subtracts what is in both lines", () => {
    expect(toggledCell(["0,"], ",0")).toEqual(["0,", ",0"]);
    expect(cellsTex(chances, ["0,", ",0"], null)).toBe(r`P(A\cup B)=P(A)+P(B)-P(A\cap B)=0.4+0.44-0.24=0.6`);
  });
  it("gives a conditional probability", () => {
    expect(cellsTex(counts, ["0,0"], [",0"])).toBe(r`P(A\mid B)=\frac{P(A\cap B)}{P(B)}=\frac{\frac{12}{50}}{\frac{22}{50}}=\frac{12}{22}=\frac{6}{11}`);
    expect(cellsTex(chances, ["0,1"], ["0,"])).toBe(r`P(\overline{B}\mid A)=\frac{P(A\cap \overline{B})}{P(A)}=\frac{0.16}{0.4}=0.4`);
    expect(cellsTex(chances, ["0,0"], ["0,", ",0"])).toContain(r`P(A\cap B\mid A\cup B)=`);
  });
  it("doesn't take the rounded sum of the table for the exact one", () => {
    const { table } = read({ cells: [["1/3", "0.2"], ["0.3", "1/6"]] });
    expect(cellsTex(table, ["0,"], null)).toBe(r`P(A)=\frac{8}{15}\approx 0.5333`);
    expect(cellsTex(table, ["0,0"], ["0,"])).toBe(r`P(B\mid A)=\frac{P(A\cap B)}{P(A)}=\frac{\frac{1}{3}}{\frac{8}{15}}=0.625`);
  });
  it("never counts a cell twice", () => {
    expect(toggledCell(["0,0"], "0,")).toEqual(["0,"]);
    expect(toggledCell(["0,"], "0,1")).toEqual(["0,1"]);
    expect(toggledCell(["0,", ",0"], "1,")).toEqual(["0,", "1,"]);
    expect(toggledCell(["0,0"], "0,0")).toEqual([]);
    expect(canPickCell("0,0", [",0"])).toBe(true);
    expect(canPickCell("0,1", [",0"])).toBe(false);
    expect(canPickCell("0,", ["0,"])).toBe(false);
  });
  it("works with words and with letters", () => {
    expect(cellsTex(read({ rowHeaders: ["בנות", "בנים"] }).table, ["0,"], null)).toMatch(/^P\(\\text\{בנות\}\)=/);
    expect(cellsTex(read({ cells: [["p", "0.2"], ["0.3", ""]] }).table, ["0,"], null)).toBe("P(A)=p+0.2");
  });
  it("says what is wrong", () => {
    expect(() => cellsTex(read({ cells: [["0.5", "0.4"], ["0.3", "0.2"]] }).table, ["0,0"], null)).toThrow("1.4, ולא 1");
    expect(() => cellsTex(read({ cells: [["12", ""], ["3", "4"]] }).table, ["0,0"], null)).toThrow("הסך הכול");
    expect(() => cellsTex(read({ cells: [["0.5", ""], ["0.3", "0.1"]] }).table, ["0,1"], null)).toThrow("ריק");
    expect(() => cellsTex(read({ cells: [["0", "0"], ["0.5", "0.5"]] }).table, ["0,0"], ["0,"])).toThrow("לחלק");
  });
});

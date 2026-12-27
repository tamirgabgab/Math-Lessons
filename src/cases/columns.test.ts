import { describe, expect, it } from "vitest";
import { columnsOf, type CaseMark, type Line } from "./columns";

const line = (id: string, x: number, y: number, mark?: CaseMark, width = 100): Line => ({ id, x, y, width, height: 30, ...(mark ? { mark } : {}) });
const names = (lines: Line[], id: string) => { const out = columnsOf(lines, id); return out && { at: out.at, columns: out.columns.map((c) => c.lines.map((l) => l.id).join(" ") + (c.open ? " …" : "")), end: out.end?.id }; };
const A = { of: "a" }, B = { of: "b" };

describe("the columns of the cases", () => {
  const page = [line("start", 0, 0), line("h1", 0, 50, A), line("h2", 320, 50, A), line("p", 10, 100), line("q", 300, 100), line("r", 330, 150)];
  it("a line belongs to the head above it", () => {
    expect(names(page, "r")).toEqual({ at: 1, columns: ["h1 p", "h2 q r"], end: undefined });
    expect(names(page, "start")).toBeNull();
    expect(names(page, "p")!.at).toBe(0);
  });
  it("what is far below, or after the answers, is something else", () => {
    const more = [...page, line("end", 0, 200, { ...A, end: true }), line("next", 0, 240), line("far", 330, 400)];
    expect(names(more, "p")).toEqual({ at: 0, columns: ["h1 p", "h2 q r"], end: "end" });
    expect(names(more, "next")).toBeNull();
    expect(names(more, "far")).toBeNull();
  });
  it("a case that was divided again", () => {
    const deep = [line("h1", 0, 0, A), line("h2", 700, 0, A), line("i1", 0, 50, B), line("i2", 320, 50, B), line("s", 320, 100), line("t", 700, 50)];
    expect(names(deep, "s")).toEqual({ at: 1, columns: ["i1", "i2 s"], end: undefined });
    expect(names(deep, "t")).toEqual({ at: 1, columns: ["h1 i1 i2 s …", "h2 t"], end: undefined });
    const done = [...deep, line("j", 0, 150, { ...B, end: true })];
    expect(names(done, "j")).toEqual({ at: 0, columns: ["h1 i1 i2 s j", "h2 t"], end: undefined });
  });
});

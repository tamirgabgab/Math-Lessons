import { beforeEach, describe, expect, it, vi } from "vitest";
const kept = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) });
import { forgetClosed, keepClosed, readClosed } from "./closedDraft";

const day = 24 * 60 * 60 * 1000;
const math = { kind: "math", value: { latex: "x^2", fontSize: 28, color: "#1e1e1e" } } as const;
describe("what was closed before it was added", () => {
  beforeEach(() => kept.clear());
  it("is kept until it's brought back", () => {
    expect(readClosed()).toBeNull();
    keepClosed(math, { board: "b", existing: "e" }, 1000);
    expect(readClosed(2000)).toEqual({ ...math, board: "b", existing: "e", at: 1000 });
    forgetClosed();
    expect(readClosed(2000)).toBeNull();
  });
  it("for a week", () => {
    keepClosed(math, {}, 0);
    expect(readClosed(6 * day)).not.toBeNull();
    expect(readClosed(8 * day)).toBeNull();
  });
  it("and nothing that makes no sense", () => {
    keepClosed({ kind: "math", value: { ...math.value, latex: "  " } }, {}, 1);
    expect(readClosed(2)).toBeNull();
    keepClosed({ kind: "other", value: {} } as never, {}, 1);
    expect(readClosed(2)).toBeNull();
  });
});

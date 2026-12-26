import { describe, expect, it } from "vitest";
import type { Page } from "../storage/db";
import { gotoOf, keepGoto, pageMentions, relinked, withGoto } from "./links";
import { chosen, duplicated, moved, pageTitle, removed, restored, shifted, stay, withBackground, withName } from "./pages";

const el = (id: string, page?: string, item?: string) => ({ id, customData: { kind: "math", ...(page ? { goto: { page, ...(item ? { item } : {}) } } : {}) } }) as unknown as Page["elements"][number];
const page = (id: string, ...elements: Page["elements"][number][]): Page => ({ id, elements });
const list = (s: string) => [...s].map((id) => page(id));
const said = (pages: readonly Page[]) => pages.map((p) => p.id).join("");
const ids = (s: string) => new Set(s);

describe("several pages at once", () => {
  it("moves them together to one place", () => {
    expect(said(moved(list("abcdef"), ids("be"), 0))).toBe("beacdf");
    expect(said(moved(list("abcdef"), ids("be"), 6))).toBe("acdfbe");
    expect(said(moved(list("abcdef"), ids("be"), 3))).toBe("acbedf");
    // dropped on itself
    expect(said(moved(list("abc"), ids("b"), 1))).toBe("abc");
    expect(said(moved(list("abc"), ids("b"), 2))).toBe("abc");
  });

  it("moves each one place, and stops at the end", () => {
    expect(said(shifted(list("abcd"), ids("bc"), -1))).toBe("bcad");
    expect(said(shifted(list("abcd"), ids("bc"), 1))).toBe("adbc");
    expect(said(shifted(list("abcd"), ids("ab"), -1))).toBe("abcd");
    expect(said(shifted(list("abcd"), ids("ac"), 1))).toBe("badc");
  });

  it("copies keep their order, their names and the links between them", () => {
    const pages = [{ ...page("a", el("1", "c", "9"), el("2", "b")), name: "שאלה 1" }, page("b"), page("c", el("9"))];
    let n = 0;
    const out = duplicated(pages, ids("ac"), () => `n${n++}`);
    expect(out.pages.map((p) => p.id)).toEqual(["a", "b", "c", "n0", "n1"]);
    expect(out.copies).toEqual(["n0", "n1"]);
    const copy = out.pages[3];
    expect(copy.name).toBe("שאלה 1 (עותק)");
    expect(copy.elements.map(gotoOf)).toEqual([{ page: "n1", item: "9" }, { page: "b" }]);
    expect(pages[0].elements.map(gotoOf)).toEqual([{ page: "c", item: "9" }, { page: "b" }]);
    expect(out.pages[4].name).toBeUndefined();
  });

  it("deleted pages go back to their places", () => {
    const { pages, taken } = removed(list("abcde"), ids("bde"));
    expect(said(pages)).toBe("ac");
    expect(said(restored(pages, taken))).toBe("abcde");
  });

  it("stays on the same page, or on the nearest one", () => {
    const before = list("abcde");
    expect(stay(before, moved(before, ids("c"), 0), 2)).toBe(0);
    expect(stay(before, removed(before, ids("cd")).pages, 2)).toBe(1); // b is nearer than e
    expect(stay(before, removed(before, ids("ab")).pages, 0)).toBe(0);
    expect(stay(before, removed(before, ids("e")).pages, 4)).toBe(3);
  });

  it("chooses with Ctrl and with Shift", () => {
    const order = [..."abcde"];
    expect([...chosen(order, ids("a"), "c", "toggle", "a")]).toEqual(["a", "c"]);
    expect([...chosen(order, ids("ac"), "c", "toggle", "a")]).toEqual(["a"]);
    expect([...chosen(order, ids("b"), "d", "range", "b")].sort()).toEqual(["b", "c", "d"]);
    expect([...chosen(order, ids("d"), "b", "range", "d")].sort()).toEqual(["b", "c", "d"]);
    expect([...chosen(order, ids(""), "b", "range", null)]).toEqual(["b"]);
  });

  it("a name and a background", () => {
    expect(withName(page("a"), "  שאלה  3 ").name).toBe("שאלה 3");
    expect("name" in withName({ ...page("a"), name: "x" }, " ")).toBe(false);
    expect(pageTitle({ name: "שאלה 3" }, 1)).toBe("עמוד 2: שאלה 3");
    expect(pageTitle({}, 1)).toBe("עמוד 2");
    expect("background" in withBackground({ ...page("a"), background: "dots" }, "squares")).toBe(false);
    expect(withBackground(page("a"), "lines").background).toBe("lines");
  });
});

describe("links to pages", () => {
  it("finds a page that is mentioned in a text", () => {
    const found = (s: string) => pageMentions(s).map((m) => [m.n, s.slice(m.from, m.to)]);
    expect(found("ראינו בעמוד 3, וגם עמוד 12.")).toEqual([[3, "עמוד 3"], [12, "עמוד 12"]]);
    expect(found("(עמ' 2)")).toEqual([[2, "עמ' 2"]]);
    expect(found("ושבעמוד 4")).toEqual([]);
    expect(found("מעמוד 4")).toEqual([[4, "עמוד 4"]]);
    for (const no of ["עמוד 245", "עמוד 3.5", "עמודים 3", "העמוד השלישי", "עמוד 3 בספר", "עמוד 7 של החוברת"]) expect(found(no), no).toEqual([]);
  });

  it("stays with an item that is drawn again, and can be taken away", () => {
    const old = el("1", "p");
    expect(keepGoto(old, { kind: "math", latex: "x" })).toEqual({ kind: "math", latex: "x", goto: { page: "p" } });
    expect(keepGoto(el("1"), { kind: "math" })).toEqual({ kind: "math" });
    expect(withGoto({ kind: "math", goto: { page: "p" } }, null)).toEqual({ kind: "math" });
    expect(withGoto({ goto: { page: "p" } }, null)).toBeUndefined();
    expect(withGoto(undefined, { page: "p" })).toEqual({ goto: { page: "p" } });
    // GraphData has a `link` of its own, to the tool that made it
    expect(gotoOf({ customData: { kind: "ggb", link: "k" } })).toBeNull();
  });

  it("nothing is copied when there is nothing to change", () => {
    const elements = [el("1", "x"), el("2")];
    expect(relinked(elements, new Map([["y", "z"]]))).toBe(elements);
  });
});

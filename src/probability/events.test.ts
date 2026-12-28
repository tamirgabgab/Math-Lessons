import { describe, expect, it } from "vitest";
import { parseProb } from "./fraction";
import { bitsOf, eventInside, eventOf, eventTex, readEvent, regionsOf, vennTex, type Venn } from "./events";
import { around, outlines, regionAt } from "./regions";

const r = String.raw;
const AB = ["A", "B"];
const ABC = ["A", "B", "C"];
const plain = (tex: string) => tex.replace(/\s/g, "");
const short = (regions: number[], names = AB) => plain(eventTex(eventOf(bitsOf(regions), names.length), names));

describe("events of a Venn diagram", () => {
  it("writes regions in the usual way", () => {
    expect(short([1, 3])).toBe("A");
    expect(short([3])).toBe(r`A\capB`);
    expect(short([1, 2, 3])).toBe(r`A\cupB`);
    expect(short([1])).toBe(r`A\cap\overline{B}`);
    expect(short([2])).toBe(r`\overline{A}\capB`);
    expect(short([0])).toBe(r`\overline{A\cupB}`);
    expect(short([0, 2])).toBe(r`\overline{A}`);
    expect(short([0, 1, 2])).toBe(r`\overline{A\capB}`);
    expect(short([1, 2])).toBe(r`\left(A\cap\overline{B}\right)\cup\left(\overline{A}\capB\right)`);
    expect(short([0, 1, 2, 3])).toBe(r`\Omega`);
    expect(short([1, 2, 3, 4, 5, 6, 7], ABC)).toBe(r`A\cupB\cupC`);
    expect(short([7], ABC)).toBe(r`A\capB\capC`);
    expect(short([1], ABC)).toBe(r`A\cap\overline{B}\cap\overline{C}`);
    expect(short([3], ABC)).toBe(r`A\capB\cap\overline{C}`);
    expect(short([0], ABC)).toBe(r`\overline{A\cupB\cupC}`);
    expect(short([5, 6, 7], ABC)).toBe(r`\left(A\cupB\right)\capC`);
  });
  it("every choice of regions has an event that is exactly it", () => {
    for (const sets of [2, 3]) for (let bits = 0; bits < 2 ** 2 ** sets; bits++) expect(regionsOf(eventOf(bits, sets), sets)).toBe(bits);
    for (const given of [0b1100, 0b1010, 0b1110]) for (let bits = 0; bits < 16; bits++) if ((bits & given) === bits) expect(regionsOf(eventInside(bits, given, 2), 2) & given).toBe(bits);
  });
  it("reads what is typed", () => {
    const read = (typed: string, names = AB) => regionsOf(readEvent(typed, names), names.length);
    expect(read("(A∪B)'")).toBe(bitsOf([0]));
    expect(read("a ∩ b'")).toBe(bitsOf([1]));
    expect(read("B\\A")).toBe(bitsOf([2]));
    expect(read("Ā∪B")).toBe(bitsOf([0, 2, 3]));
    expect(read("A∪B∩C", ABC)).toBe(bitsOf([1, 3, 5, 7, 6]));
    expect(read("A''")).toBe(read("A"));
    expect(read("בנות∩מעשנות", ["בנות", "מעשנות"])).toBe(bitsOf([3]));
    expect(() => read("A∪")).toThrow("לא גמור");
    expect(() => read("(A∪B")).toThrow("סוגר");
    expect(() => read("A+B")).toThrow("+B");
    // what is written is read back as the same regions
    for (let bits = 0; bits < 256; bits++) {
      const typed = eventTex(eventOf(bits, 3), ABC).replace(/\\left|\\right|\s/g, "").replace(/\\cup/g, "∪").replace(/\\cap/g, "∩").replace(/\\Omega/g, "Ω").replace(/\\emptyset/g, "∅");
      const bare = (s: string): string => { const at = s.lastIndexOf("\\overline{"); if (at < 0) return s; const end = s.indexOf("}", at); return bare(`${s.slice(0, at)}(${s.slice(at + 10, end)})'${s.slice(end + 1)}`); };
      expect(read(bare(typed), ABC)).toBe(bits);
    }
  });
});

describe("the calculation", () => {
  // the regions: outside, only A, only B, both
  const venn: Venn = { names: AB, values: ["0.3", "0.3", "0.2", "0.2"], framed: true };
  const line = (v: Venn, regions: number[], given?: number[], typed?: string) => plain(vennTex(v, { bits: bitsOf(regions), typed: typed ? readEvent(typed, v.names) : null }, given ? { bits: bitsOf(given) } : null));
  it("uses the formula that fits, and otherwise adds the regions", () => {
    expect(line(venn, [1, 2, 3])).toBe(r`P(A\cupB)=P(A)+P(B)-P(A\capB)=0.5+0.4-0.2=0.7`);
    expect(line(venn, [1])).toBe(r`P(A\cap\overline{B})=P(A)-P(A\capB)=0.5-0.2=0.3`);
    expect(line(venn, [1], undefined, "A\\B")).toBe(r`P(A\setminusB)=P(A)-P(A\capB)=0.5-0.2=0.3`);
    expect(line(venn, [0, 2])).toBe(r`P(\overline{A})=1-P(A)=1-0.5=0.5`);
    expect(line(venn, [1, 3])).toBe("P(A)=0.3+0.2=0.5");
    expect(line(venn, [3])).toBe(r`P(A\capB)=0.2`);
    expect(line(venn, [1, 2])).toBe(r`P(\left(A\cap\overline{B}\right)\cup\left(\overline{A}\capB\right))=P(A\cap\overline{B})+P(\overline{A}\capB)=0.3+0.2=0.5`);
  });
  it("the outside is completed, and counts are divided by the total", () => {
    expect(line({ ...venn, values: ["", "0.3", "0.2", "0.2"] }, [0])).toBe(r`P(\overline{A\cupB})=1-P(A\cupB)=1-0.7=0.3`);
    const counts = { ...venn, values: ["10", "20", "15", "5"] };
    expect(line(counts, [1, 2, 3])).toBe(r`P(A\cupB)=P(A)+P(B)-P(A\capB)=\frac{25}{50}+\frac{20}{50}-\frac{5}{50}=\frac{4}{5}`);
    expect(line(counts, [3], [2, 3])).toBe(r`P(A\midB)=\frac{P(A\capB)}{P(B)}=\frac{5}{15+5}=\frac{5}{20}=\frac{1}{4}`);
    expect(() => line({ ...counts, values: ["", "20", "15", "5"] }, [3])).toThrow("מחוץ לעיגולים");
    expect(line({ ...counts, values: ["", "20", "15", "5"], framed: false }, [3])).toBe(r`P(A\capB)=\frac{5}{40}=\frac{1}{8}`);
  });
  it("with a condition, letters and an empty diagram", () => {
    expect(line(venn, [3], [2, 3])).toBe(r`P(A\midB)=\frac{P(A\capB)}{P(B)}=\frac{0.2}{0.2+0.2}=\frac{0.2}{0.4}=0.5`);
    expect(line({ ...venn, values: ["", "x", "0.2", "0.1"] }, [1, 2, 3])).toBe(r`P(A\cupB)=P(A)+P(B)-P(A\capB)=x+0.2+0.1`);
    expect(line({ ...venn, values: ["", "x", "0.2", "0.1"] }, [0, 2])).toBe(r`P(\overline{A})=1-P(A)=1-\left(x+0.1\right)`);
    expect(line({ ...venn, values: ["", "", "", ""] }, [1, 2, 3])).toBe(r`P(A\cupB)=P(A)+P(B)-P(A\capB)`);
    expect(() => line({ ...venn, values: ["0.3", "0.3", "0.3", "0.3"] }, [3])).toThrow("ולא 1");
    expect(() => line({ ...venn, values: ["", "0.5", "", "0.2"] }, [2])).toThrow("אין מספר");
    expect(() => line({ ...venn, values: ["0.5", "0.5", "0", "0"] }, [3], [2, 3])).toThrow("היא 0");
  });
  it("needs only the numbers of what was asked", () => {
    const only = (region: number) => ({ names: AB, values: [0, 1, 2, 3].map((i) => (i === region ? "0.3" : "")), framed: true });
    expect(plain(vennTex(only(0), { bits: 1 }, null))).toBe(r`P(\overline{A\cupB})=0.3`);
    expect(plain(vennTex(only(1), { bits: 2 }, null))).toBe(r`P(A\cap\overline{B})=0.3`);
  });
  it("counts what is outside of circles without a frame, when it was typed", () => {
    const open = { names: AB, values: ["", "0.3", "0.2", "0.2"], framed: false };
    const typed = (text: string, bits: number) => vennTex(open, { bits, typed: readEvent(text, AB) }, null);
    expect(typed("A'∩B'", 0)).toMatch(/=0\.3$/);
    expect(typed("(A∪B)'", 0)).toMatch(/=0\.3$/);
    expect(typed("Ω", 14)).toMatch(/=1$/);
    expect(vennTex(open, { bits: 0, typed: readEvent("A'", AB) }, { bits: 4, typed: readEvent("B'", AB) })).toContain("0.3");
  });
  it("three sets, against the sum of the regions", () => {
    const values = ["1/20", "3/20", "2/20", "4/20", "1/20", "2/20", "3/20", "4/20"];
    for (let bits = 1; bits < 256; bits++) {
      const tex = vennTex({ names: ABC, values, framed: true }, { bits }, null);
      const last = tex.split("=").pop()!.replace(/\\frac\{(\d+)\}\{(\d+)\}/, "$1/$2");
      const sum = values.reduce((s, v, i) => s + ((bits >> i) & 1 ? Number(v.split("/")[0]) / 20 : 0), 0);
      const got = parseProb(last);
      expect(got.kind === "number" ? got.value.n / got.value.d : NaN, tex).toBeCloseTo(sum, 9);
    }
    expect(plain(vennTex({ names: ABC, values, framed: true }, { bits: bitsOf([1, 2, 3, 4, 5, 6, 7]) }, null))).toContain(r`=P(A)+P(B)+P(C)-P(A\capB)-P(A\capC)-P(B\capC)+P(A\capB\capC)=`);
  });
});

describe("the regions as outlines", () => {
  const circle = (x: number, y: number, width = 240, height = 240) => ({ x: x - width / 2, y: y - height / 2, width, height });
  const area = (loop: readonly { x: number; y: number }[]) => Math.abs(loop.reduce((s, p, i) => { const q = loop[(i + 1) % loop.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2);
  it.each([[[circle(-75, 0), circle(75, 0)]], [[circle(-70, -40), circle(70, -40), circle(0, 80)]], [[circle(-75, 0, 300, 200), circle(75, 0, 300, 200)]]])("have the areas that points on a grid show", (circles) => {
    const found = outlines(circles);
    expect(found.size).toBe(2 ** circles.length);
    const frame = { x: -300, y: -300, width: 600, height: 600 };
    const seen = new Map<number, number>();
    for (let x = -299; x < 300; x += 2) for (let y = -299; y < 300; y += 2) { const m = regionAt(circles, { x, y }); seen.set(m, (seen.get(m) ?? 0) + 4); }
    for (const [mask, loops] of found) {
      expect(loops).toHaveLength(1);
      expect(Math.abs(area(mask ? loops[0] : around(frame, loops)) - seen.get(mask)!) / seen.get(mask)!).toBeLessThan(0.02);
    }
  });
});

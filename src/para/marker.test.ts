import { describe, expect, it } from "vitest";
import { parsePage } from "../writer/source";
import { textsOf, tinted, tintedAt, wordsOf } from "./marker";
import { parseInlines, parseParagraph, type Block, type Inline } from "./parse";

const r = String.raw;
const SAMPLES = [
  "גוף נזרק במהירות 5 מ' לשנייה, מגובה $h=20$ מטר.",
  "# תרגיל 3\nנתון **משולש** ישר זווית.\nמצאו את השטח.\n\n- ראשון $x$\n- שני",
  "א. מצאו את $f'(x)$\nב. חשבו:\n$$\\int_0^1 x\\,dx$$\nוהסבירו.",
  "לפני $$x^2$$ אחרי\nעוד שורה",
  "\t(1) סעיף קטן\n\t(2) ועוד אחד",
  "==מהירות $v=5$== ו-??הזמן??? וגם !!שימו לב!!",
];
const inlinesOf = (blocks: readonly Block[]): Inline[][] => blocks.flatMap((b) => (b.t === "display" ? [] : b.t === "list" ? b.items : [b.inlines]));
const words = (s: string, page = false) => wordsOf(s, page).map((w) => s.slice(w.from, w.to));
/** Marks a piece of the text by what is written in it. */
const mark = (source: string, piece: string, tint: number | null, page = false) => tinted(source, page, source.indexOf(piece), source.indexOf(piece) + piece.length, tint)?.value;

describe("the marker in a source", () => {
  const read = (s: string) => parseInlines(s);
  it("reads the three markers, with formulas and bold text inside", () => {
    expect(read("==מהירות $v$== ו-??הזמן??")).toEqual([{ t: "text", v: "מהירות ", tint: 0 }, { t: "math", latex: "v", tint: 0 }, { t: "text", v: " ו-" }, { t: "text", v: "הזמן", tint: 1 }]);
    expect(read("!!שימו **לב**!!")).toEqual([{ t: "text", v: "שימו ", tint: 2 }, { t: "text", v: "לב", bold: true, tint: 2 }]);
  });
  it.each(["a == b == c", "מה?? באמת??", "נכון!! כן!!", "x==5", "====", "??", "!! !!", "מה???", "מה??? למה???", "if (a==b && c==d)", "5!!=15 ו-7!!=105", r`\$==`])("leaves %s as it is", (s) => expect(read(s).every((x) => x.tint === undefined)).toBe(true));
  it("keeps the question mark of the words", () => expect(read("??מה השטח???")).toEqual([{ t: "text", v: "מה השטח?", tint: 1 }]));
  it("doesn't look inside formulas", () => {
    expect(read(r`==אם $x==5$ אז==`)).toHaveLength(3);
    expect(read(r`$a==b$ וגם $c==d$`).every((x) => x.tint === undefined)).toBe(true);
  });
});

describe("the texts and the words of a source", () => {
  it.each(SAMPLES)("are what the paragraph reads: %s", (s) => {
    const flat = (list: Inline[][]) => list.map((x) => x.map((i) => (i.t === "math" ? `$${i.latex}$` : i.v)).join("").replace(/\s+/g, " ").trim());
    expect(flat(textsOf(s).map((x) => parseInlines(s.slice(x.from, x.to))))).toEqual(flat(inlinesOf(parseParagraph(s))));
    expect(flat(textsOf(s, true).map((x) => parseInlines(s.slice(x.from, x.to))))).toEqual(flat(inlinesOf(parsePage(s)).filter((x) => x.some((i) => i.t === "math" || i.v.trim()))));
  });
  it("takes a word without its commas, and with its formula", () => {
    expect(words("גוף (כבד), במהירות ו-$v=5$, ס\"מ.")).toEqual(["גוף", "כבד", "במהירות", "ו-$v=5$", 'ס"מ']);
    expect(words("## מה **השטח**?")).toEqual(["מה", "השטח", "?"]);
    expect(words("נתון:\n$$x=1$$\nו-==זה==")).toEqual(["נתון", "ו-", "זה"]);
  });
});

describe("marking", () => {
  const s = SAMPLES[0];
  it("puts the signs around the words", () => {
    expect(mark(s, "במהירות 5 מ'", 0)).toBe("גוף נזרק ==במהירות 5 מ'== לשנייה, מגובה $h=20$ מטר.");
    expect(mark(s, "$h=20$ מטר", 2)).toBe("גוף נזרק במהירות 5 מ' לשנייה, מגובה !!$h=20$ מטר!!.");
    expect(mark(s, " נזרק ", 1)).toBe("גוף ??נזרק?? במהירות 5 מ' לשנייה, מגובה $h=20$ מטר.");
    expect(mark(s, "h=", 0)).toContain("==$h=20$==");
  });
  it("takes them off, joins words that stand together, and changes the marker", () => {
    const one = mark(s, "גוף", 0)!;
    const two = mark(one, "נזרק", 0)!;
    expect(two).toMatch(/^==גוף נזרק== במהירות/);
    expect(mark(two, "נזרק", 1)).toMatch(/^==גוף== \?\?נזרק\?\? במהירות/);
    expect(mark(two, "גוף", 0)).toMatch(/^גוף ==נזרק== במהירות/);
    expect(mark(two, "גוף נזרק", 0)).toBe(s);
    expect(mark(two, "גוף נזרק", null)).toBe(s);
  });
  it("goes over lines, titles and bold text", () => {
    expect(tinted(SAMPLES[1], false, 0, SAMPLES[1].length, 0)!.value).toBe("# ==תרגיל 3==\n==נתון **משולש** ישר זווית.\nמצאו את השטח.==\n\n- ==ראשון $x$==\n- ==שני==");
    expect(tinted(SAMPLES[2], true, 0, SAMPLES[2].length, 1)!.value).toBe("א. ??מצאו את $f'(x)$??\nב. ??חשבו:??\n$$\\int_0^1 x\\,dx$$\n??והסבירו.??");
    expect(mark("**משולש** ישר", "משולש", 0)).toBe("**==משולש==** ישר");
  });
  it("gives the place after the marked words, and nothing where there are no words", () => {
    const next = tinted(s, false, 4, 8, 0)!;
    expect(next.value.slice(0, next.at)).toBe("גוף ==נזרק==");
    expect(tinted("א   ב", false, 2, 3, 0)).toBeNull();
    expect(tinted("$$x$$", false, 0, 5, 0)).toBeNull();
  });
  it("takes the whole marker off from the place where the caret was left", () => {
    const once = tintedAt("אחד שני שלוש ==ארבע==", false, 4, 12, 0)!;
    expect(once.value).toBe("אחד ==שני שלוש ארבע==");
    const two = tintedAt("אחד שני שלוש", false, 4, 12, 2)!;
    expect(tintedAt(two.value, false, two.at, two.at, 2)!.value).toBe("אחד שני שלוש");
    expect(tintedAt("==אחד== שני ==שלוש==", false, 10, 10, 0)!.value).toBe("==אחד שני שלוש==");
    expect(tintedAt("==אחד== שני ==שלוש==", false, 3, 3, 0)!.value).toBe("אחד שני ==שלוש==");
  });
  it("marks the word of the caret", () => {
    expect(tintedAt("שלום לכם", false, 2, 2, 0)!.value).toBe("==שלום== לכם");
    expect(tintedAt("שלום   לכם", false, 6, 6, 0)).toBeNull();
    expect(tintedAt("שלום לכם", false, 5, 7, 1)!.value).toBe("שלום ??לכ??ם");
  });
  it("is read back as it was marked, for every word", () => {
    for (const source of SAMPLES.slice(0, 5))
      for (const page of [false, true])
        for (const w of wordsOf(source, page)) {
          const { value } = tinted(source, page, w.from, w.to, 1)!;
          const all = inlinesOf(page ? parsePage(value) : parseParagraph(value)).flat().filter((x) => x.tint === 1);
          expect(all.length).toBeGreaterThan(0);
          expect(value.replaceAll("??", "")).toBe(source);
        }
  });
});

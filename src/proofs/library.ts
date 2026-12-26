import { along, foot as footOf, mid, type P } from "../draw/figures";
import {
  ang, angleIs, angleLess, angleSum, both, commonAngle, common, cong, eq, half, par, perp, plus, prod, ratio, right, say, shape, sim, twice,
  type Claim, type Points, type Pt,
} from "./claims";
import type { Scene } from "./figure";

/**
 * Ready proofs. A figure is built from a few numbers, so every claim can be checked on several figures and not only
 * on one that happens to be nice.
 */
export interface Row { claim: Claim; reason: string; by?: number[] }
export type Topic = "congruence" | "similarity" | "quads" | "circle";
export const TOPICS: readonly (readonly [Topic, string])[] = [["congruence", "חפיפת משולשים"], ["similarity", "דמיון ותלס"], ["quads", "מרובעים"], ["circle", "מעגל"]];
export interface Proof {
  id: string;
  topic: Topic;
  title: string;
  given: string;
  prove: Claim;
  /** What the drawing looks like: two or three numbers, and a few sets of them. */
  build: (v: number[]) => Points;
  variants: number[][];
  scene: Omit<Scene, "points">;
  rows: Row[];
}
const row = (claim: Claim, reason: string, by?: number[]): Row => ({ claim, reason, by });
const rad = Math.PI / 180;
const foot = (p: Pt, a: Pt, b: Pt): Pt => footOf(p as P, a as P, b as P);
/** On the unit circle around the origin. */
const on = (deg: number, r = 1): Pt => [r * Math.cos(deg * rad), r * Math.sin(deg * rad)];
/** The point where two lines cross. */
export function meet(a: Pt, b: Pt, c: Pt, d: Pt): Pt {
  const [u, w] = [[b[0] - a[0], b[1] - a[1]], [d[0] - c[0], d[1] - c[1]]];
  const t = ((c[0] - a[0]) * w[1] - (c[1] - a[1]) * w[0]) / (u[0] * w[1] - u[1] * w[0]);
  return [a[0] + t * u[0], a[1] + t * u[1]];
}
const turn = (p: Pt, around: Pt, deg: number): Pt => {
  const [x, y] = [p[0] - around[0], p[1] - around[1]];
  const [c, s] = [Math.cos(deg * rad), Math.sin(deg * rad)];
  return [around[0] + x * c - y * s, around[1] + x * s + y * c];
};
/** Where the bisector of the angle at a meets bc. */
const bisect = (a: Pt, b: Pt, c: Pt): Pt => {
  const [x, y] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - a[0], c[1] - a[1])];
  return along(b as P, c as P, x / (x + y));
};
const isos = ([h]: number[]) => ({ A: [0, h] as Pt, B: [-1, 0] as Pt, C: [1, 0] as Pt });
const tri = ([x, y]: number[]) => ({ A: [x, y] as Pt, B: [0, 0] as Pt, C: [4, 0] as Pt });
const ISOS = [[1.7], [1.25], [2.2]];
const TRI = [[1.2, 2.8], [2.6, 3], [1.7, 2.3]];
/** A parallelogram ABCD, with A at the bottom left. */
const slanted = ([w, x, y]: number[]) => ({ A: [0, 0] as Pt, B: [w, 0] as Pt, C: [w + x, y] as Pt, D: [x, y] as Pt });
const SLANTED = [[4, 1.2, 2.4], [3.4, 1.7, 2.2], [4.4, 0.8, 2.8]];

const CONGRUENCE: Proof[] = [
  {
    id: "isosceles-base", topic: "congruence", title: "זוויות הבסיס במשולש שווה שוקיים שוות",
    given: "AB = AC", prove: ang("ABC", "ACB"), build: (v) => ({ ...isos(v), D: [0, 0] }), variants: ISOS,
    scene: { lines: "AB AC BC", extra: "AD" },
    rows: [
      row(eq("AB", "AC"), "נתון"), row(ang("BAD", "CAD"), "בניית עזר: AD חוצה את הזווית ∠BAC"), row(common("AD"), "צלע משותפת"),
      row(cong("ABD", "ACD"), "חפיפה לפי צ.ז.צ", [1, 2, 3]), row(ang("ABC", "ACB"), "זוויות מתאימות במשולשים חופפים", [4]),
    ],
  },
  {
    id: "isosceles-medians", topic: "congruence", title: "התיכונים לשוקיים שווים",
    given: "AB = AC, BE ו-CF תיכונים", prove: eq("BE", "CF"), build: (v) => { const t = isos(v); return { ...t, E: mid(t.A, t.C), F: mid(t.A, t.B) }; }, variants: ISOS,
    scene: { lines: "AB AC BC BE CF" },
    rows: [
      row(eq("AB", "AC"), "נתון"), row(both(half("AE", "AC"), half("AF", "AB")), "BE ו-CF תיכונים (נתון)"), row(eq("AE", "AF"), "חצאים של צלעות שוות", [1, 2]),
      row(commonAngle("BAE", "CAF"), "זווית משותפת"), row(cong("ABE", "ACF"), "חפיפה לפי צ.ז.צ", [1, 3, 4]), row(eq("BE", "CF"), "צלעות מתאימות במשולשים חופפים", [5]),
    ],
  },
  {
    id: "isosceles-heights", topic: "congruence", title: "הגבהים לשוקיים שווים",
    given: "AB = AC, BE ⊥ AC, CF ⊥ AB", prove: eq("BE", "CF"), build: (v) => { const t = isos(v); return { ...t, E: foot(t.B, t.A, t.C), F: foot(t.C, t.A, t.B) }; }, variants: ISOS,
    scene: { lines: "AB AC BC BE CF" },
    rows: [
      row(eq("AB", "AC"), "נתון"), row(right("AEB", "AFC"), "BE ו-CF גבהים (נתון)"), row(commonAngle("BAE", "CAF"), "זווית משותפת"),
      row(ang("ABE", "ACF"), "השלמה ל-180° במשולש", [2, 3]), row(cong("ABE", "ACF"), "חפיפה לפי ז.צ.ז", [1, 3, 4]), row(eq("BE", "CF"), "צלעות מתאימות במשולשים חופפים", [5]),
    ],
  },
  {
    id: "bisector-point", topic: "congruence", title: "נקודה על חוצה זווית נמצאת במרחק שווה מהשוקיים",
    given: "BD חוצה את הזווית ∠ABC, DE ⊥ AB, DF ⊥ BC", prove: eq("DE", "DF"),
    build: ([a, d]) => { const [A, B, C, D]: Pt[] = [on(a, 4), [0, 0], [4, 0], on(a / 2, d)]; return { A, B, C, D, E: foot(D, A, B), F: foot(D, B, C) }; }, variants: [[58, 3.2], [74, 2.8], [44, 3.6]],
    scene: { lines: "BA BC BD DE DF" },
    rows: [
      row(ang("EBD", "FBD"), "BD חוצה זווית (נתון)"), row(right("BED", "BFD"), "נתון"), row(ang("BDE", "BDF"), "השלמה ל-180° במשולש", [1, 2]), row(common("BD"), "צלע משותפת"),
      row(cong("BED", "BFD"), "חפיפה לפי ז.צ.ז", [1, 3, 4]), row(eq("DE", "DF"), "צלעות מתאימות במשולשים חופפים", [5]),
    ],
  },
  {
    id: "perp-bisector", topic: "congruence", title: "נקודה על האנך האמצעי נמצאת במרחק שווה מקצות הקטע",
    given: "M אמצע AB, PM ⊥ AB", prove: eq("PA", "PB"), build: ([h]) => ({ A: [-1.6, 0], B: [1.6, 0], M: [0, 0], P: [0, h] }), variants: [[2.2], [1.6], [2.9]],
    scene: { lines: "AB PM PA PB" },
    rows: [
      row(eq("AM", "BM"), "M אמצע הקטע AB (נתון)"), row(right("AMP", "BMP"), "PM ⊥ AB (נתון)"), row(common("PM"), "צלע משותפת"),
      row(cong("AMP", "BMP"), "חפיפה לפי צ.ז.צ", [1, 2, 3]), row(eq("PA", "PB"), "צלעות מתאימות במשולשים חופפים", [4]),
    ],
  },
  {
    id: "bisecting-segments", topic: "congruence", title: "שני קטעים שחוצים זה את זה, והישרים בין הקצוות מקבילים",
    given: "AO = OB, CO = OD", prove: par("AC", "BD"), build: ([a, x, y]) => ({ O: [0, 0], A: [-a, 0], B: [a, 0], C: [-x, y], D: [x, -y] }), variants: [[2, 1, 1.5], [1.8, -0.4, 1.7], [2.2, 1.6, 1.4]],
    scene: { lines: "AB CD AC BD" },
    rows: [
      row(eq("AO", "BO"), "נתון"), row(eq("CO", "DO"), "נתון"), row(ang("AOC", "BOD"), "זוויות קודקודיות שוות"), row(cong("AOC", "BOD"), "חפיפה לפי צ.ז.צ", [1, 2, 3]),
      row(ang("CAO", "DBO"), "זוויות מתאימות במשולשים חופפים", [4]), row(par("AC", "BD"), "זוויות מתחלפות שוות, ולכן הישרים מקבילים", [5]),
    ],
  },
  {
    id: "equilateral-outside", topic: "congruence", title: "משולשים שווי צלעות על שתי צלעות של משולש",
    given: "△ABD ו-△ACE שווי צלעות, מחוץ ל-△ABC", prove: eq("DC", "BE"),
    build: (v) => { const { A, B, C } = tri(v); return { A, B, C, D: turn(B, A, -60), E: turn(C, A, 60) }; }, variants: [[1.4, 2.6], [2.2, 2.9], [1.8, 2.4]],
    scene: { lines: "AB AC BC AD BD AE CE DC BE" },
    rows: [
      row(both(eq("AD", "AB"), eq("AC", "AE")), "צלעות במשולש שווה צלעות (נתון)"), row(both(right("DAB"), right("CAE"), "∠DAB = ∠CAE = 60°"), "זווית במשולש שווה צלעות"),
      row(both(angleIs("DAC", ["DAB", "BAC"]), angleIs("BAE", ["BAC", "CAE"]), "∠DAC = 60° + ∠BAC = ∠BAE"), "חיבור זוויות", [2]), row(ang("DAC", "BAE"), "כלל המעבר", [3]),
      row(cong("DAC", "BAE"), "חפיפה לפי צ.ז.צ", [1, 4]), row(eq("DC", "BE"), "צלעות מתאימות במשולשים חופפים", [5]),
    ],
  },
];
// the angles of 60° are marked like other angles
{
  const r = CONGRUENCE[6].rows[1];
  r.claim = { ...ang("DAB", "CAE"), text: "∠DAB = ∠CAE = 60°" };
}

const thales = ([x, y, t]: number[]) => { const p = tri([x, y]); return { ...p, D: along(p.A, p.B, t), E: along(p.A, p.C, t) }; };
const rightTop = ([x]: number[]) => { const h = Math.sqrt(x * (5 - x)); return { A: [0, 0] as Pt, B: [5, 0] as Pt, C: [x, h] as Pt, D: [x, 0] as Pt }; };
const SIMILARITY: Proof[] = [
  {
    id: "parallel-in-triangle", topic: "similarity", title: "ישר שמקביל לצלע חותך משולש דומה",
    given: "DE ∥ BC, D על AB ו-E על AC", prove: ratio("AD/AB", "AE/AC", "DE/BC"), build: thales, variants: [[1.2, 3, 0.55], [2.4, 3, 0.4], [1.7, 2.6, 0.65]],
    scene: { lines: "AB AC BC DE" },
    rows: [
      row(par("DE", "BC"), "נתון"), row(ang("ADE", "ABC"), "זוויות מתאימות בין מקבילים", [1]), row(commonAngle("DAE", "BAC"), "זווית משותפת"),
      row(sim("ADE", "ABC"), "דמיון לפי ז.ז", [2, 3]), row(ratio("AD/AB", "AE/AC", "DE/BC"), "יחס הצלעות במשולשים דומים", [4]),
    ],
  },
  {
    id: "midline", topic: "similarity", title: "קטע האמצעים במשולש מקביל לצלע ושווה למחציתה",
    given: "D אמצע AB, E אמצע AC", prove: both(par("DE", "BC"), half("DE", "BC")), build: ([x, y]) => thales([x, y, 0.5]), variants: TRI,
    scene: { lines: "AB AC BC DE" },
    rows: [
      row(ratio("AD/AB", "AE/AC", "1/2"), "D ו-E אמצעי הצלעות (נתון)"), row(commonAngle("DAE", "BAC"), "זווית משותפת"), row(sim("ADE", "ABC"), "דמיון לפי צ.ז.צ", [1, 2]),
      row(ang("ADE", "ABC"), "זוויות מתאימות במשולשים דומים", [3]), row(par("DE", "BC"), "זוויות מתאימות שוות, ולכן הישרים מקבילים", [4]),
      row(ratio("DE/BC", "AD/AB", "1/2"), "יחס הצלעות במשולשים דומים", [1, 3]), row(both(par("DE", "BC"), half("DE", "BC")), "מתוך היחס", [5, 6]),
    ],
  },
  {
    id: "trapezoid-diagonals", topic: "similarity", title: "האלכסונים בטרפז יוצרים משולשים דומים",
    given: "AB ∥ CD, האלכסונים נפגשים ב-O", prove: prod("AO·DO", "BO·CO"),
    build: ([a, x, w]) => { const [A, B, C, D]: Pt[] = [[0, 0], [a, 0], [x + w, 2.4], [x, 2.4]]; return { A, B, C, D, O: meet(A, C, B, D) }; }, variants: [[4.4, 0.9, 2], [4, 1.6, 2.2], [4.6, 0.6, 2.6]],
    scene: { lines: "AB BC CD DA AC BD" },
    rows: [
      row(par("AB", "CD"), "נתון"), row(ang("OAB", "OCD"), "זוויות מתחלפות בין מקבילים", [1]), row(ang("OBA", "ODC"), "זוויות מתחלפות בין מקבילים", [1]),
      row(sim("OAB", "OCD"), "דמיון לפי ז.ז", [2, 3]), row(ratio("AO/CO", "BO/DO"), "יחס הצלעות במשולשים דומים", [4]), row(prod("AO·DO", "BO·CO"), "כפל בהצלבה", [5]),
    ],
  },
  {
    id: "altitude-mean", topic: "similarity", title: "הגובה ליתר הוא הממוצע הגאומטרי של ההיטלים",
    given: "∠ACB = 90°, CD ⊥ AB", prove: prod("CD²", "AD·DB"), build: rightTop, variants: [[1.6], [1.1], [3.2]], scene: { lines: "AB BC CA CD" },
    rows: [
      row(right("ACB"), "נתון"), row(right("ADC", "CDB"), "CD גובה (נתון)"), row(angleLess("ACD", 90, "CAD"), "השלמה ל-180° במשולש ACD", [2]),
      row(angleLess("CBD", 90, "CAD"), "השלמה ל-180° במשולש ABC", [1]), row(ang("ACD", "CBD"), "כלל המעבר", [3, 4]), row(sim("ACD", "CBD"), "דמיון לפי ז.ז", [2, 5]),
      row(ratio("AD/CD", "CD/BD"), "יחס הצלעות במשולשים דומים", [6]), row(prod("CD²", "AD·DB"), "כפל בהצלבה", [7]),
    ],
  },
  {
    id: "leg-mean", topic: "similarity", title: "ניצב הוא הממוצע הגאומטרי של היתר וההיטל שלו",
    given: "∠ACB = 90°, CD ⊥ AB", prove: prod("AC²", "AD·AB"), build: rightTop, variants: [[1.6], [2.2], [3.2]], scene: { lines: "AB BC CA CD" },
    rows: [
      row(right("ACB"), "נתון"), row(right("ADC"), "CD גובה (נתון)"), row(commonAngle("CAD", "BAC"), "זווית משותפת"), row(sim("ACD", "ABC"), "דמיון לפי ז.ז", [1, 2, 3]),
      row(ratio("AC/AB", "AD/AC"), "יחס הצלעות במשולשים דומים", [4]), row(prod("AC²", "AD·AB"), "כפל בהצלבה", [5]),
    ],
  },
  {
    id: "bisector-theorem", topic: "similarity", title: "משפט חוצה הזווית",
    given: "AD חוצה את הזווית ∠BAC", prove: ratio("BD/DC", "AB/AC"),
    build: (v) => { const { A, B, C } = tri(v); const D = bisect(A, B, C); const k = Math.hypot(4 - v[0], v[1]) / Math.hypot(v[0], v[1]); return { A, B, C, D, E: [A[0] * (1 + k), A[1] * (1 + k)] }; }, variants: [[1.4, 2.7], [1.1, 2.4], [1.9, 2.6]],
    scene: { lines: "AB AC BC AD", extra: "AE CE" },
    rows: [
      row(ang("BAD", "DAC"), "AD חוצה זווית (נתון)"), row(par("CE", "AD"), "בניית עזר: דרך C מקביל ל-AD, עד המשך BA ב-E"), row(ang("BAD", "AEC"), "זוויות מתאימות בין מקבילים", [2]),
      row(ang("DAC", "ACE"), "זוויות מתחלפות בין מקבילים", [2]), row(ang("AEC", "ACE"), "כלל המעבר", [1, 3, 4]), row(eq("AE", "AC"), "מול זוויות שוות נמצאות צלעות שוות", [5]),
      row(ratio("BD/DC", "AB/AE"), "משפט תלס במשולש BCE", [2]), row(ratio("BD/DC", "AB/AC"), "הצבה", [6, 7]),
    ],
  },
  {
    id: "two-altitudes", topic: "similarity", title: "שני גבהים ומכפלות שוות",
    given: "BE ⊥ AC, CF ⊥ AB", prove: prod("AE·AC", "AF·AB"), build: (v) => { const { A, B, C } = tri(v); return { A, B, C, E: foot(B, A, C), F: foot(C, A, B) }; }, variants: [[1.4, 3.4], [2.3, 3.2], [1.8, 2.9]],
    scene: { lines: "AB AC BC BE CF" },
    rows: [
      row(right("AEB", "AFC"), "BE ו-CF גבהים (נתון)"), row(commonAngle("BAE", "CAF"), "זווית משותפת"), row(sim("ABE", "ACF"), "דמיון לפי ז.ז", [1, 2]),
      row(ratio("AE/AF", "AB/AC"), "יחס הצלעות במשולשים דומים", [3]), row(prod("AE·AC", "AF·AB"), "כפל בהצלבה", [4]),
    ],
  },
];

const QUADS: Proof[] = [
  {
    id: "parallelogram-diagonals", topic: "quads", title: "אלכסוני המקבילית חוצים זה את זה",
    given: "ABCD מקבילית, האלכסונים נפגשים ב-O", prove: both(eq("AO", "CO"), eq("BO", "DO")), build: (v) => { const p = slanted(v); return { ...p, O: mid(p.A, p.C) }; }, variants: SLANTED,
    scene: { lines: "AB BC CD DA AC BD" },
    rows: [
      row(eq("AB", "CD"), "צלעות נגדיות במקבילית שוות"), row(par("AB", "CD"), "ABCD מקבילית (נתון)"), row(ang("OAB", "OCD"), "זוויות מתחלפות בין מקבילים", [2]), row(ang("OBA", "ODC"), "זוויות מתחלפות בין מקבילים", [2]),
      row(cong("OAB", "OCD"), "חפיפה לפי ז.צ.ז", [1, 3, 4]), row(both(eq("AO", "CO"), eq("BO", "DO")), "צלעות מתאימות במשולשים חופפים", [5]),
    ],
  },
  {
    id: "parallelogram-heights", topic: "quads", title: "אנכים לאלכסון של מקבילית יוצרים מקבילית",
    given: "ABCD מקבילית, AE ⊥ BD, CF ⊥ BD", prove: say("AECF מקבילית", [{ kind: "side", name: "AE", group: 0 }, { kind: "side", name: "CF", group: 0 }, { kind: "side", name: "AF", group: 1 }, { kind: "side", name: "CE", group: 1 }], (p) => par("AF", "CE").holds(p) && par("AE", "CF").holds(p)),
    build: (v) => { const p = slanted(v); return { ...p, E: foot(p.A, p.B, p.D), F: foot(p.C, p.B, p.D) }; }, variants: [[4, 1.2, 2.4], [4.4, 0.8, 2.8], [4.2, 0.4, 2.6]],
    scene: { lines: "AB BC CD DA BD AE CF", extra: "AF CE" },
    rows: [
      row(eq("AD", "BC"), "צלעות נגדיות במקבילית שוות"), row(ang("ADE", "CBF"), "זוויות מתחלפות, AD ∥ BC"), row(right("AED", "CFB"), "נתון"), row(ang("DAE", "BCF"), "השלמה ל-180° במשולש", [2, 3]),
      row(cong("ADE", "CBF"), "חפיפה לפי ז.צ.ז", [1, 2, 4]), row(eq("AE", "CF"), "צלעות מתאימות במשולשים חופפים", [5]), row(par("AE", "CF"), "שני אנכים לאותו ישר מקבילים", [3]),
      row(say("AECF מקבילית", [{ kind: "side", name: "AE", group: 0 }, { kind: "side", name: "CF", group: 0 }], (p) => par("AF", "CE").holds(p)), "זוג צלעות נגדיות שוות ומקבילות", [6, 7]),
    ],
  },
  {
    id: "rhombus-diagonals", topic: "quads", title: "אלכסוני המעוין מאונכים זה לזה",
    given: "ABCD מעוין, האלכסונים נפגשים ב-O", prove: perp("AC", "BD", "AOB"), build: ([a, b]) => ({ A: [-a, 0], B: [0, -b], C: [a, 0], D: [0, b], O: [0, 0] }), variants: [[2.4, 1.5], [2, 1.7], [1.6, 2.2]],
    scene: { lines: "AB BC CD DA AC BD" },
    rows: [
      row(eq("AB", "AD"), "כל הצלעות במעוין שוות"), row(eq("BO", "DO"), "האלכסונים במקבילית חוצים זה את זה"), row(common("AO"), "צלע משותפת"), row(cong("ABO", "ADO"), "חפיפה לפי צ.צ.צ", [1, 2, 3]),
      row(ang("AOB", "AOD"), "זוויות מתאימות במשולשים חופפים", [4]), row(angleSum(["AOB", "AOD"], 180), "זוויות צמודות משלימות ל-180°"), row(right("AOB"), "שתי זוויות שוות שסכומן 180°", [5, 6]), row(perp("AC", "BD", "AOB"), "הגדרת ניצבות", [7]),
    ],
  },
  {
    id: "rectangle-diagonals", topic: "quads", title: "אלכסוני המלבן שווים",
    given: "ABCD מלבן", prove: eq("AC", "BD"), build: ([w, h]) => slanted([w, 0, h]), variants: [[4, 2.4], [3.4, 2.8], [4.4, 1.8]], scene: { lines: "AB BC CD DA AC BD" },
    rows: [
      row(eq("AB", "CD"), "צלעות נגדיות במלבן שוות"), row(common("BC"), "צלע משותפת"), row(right("ABC", "DCB"), "זוויות של מלבן"), row(cong("ABC", "DCB"), "חפיפה לפי צ.ז.צ", [1, 2, 3]),
      row(eq("AC", "BD"), "צלעות מתאימות במשולשים חופפים", [4]),
    ],
  },
  {
    id: "isosceles-trapezoid", topic: "quads", title: "האלכסונים בטרפז שווה שוקיים שווים",
    given: "AB ∥ CD, AD = BC", prove: eq("AC", "BD"), build: ([a, c, h]) => ({ A: [-a, 0], B: [a, 0], C: [c, h], D: [-c, h] }), variants: [[2.2, 1.1, 2], [2, 1.4, 2.3], [2.4, 0.8, 1.8]], scene: { lines: "AB BC CD DA AC BD" },
    rows: [
      row(eq("AD", "BC"), "נתון"), row(common("AB"), "צלע משותפת"), row(ang("DAB", "CBA"), "זוויות הבסיס בטרפז שווה שוקיים שוות", [1]), row(cong("DAB", "CBA"), "חפיפה לפי צ.ז.צ", [1, 2, 3]),
      row(eq("BD", "AC"), "צלעות מתאימות במשולשים חופפים", [4]),
    ],
  },
  {
    id: "midpoints", topic: "quads", title: "אמצעי הצלעות של מרובע יוצרים מקבילית",
    given: "E, F, G, H אמצעי הצלעות של המרובע ABCD", prove: say("EFGH מקבילית", [{ kind: "side", name: "EF", group: 0 }, { kind: "side", name: "HG", group: 0 }], (p) => par("EF", "HG").holds(p) && par("EH", "FG").holds(p)),
    build: ([x, y, z, w]) => { const [A, B, C, D]: P[] = [[0, 0], [4, -0.4], [x, y], [z, w]]; return { A, B, C, D, E: mid(A, B), F: mid(B, C), G: mid(C, D), H: mid(D, A) }; }, variants: [[4.6, 2.6, 0.8, 3.4], [3.8, 3, 0.4, 2.2], [5, 2, 1.6, 3]],
    scene: { lines: "AB BC CD DA EF FG GH HE", extra: "AC" },
    rows: [
      row(both(par("EF", "AC"), half("EF", "AC")), "קטע אמצעים במשולש ABC (נתון)"), row(both(par("HG", "AC"), half("HG", "AC")), "קטע אמצעים במשולש ADC (נתון)"),
      row(par("EF", "HG"), "שניהם מקבילים ל-AC", [1, 2]), row(eq("EF", "HG"), "שניהם שווים למחצית AC", [1, 2]),
      row(say("EFGH מקבילית", [{ kind: "side", name: "EF", group: 0 }, { kind: "side", name: "HG", group: 0 }], (p) => par("EH", "FG").holds(p)), "זוג צלעות נגדיות שוות ומקבילות", [3, 4]),
    ],
  },
  {
    id: "hypotenuse-median", topic: "quads", title: "התיכון ליתר שווה למחצית היתר",
    given: "∠ACB = 90°, D אמצע AB", prove: half("CD", "AB"), build: ([a, b]) => ({ A: [0, b], B: [a, 0], C: [0, 0], D: [a / 2, b / 2], E: [a, b] }), variants: [[4, 2.6], [3, 3.2], [4.2, 2]],
    scene: { lines: "AB BC CA CD", extra: "DE AE BE" },
    rows: [
      row(eq("AD", "BD"), "D אמצע היתר (נתון)"), row(eq("CD", "DE"), "בניית עזר: מאריכים את CD ב-DE = CD"), row(say("ACBE מקבילית", [shape("ACBE")], (p) => par("AC", "BE").holds(p) && par("CB", "AE").holds(p)), "האלכסונים חוצים זה את זה", [1, 2]),
      row(right("ACB"), "נתון"), row(say("ACBE מלבן", [shape("ACBE"), { kind: "right", name: "ACB", group: 1 }], (p) => right("CBE").holds(p)), "מקבילית עם זווית ישרה", [3, 4]), row(eq("CE", "AB"), "אלכסוני המלבן שווים", [5]),
      row(half("CD", "CE"), "D אמצע CE", [2]), row(half("CD", "AB"), "הצבה", [6, 7]),
    ],
  },
  {
    id: "trapezoid-midline", topic: "quads", title: "קטע האמצעים בטרפז שווה למחצית סכום הבסיסים",
    given: "AB ∥ CD, E אמצע AD, F אמצע BC", prove: say("EF = ½(AB + CD)", [{ kind: "side", name: "EF", group: 0 }, { kind: "side", name: "AB", group: 1 }, { kind: "side", name: "CD", group: 1 }], (p) => plus("DG", "DC", "AB").holds(p) && half("EF", "DG").holds(p)),
    build: ([a, x, c]) => { const [A, B, C, D]: P[] = [[x, 2.4], [x + a, 2.4], [c, 0], [0, 0]]; return { A, B, C, D, E: mid(A, D), F: mid(B, C), G: [c + a, 0] }; }, variants: [[1.8, 0.8, 3.6], [2.2, 0.6, 3.4], [1.5, 1.2, 4]],
    scene: { lines: "AB BC CD DA EF", extra: "AG CG" },
    rows: [
      row(say("AF נפגש עם המשך DC ב-G", [{ kind: "side", name: "AG", group: 0 }], (p) => plus("AG", "AF", "FG").holds(p)), "בניית עזר"), row(eq("BF", "CF"), "F אמצע BC (נתון)"), row(ang("AFB", "GFC"), "זוויות קודקודיות שוות", [1]), row(ang("ABF", "GCF"), "זוויות מתחלפות, AB ∥ DG", [1]),
      row(cong("ABF", "GCF"), "חפיפה לפי ז.צ.ז", [2, 3, 4]), row(both(eq("AF", "GF"), eq("AB", "CG")), "צלעות מתאימות במשולשים חופפים", [5]), row(half("EF", "DG"), "EF קטע אמצעים במשולש ADG", [6]),
      row(both(plus("DG", "DC", "CG"), eq("CG", "AB"), "DG = DC + CG = DC + AB"), "חיבור קטעים", [6]),
      row(say("EF = ½(AB + CD)", [{ kind: "side", name: "EF", group: 0 }, { kind: "side", name: "AB", group: 1 }, { kind: "side", name: "CD", group: 1 }]), "הצבה", [7, 8]),
    ],
  },
];

/** A point outside the circle, with its tangents. */
const outside = (d: number) => { const t = (Math.acos(1 / d) * 180) / Math.PI; return { P: [d, 0] as Pt, up: on(t), down: on(-t) }; };
/** The second point of the circle on the line from p at this angle. */
const cut = (p: Pt, deg: number): [Pt, Pt] => {
  const u: Pt = [Math.cos(deg * rad), Math.sin(deg * rad)];
  const b = p[0] * u[0] + p[1] * u[1];
  const s = Math.sqrt(b * b - (p[0] ** 2 + p[1] ** 2 - 1));
  return [[p[0] + (-b - s) * u[0], p[1] + (-b - s) * u[1]], [p[0] + (-b + s) * u[0], p[1] + (-b + s) * u[1]]];
};
const O: Pt = [0, 0];
const CIRCLE: Proof[] = [
  {
    id: "central-angle", topic: "circle", title: "זווית מרכזית גדולה פי 2 מזווית היקפית (כשהמרכז על שוק)",
    given: "O מרכז המעגל, AB קוטר, C על המעגל", prove: twice("BOC", "BAC"), build: ([c]) => ({ O, A: on(180), B: on(0), C: on(c) }), variants: [[64], [98], [40]],
    scene: { lines: "AB AC OC", circles: [["O", "A"]] },
    rows: [
      row(eq("OA", "OC"), "רדיוסים באותו מעגל"), row(ang("OAC", "OCA"), "זוויות הבסיס במשולש שווה שוקיים", [1]), row(angleIs("BOC", ["OAC", "OCA"]), "זווית חיצונית למשולש שווה לסכום שתי הזוויות שאינן צמודות לה"),
      row(twice("BOC", "BAC"), "הצבה", [2, 3]),
    ],
  },
  {
    id: "diameter-angle", topic: "circle", title: "זווית היקפית שנשענת על קוטר היא ישרה",
    given: "AB קוטר, O המרכז, C על המעגל", prove: right("ACB"), build: ([c]) => ({ O, A: on(180), B: on(0), C: on(c) }), variants: [[70], [105], [48]],
    scene: { lines: "AB AC BC", extra: "OC", circles: [["O", "A"]] },
    rows: [
      row(eq("OA", "OC", "OB"), "רדיוסים באותו מעגל"), row(ang("OAC", "OCA"), "זוויות הבסיס במשולש שווה שוקיים", [1]), row(ang("OBC", "OCB"), "זוויות הבסיס במשולש שווה שוקיים", [1]),
      row(angleSum(["OAC", "OCA", "OCB", "OBC"], 180), "סכום הזוויות במשולש ABC"), row(angleSum(["OCA", "OCB"], 90), "2∠OCA + 2∠OCB = 180°, ומחלקים ב-2", [2, 3, 4]), row(right("ACB"), "חיבור זוויות", [5]),
    ],
  },
  {
    id: "two-tangents", topic: "circle", title: "שני משיקים מאותה נקודה שווים",
    given: "PA ו-PB משיקים למעגל שמרכזו O", prove: eq("PA", "PB"), build: ([d]) => { const { P: Q, up, down } = outside(d); return { O, P: Q, A: up, B: down }; }, variants: [[2.3], [1.8], [2.8]],
    scene: { lines: "PA PB", extra: "OA OB OP", circles: [["O", "A"]] },
    rows: [
      row(eq("OA", "OB"), "רדיוסים באותו מעגל"), row(right("OAP", "OBP"), "משיק מאונך לרדיוס בנקודת ההשקה (נתון)"), row(common("OP"), "צלע משותפת, והיא היתר"), row(cong("OAP", "OBP"), "חפיפה לפי צ.צ.ז (הזווית מול הצלע הגדולה)", [1, 2, 3]),
      row(eq("PA", "PB"), "צלעות מתאימות במשולשים חופפים", [4]),
    ],
  },
  {
    id: "tangent-chord", topic: "circle", title: "זווית בין משיק למיתר שווה לזווית ההיקפית שנשענת על המיתר",
    given: "AT משיק למעגל ב-A, AB מיתר, C על המעגל", prove: ang("TAB", "ACB"), build: ([b, c]) => ({ O, A: on(-90), T: [1.5, -1], B: on(b), C: on(c), D: on(90) }), variants: [[25, 150], [-10, 130], [40, 165]],
    scene: { lines: "AT AB AC BC", extra: "AD BD", circles: [["O", "A"]] },
    rows: [
      row(say("AD קוטר", [{ kind: "side", name: "AD", group: 0 }], (p) => plus("AD", "AO", "OD").holds(p)), "בניית עזר"), row(right("TAD"), "משיק מאונך לרדיוס בנקודת ההשקה", [1]), row(right("ABD"), "זווית היקפית שנשענת על קוטר", [1]),
      row(angleLess("TAB", 90, "BAD"), "חיסור זוויות", [2]), row(angleLess("ADB", 90, "BAD"), "השלמה ל-180° במשולש ABD", [3]), row(ang("TAB", "ADB"), "כלל המעבר", [4, 5]),
      row(ang("ADB", "ACB"), "זוויות היקפיות שנשענות על אותו מיתר, מאותו צד"), row(ang("TAB", "ACB"), "כלל המעבר", [6, 7]),
    ],
  },
  {
    id: "crossing-chords", topic: "circle", title: "מיתרים נחתכים: מכפלת הקטעים שווה",
    given: "המיתרים AB ו-CD נחתכים ב-P", prove: prod("PA·PB", "PC·PD"), build: ([a, b, c, d]) => { const [A, B, C, D] = [a, b, c, d].map((x) => on(x)); return { O, A, B, C, D, P: meet(A, B, C, D) }; }, variants: [[160, -20, 80, -110], [200, 10, 110, -70], [170, -40, 60, -130]],
    scene: { lines: "AB CD", extra: "AC BD", circles: [["O", "A"]], hidden: "O" },
    rows: [
      row(ang("CAP", "BDP"), "זוויות היקפיות על אותה קשת BC"), row(ang("APC", "DPB"), "זוויות קודקודיות שוות"), row(sim("APC", "DPB"), "דמיון לפי ז.ז", [1, 2]), row(ratio("PA/PD", "PC/PB"), "יחס הצלעות במשולשים דומים", [3]),
      row(prod("PA·PB", "PC·PD"), "כפל בהצלבה", [4]),
    ],
  },
  {
    id: "tangent-secant", topic: "circle", title: "משיק וחותך מאותה נקודה",
    given: "PT משיק למעגל, PB חותך את המעגל ב-A וב-B", prove: prod("PT²", "PA·PB"), build: ([d, w]) => { const { P: Q, up } = outside(d); const [A, B] = cut(Q, w); return { O, P: Q, T: up, A, B }; }, variants: [[2.2, 188], [1.9, 195], [2.5, 184]],
    scene: { lines: "PT PB", extra: "TA TB", circles: [["O", "A"]], hidden: "O" },
    rows: [
      row(ang("PTA", "PBT"), "זווית בין משיק למיתר שווה לזווית ההיקפית שנשענת על המיתר"), row(commonAngle("TPA", "BPT"), "זווית משותפת"), row(sim("PTA", "PBT"), "דמיון לפי ז.ז", [1, 2]), row(ratio("PT/PB", "PA/PT"), "יחס הצלעות במשולשים דומים", [3]),
      row(prod("PT²", "PA·PB"), "כפל בהצלבה", [4]),
    ],
  },
  {
    id: "two-secants", topic: "circle", title: "שני חותכים מאותה נקודה",
    given: "PB ו-PD חותכים את המעגל ב-A ו-B וב-C ו-D", prove: prod("PA·PB", "PC·PD"), build: ([d, u, w]) => { const Q: Pt = [d, 0]; const [A, B] = cut(Q, u); const [C, D] = cut(Q, w); return { O, P: Q, A, B, C, D }; }, variants: [[2.2, 168, 196], [1.9, 160, 190], [2.4, 170, 200]],
    scene: { lines: "PB PD", extra: "AD BC", circles: [["O", "A"]], hidden: "O" },
    rows: [
      row(ang("PBC", "PDA"), "זוויות היקפיות על אותה קשת AC"), row(commonAngle("BPC", "DPA"), "זווית משותפת"), row(sim("PBC", "PDA"), "דמיון לפי ז.ז", [1, 2]), row(ratio("PB/PD", "PC/PA"), "יחס הצלעות במשולשים דומים", [3]),
      row(prod("PA·PB", "PC·PD"), "כפל בהצלבה", [4]),
    ],
  },
  {
    id: "cyclic-quad", topic: "circle", title: "זוויות נגדיות במרובע חסום משלימות ל-180°",
    given: "ABCD חסום במעגל שמרכזו O", prove: angleSum(["BAD", "BCD"], 180), build: ([a, b, c, d]) => ({ O, A: on(a), B: on(b), C: on(c), D: on(d) }), variants: [[110, 200, 330, 50], [100, 215, 310, 25], [130, 210, 340, 60]],
    scene: { lines: "AB BC CD DA", extra: "OB OD", circles: [["O", "A"]] },
    rows: [
      row(say("∠BAD = ½ הזווית המרכזית על הקשת BCD", [{ kind: "angle", name: "BAD", group: 0 }]), "זווית היקפית שווה למחצית הזווית המרכזית"), row(say("∠BCD = ½ הזווית המרכזית על הקשת BAD", [{ kind: "angle", name: "BCD", group: 1 }]), "זווית היקפית שווה למחצית הזווית המרכזית"),
      row(say("סכום שתי הזוויות המרכזיות הוא 360°", [{ kind: "side", name: "OB", group: 0 }, { kind: "side", name: "OD", group: 0 }]), "סיבוב שלם סביב O"), row(angleSum(["BAD", "BCD"], 180), "חיבור זוויות", [1, 2, 3]),
    ],
  },
  {
    id: "equal-chords", topic: "circle", title: "מיתרים שווים נמצאים במרחק שווה מהמרכז",
    given: "AB = CD, OM ⊥ AB, ON ⊥ CD", prove: eq("OM", "ON"), build: ([a, w, c]) => { const [A, B, C, D]: P[] = [on(a) as P, on(a + w) as P, on(c) as P, on(c + w) as P]; return { O, A, B, C, D, M: mid(A, B), N: mid(C, D) }; }, variants: [[120, 100, -70], [100, 120, -60], [135, 85, -45]],
    scene: { lines: "AB CD OM ON", extra: "OA OC", circles: [["O", "A"]] },
    rows: [
      row(eq("AB", "CD"), "נתון"), row(right("OMA", "ONC"), "נתון"), row(both(half("AM", "AB"), half("CN", "CD")), "אנך מהמרכז למיתר חוצה אותו", [2]), row(eq("AM", "CN"), "חצאים של קטעים שווים", [1, 3]), row(eq("OA", "OC"), "רדיוסים באותו מעגל"),
      row(cong("OMA", "ONC"), "חפיפה לפי צ.צ.ז (הזווית מול הצלע הגדולה)", [2, 4, 5]), row(eq("OM", "ON"), "צלעות מתאימות במשולשים חופפים", [6]),
    ],
  },
  {
    id: "altitude-diameter", topic: "circle", title: "גובה וקוטר במשולש חסום",
    given: "AD ⊥ BC, AE קוטר המעגל החוסם", prove: prod("AB·AC", "AD·AE"), build: ([a, b, c]) => { const [A, B, C] = [on(a), on(b), on(c)]; return { O, A, B, C, D: foot(A, B, C), E: on(a + 180) }; }, variants: [[105, 210, -30], [75, 205, -25], [115, 200, -20]],
    scene: { lines: "AB BC CA AD AE", extra: "BE", circles: [["O", "A"]], hidden: "O" },
    rows: [
      row(right("ADC"), "AD גובה (נתון)"), row(right("ABE"), "זווית היקפית שנשענת על קוטר (נתון)"), row(ang("AEB", "ACD"), "זוויות היקפיות על אותה קשת AB"), row(sim("ABE", "ADC"), "דמיון לפי ז.ז", [1, 2, 3]),
      row(ratio("AB/AD", "AE/AC"), "יחס הצלעות במשולשים דומים", [4]), row(prod("AB·AC", "AD·AE"), "כפל בהצלבה", [5]),
    ],
  },
];

export const PROOFS: Proof[] = [...CONGRUENCE, ...SIMILARITY, ...QUADS, ...CIRCLE];
export const sceneOf = (proof: Proof, variant = 0): Scene => ({ ...proof.scene, points: proof.build(proof.variants[variant % proof.variants.length]) });
/** "חפיפה לפי צ.ז.צ (1, 2, 3)" */
export const reasonOf = (r: Row) => (r.by ? `${r.reason} (${r.by.join(", ")})` : r.reason);

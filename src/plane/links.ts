import { angle, inner, quadrilateral, side, triangles, type Key, type Shape } from "./shape";

/** What the shape itself promises: equal parts, and parts that add up to a whole. */
export interface Links {
  equal: [Key, Key, string][];
  sums: [Key, Key, Key | number, string][];
  /** half, whole */
  halves: [Key, Key, string][];
}

export function linksOf(shape: Shape): Links {
  const A = (p: string, v: string, q: string) => angle(p, v, q, shape);
  const equal: Links["equal"] = [];
  const sums: Links["sums"] = [];
  const halves: Links["halves"] = [];
  const [ab, bc, cd, ad] = [side("A", "B"), side("B", "C"), side("C", "D"), side("A", "D")];
  if (inner(shape)) {
    const [bd, dc] = [side("B", "D"), side("C", "D")];
    sums.push([A("A", "D", "B"), A("A", "D", "C"), 180, "זוויות צמודות"]);
    if (shape === "bisector") {
      equal.push([A("B", "A", "D"), A("C", "A", "D"), "חוצה זווית מחלק אותה לשתי זוויות שוות"]);
      halves.push([A("B", "A", "D"), A("B", "A", "C"), "חוצה זווית"]);
    }
    if (shape === "median") {
      equal.push([bd, dc, "$D$ היא אמצע $BC$"], ["S:ABD", "S:ACD", "התיכון מחלק את המשולש לשני משולשים שווי שטח"]);
      halves.push([bd, bc, "$D$ היא אמצע $BC$"]);
    }
    sums.push([A("B", "A", "D"), A("C", "A", "D"), A("B", "A", "C"), "הזווית כולה היא סכום החלקים"]);
    sums.push([bd, dc, bc, "הצלע כולה היא סכום החלקים"]);
    sums.push(["S:ABD", "S:ACD", "S:ABC", "שטח המשולש כולו הוא סכום שטחי החלקים"]);
    return { equal, sums, halves };
  }
  if (!quadrilateral(shape)) return { equal, sums, halves };
  const [B, D, wholeA, wholeC] = [A("A", "B", "C"), A("A", "D", "C"), A("B", "A", "D"), A("B", "C", "D")];
  const [bac, cad, acb, acd] = [A("B", "A", "C"), A("C", "A", "D"), A("A", "C", "B"), A("A", "C", "D")];
  const [abd, cbd, adb, bdc] = [A("A", "B", "D"), A("C", "B", "D"), A("A", "D", "B"), A("B", "D", "C")];
  if (shape === "cyclic" || shape === "isosceles") {
    const why = shape === "cyclic" ? "במרובע חסום סכום זוויות נגדיות הוא $180^{\\circ}$" : "בטרפז שווה שוקיים סכום זוויות נגדיות הוא $180^{\\circ}$";
    sums.push([B, D, 180, why], [wholeA, wholeC, 180, why]);
  }
  if (shape === "cyclic") {
    const why = "זוויות היקפיות שנשענות על אותה קשת שוות";
    equal.push([bac, bdc, why], [cad, cbd, why], [acb, adb, why], [acd, abd, why]);
  }
  if (shape === "parallelogram") {
    equal.push([ab, cd, "במקבילית הצלעות הנגדיות שוות"], [bc, ad, "במקבילית הצלעות הנגדיות שוות"], [B, D, "במקבילית הזוויות הנגדיות שוות"], [wholeA, wholeC, "במקבילית הזוויות הנגדיות שוות"]);
    const why = "זוויות מתחלפות בין מקבילים";
    equal.push([bac, acd, why], [acb, cad, why], [abd, bdc, why], [adb, cbd, why]);
    sums.push([B, wholeA, 180, "זוויות סמוכות במקבילית משלימות ל-$180^{\\circ}$"]);
    for (const t of ["S:ABC", "S:ACD", "S:ABD", "S:BCD"]) halves.push([t, "S:ABCD", "האלכסון מחלק את המקבילית לשני משולשים חופפים"]);
  }
  if (shape === "trapezoid" || shape === "isosceles") {
    const why = "זוויות מתחלפות בין המקבילים $AB$ ו-$CD$";
    equal.push([bac, acd, why], [abd, bdc, why]);
    const pair = "זוויות חד־צדדיות בין המקבילים משלימות ל-$180^{\\circ}$";
    sums.push([wholeA, D, 180, pair], [B, wholeC, 180, pair]);
  }
  if (shape === "isosceles") equal.push([bc, ad, "השוקיים שוות"], [wholeA, B, "זוויות הבסיס שוות"], [side("A", "C"), side("B", "D"), "בטרפז שווה שוקיים האלכסונים שווים"]);
  const whole = "הזווית כולה היא סכום החלקים";
  sums.push([bac, cad, wholeA, whole], [acb, acd, wholeC, whole], [abd, cbd, B, whole], [adb, bdc, D, whole]);
  const area = "שטח המרובע הוא סכום שטחי המשולשים";
  sums.push(["S:ABC", "S:ACD", "S:ABCD", area], ["S:ABD", "S:BCD", "S:ABCD", area]);
  return { equal, sums, halves };
}

/** The sides around the shape, for a perimeter. */
export const around = (shape: Shape): Key[] => (quadrilateral(shape) ? [side("A", "B"), side("B", "C"), side("C", "D"), side("A", "D")] : [side("A", "B"), side("B", "C"), side("A", "C")]);
/** Each angle of each triangle, with the side in front of it and the two beside it. */
export const corners = (shape: Shape) => triangles(shape).flatMap((t) => [0, 1, 2].map((i) => {
  const [p, q, s] = [t[i], t[(i + 1) % 3], t[(i + 2) % 3]];
  return { t, angle: angle(q, p, s, shape), front: side(q, s), beside: [side(p, q), side(p, s)] as [Key, Key] };
}));

import type { Step } from "../linalg/answers";
import { nice } from "./nice";
import { solveTriangle, triangleFacts, type Part, type Triangle } from "./triangle";

/** The whole way from the three given parts to the other three, for one triangle or for two. */

type Side = "a" | "b" | "c";
type Angle = "A" | "B" | "C";
const r = String.raw;
const SIDES: Side[] = ["a", "b", "c"];
const ANGLES: Angle[] = ["A", "B", "C"];
const GREEK: Record<Angle, string> = { A: r`\alpha`, B: r`\beta`, C: r`\gamma` };
const facing = (s: Side) => s.toUpperCase() as Angle;
const N = (v: number) => nice(v).latex;
const D = (d: number) => r`${Number(d.toFixed(2))}^{\circ}`;
const eq = (v: number) => `${nice(v).exact ? "=" : r`\approx `}${N(v)}`;
const eqD = (d: number) => `${Math.abs(d - Number(d.toFixed(2))) < 1e-7 ? "=" : r`\approx `}${D(d)}`;
const cosine = (d: number) => Math.cos((d * Math.PI) / 180);
const square = (v: number) => { const s = N(v); return /^[\d.]+$/.test(s) ? `${s}^2` : r`\left(${s}\right)^2`; };

export function triangleSteps(given: Partial<Triangle>): Step[] {
  const all = solveTriangle(given);
  const t = all[0];
  const steps: Step[] = [];
  const say = (why: string, latex: string) => steps.push({ why, latex });
  const has = (p: Part) => given[p] !== undefined;
  const sides = SIDES.filter(has);
  const angles = ANGLES.filter(has);

  /** cos α = (b² + c² − a²)/2bc */
  const byCosine = (s: Side, x: Triangle) => {
    const [p, q] = SIDES.filter((k) => k !== s);
    const g = GREEK[facing(s)];
    const [v, y, z] = [x[s], x[p], x[q]];
    say(`משפט הקוסינוסים לזווית $${g}$, שמול הצלע $${s}$`, r`\cos ${g}=\frac{${p}^2+${q}^2-${s}^2}{2${p}${q}}=\frac{${[y, z].map(square).join("+")}-${square(v)}}{2\cdot ${N(y)}\cdot ${N(z)}}${eq(cosine(x[facing(s)]))}`);
    say("הזווית. יש רק אחת כזאת במשולש", `${g}${eqD(x[facing(s)])}`);
  };
  /** The angle that is left. */
  const third = (known: Angle[], x: Triangle, mark = "") => {
    const last = ANGLES.find((k) => !known.includes(k))!;
    say("סכום הזוויות במשולש", r`${GREEK[last]}${mark}=180^{\circ}-${known.map((k) => D(x[k])).join("-")}${eqD(x[last])}`);
  };
  /** b = a·sin β / sin α */
  const bySine = (s: Side, from: Side, x: Triangle, mark = "") => {
    const [g, f] = [GREEK[facing(s)], GREEK[facing(from)]];
    say(`משפט הסינוסים לצלע $${s}$`, r`\frac{${s}${mark}}{\sin ${g}${mark}}=\frac{${from}}{\sin ${f}}\ \Rightarrow\ ${s}${mark}=\frac{${N(x[from])}\cdot\sin ${D(x[facing(s)])}}{\sin ${D(x[facing(from)])}}${eq(x[s])}`);
  };

  if (sides.length === 3) {
    steps.push({ text: "נתונות שלוש צלעות, ולכן מתחילים במשפט הקוסינוסים." });
    // the largest angle first: it says whether the triangle is acute, right or obtuse
    const order = [...SIDES].sort((x, y) => t[y] - t[x]);
    byCosine(order[0], t);
    byCosine(order[1], t);
    third([facing(order[0]), facing(order[1])], t);
  } else if (sides.length === 1) {
    steps.push({ text: "נתונות צלע ושתי זוויות: מוצאים את הזווית השלישית, ואז משתמשים במשפט הסינוסים." });
    third(angles, t);
    SIDES.filter((s) => !has(s)).forEach((s) => bySine(s, sides[0], t));
  } else if (facing(SIDES.find((s) => !has(s))!) === angles[0]) {
    const s = SIDES.find((k) => !has(k))!;
    const [p, q] = sides;
    const g = GREEK[angles[0]];
    steps.push({ text: "נתונות שתי צלעות והזווית שביניהן, ולכן מתחילים במשפט הקוסינוסים." });
    say(`משפט הקוסינוסים לצלע $${s}$`, r`${s}^2=${p}^2+${q}^2-2${p}${q}\cos ${g}=${square(t[p])}+${square(t[q])}-2\cdot ${N(t[p])}\cdot ${N(t[q])}\cdot\cos ${D(t[angles[0]])}${eq(t[s] ** 2)}`);
    say("אורך הוא חיובי", `${s}${eq(t[s])}`);
    byCosine(p, t);
    third([angles[0], facing(p)], t);
  } else {
    // the angle is opposite one of the sides: the sine doesn't tell an angle from 180° less it
    const known = angles[0];
    const from = known.toLowerCase() as Side;
    const other = sides.find((s) => s !== from)!;
    const target = facing(other);
    const rest = SIDES.find((s) => !has(s))!;
    const [g, f] = [GREEK[target], GREEK[known]];
    steps.push({ text: "נתונות שתי צלעות והזווית שמול אחת מהן. משתמשים במשפט הסינוסים, וצריך לבדוק אם מתאימים **שני משולשים**." });
    const sine = (t[other] * Math.sin((t[known] * Math.PI) / 180)) / t[from];
    say(`משפט הסינוסים לזווית $${g}$`, r`\frac{${other}}{\sin ${g}}=\frac{${from}}{\sin ${f}}\ \Rightarrow\ \sin ${g}=\frac{${N(t[other])}\cdot\sin ${D(t[known])}}{${N(t[from])}}${eq(Math.min(1, sine))}`);
    const first = Math.min(t[target], 180 - t[target]);
    const marks = all.length > 1 ? ["_1", "_2"] : [""];
    if (Math.abs(first - 90) < 1e-3) say("הסינוס הוא 1, ולכן יש זווית אחת", r`${g}=90^{\circ}`);
    else {
      say("לסינוס הזה מתאימות שתי זוויות, חדה וקהה", r`${g}_1${eqD(first)},\qquad ${g}_2=180^{\circ}-${D(first)}${eqD(180 - first)}`);
      if (all.length === 1) {
        say("הזווית הקהה נפסלת: סכום שתי הזוויות גדול מדי", r`${f}+${g}_2${eqD(t[known] + 180 - first)}\ge 180^{\circ}\ \times`);
        say("נשארת הזווית החדה", `${g}${eqD(first)}`);
      } else steps.push({ text: "בשתי האפשרויות נשאר מקום לזווית שלישית, ולכן יש **שני משולשים**." });
    }
    all.forEach((x, i) => {
      if (all.length > 1) steps.push({ text: `**המשולש ה${i ? "שני" : "ראשון"}:** $${g}_${i + 1}${eqD(x[target])}$` });
      third([known, target], x, marks[i]);
      bySine(rest, from, x, marks[i]);
    });
  }
  all.forEach((x, i) => {
    const mark = all.length > 1 ? `_${i + 1}` : "";
    say(`שטח המשולש${mark ? (i ? " השני" : " הראשון") : ""}`, r`S${mark}=\frac{1}{2}ab\sin\gamma=\frac{1}{2}\cdot ${N(x.a)}\cdot ${N(x.b)}\cdot\sin ${D(x.C)}${eq(triangleFacts(x).area)}`);
  });
  return steps;
}

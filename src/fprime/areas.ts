import type { Step } from "../linalg/answers";
import { COLORS, text, type Skeleton } from "../probability/shapes";
import { Notes, NoWay, tex } from "../steps/common";
import type { Root } from "../steps/sets";
import { number, rootAt } from "../study/base";
import { drawSketch, windowOf } from "../study/sketch";
import { listOf, smooth, split } from "./shape";

/**
 * The area between the graph of f′ and the axis is the change of f. The x values are the points where the graph cuts
 * the axis (or the ends), and what isn't known is written as a question mark.
 */
export interface AreaTable { xs: string; values: string; areas: string; signs: string }
export interface AreaAnswer { question: string; steps: Step[]; verified: boolean; answer: string; sketch: Skeleton[]; values: number[]; areas: number[] }
const paren = (r: Root) => { const s = tex(r.expr); return s.startsWith("-") ? `\\left(${s}\\right)` : s; };

export function byAreas(ask: AreaTable): AreaAnswer {
  const xs = listOf(ask.xs, "ערכי x");
  const n = xs.length;
  if (n < 2) throw new NoWay("צריך לפחות שני ערכי x, למשל 0, 2, 5");
  const read = (raw: string, count: number, what: string) => {
    const parts = split(raw.replace(/\s*,\s*(?=,|$)/g, ", ?"));
    while (parts.length < count) parts.push("?");
    if (parts.length > count) throw new NoWay(`${what}: צריך ${count} ערכים, ובמקום מה שלא ידוע כותבים ?`);
    return parts.map((p) => (p === "?" ? null : number(p, what)));
  };
  const f = read(ask.values, n, "ערכי f");
  const S = read(ask.areas, n - 1, "השטחים");
  const signs: number[] = split(ask.signs.replace(/([+\-−?])\s*(?=[+\-−?])/g, "$1,")).map((s) => (/^[+]$/.test(s) ? 1 : /^[-−]$/.test(s) ? -1 : 0));
  while (signs.length < n - 1) signs.push(0);
  if (signs.length > n - 1) throw new NoWay(`הסימן: צריך ${n - 1} סימנים, אחד לכל קטע`);
  if (S.some((s) => s && s.value <= 0)) throw new NoWay("שטח הוא מספר חיובי. את הצד (מעל הציר או מתחתיו) כותבים בסימן");
  const given = { f: [...f], S: [...S], signs: [...signs] };
  const notes = new Notes();
  const at = (i: number) => `f\\left(${tex(xs[i].expr)}\\right)`;
  const span = (i: number) => `$${tex(xs[i].expr)}<x<${tex(xs[i + 1].expr)}$`;
  notes.aside("הקשר בין שטח מתחת לנגזרת לבין הפונקציה", "\\int_{a}^{b} f'(x)\\,dx=f(b)-f(a)");
  const law = (i: number) => (signs[i] > 0 ? `S_{${i + 1}}=${at(i + 1)}-${at(i)}` : `S_{${i + 1}}=${at(i)}-${at(i + 1)}`);
  for (let round = 0; round < 2 * n; round++) {
    let moved = false;
    for (let i = 0; i < n - 1; i++) {
      const [a, b] = [f[i], f[i + 1]];
      if (a && b) {
        const change = b.value - a.value;
        if (Math.abs(change) < 1e-12) throw new NoWay(`ב-${span(i).replaceAll("$", "")} הערכים של f שווים, ולכן הנגזרת לא יכולה להישאר בצד אחד של הציר`);
        if (!signs[i]) {
          signs[i] = Math.sign(change);
          notes.tell(`בקטע ${span(i)} הערך של $f$ ${change > 0 ? "גדל, ולכן $f'$ מעל הציר" : "קטן, ולכן $f'$ מתחת לציר"}.`);
          moved = true;
        }
        if (signs[i] !== Math.sign(change)) throw new NoWay(`הנתונים סותרים: בקטע ${i + 1} הסימן של הנגזרת לא מתאים לשינוי של f`);
        if (!S[i]) {
          S[i] = rootAt(Math.abs(change));
          const [hi, lo] = change > 0 ? [b, a] : [a, b];
          notes.aside(`השטח בקטע ${span(i)}${change > 0 ? "" : ": הנגזרת שלילית, ולכן האינטגרל עם מינוס"}`, `${law(i)}=${tex(hi.expr)}-${paren(lo)}=${tex(S[i]!.expr)}`);
          moved = true;
        } else if (Math.abs(S[i]!.value - Math.abs(change)) > 1e-7 * (1 + Math.abs(change))) throw new NoWay(`הנתונים סותרים: השטח בקטע ${i + 1} צריך להיות ${Number(Math.abs(change).toFixed(4))}`);
      } else if (S[i] && signs[i] && (a || b)) {
        const known = a ?? b!;
        const j = a ? i + 1 : i;
        const change = signs[i] * S[i]!.value * (a ? 1 : -1);
        const v = rootAt(known.value + change);
        f[j] = v;
        notes.aside(`בקטע ${span(i)} הנגזרת ${signs[i] > 0 ? "חיובית" : "שלילית"}, ולכן $f$ ${signs[i] > 0 ? "עולה" : "יורדת"} בדיוק בגודל השטח`, `${law(i)}\\ \\Rightarrow\\ ${at(j)}=${tex(known.expr)}${change > 0 ? "+" : "-"}${tex(S[i]!.expr)}=${tex(v.expr)}`);
        moved = true;
      }
    }
    if (!moved) break;
  }
  if (f.some((v) => !v) || S.some((s) => !s)) {
    if (S.some((s, i) => s && !signs[i])) throw new NoWay("חסר סימן: צריך לדעת אם הגרף של הנגזרת מעל הציר (+) או מתחתיו (−) בכל קטע");
    throw new NoWay("חסרים נתונים: צריך ערך אחד של f, ובכל קטע את השטח או את שני הערכים של f");
  }
  const [F, areas] = [f as Root[], S as Root[]];
  const total = rootAt(areas.reduce((t, s) => t + s.value, 0));
  if (n > 2) {
    notes.aside("השטח כולו: סכום השטחים", `S=${areas.map((s) => tex(s.expr)).join("+")}=${tex(total.expr)}`);
    const net = rootAt(F[n - 1].value - F[0].value);
    notes.aside("והאינטגרל כולו (שטח מתחת לציר נספר עם מינוס)", `\\int_{${tex(xs[0].expr)}}^{${tex(xs[n - 1].expr)}} f'(x)\\,dx=${at(n - 1)}-${at(0)}=${tex(net.expr)}`);
  }
  const [high, low] = [F.reduce((p, q, i) => (q.value > F[p].value ? i : p), 0), F.reduce((p, q, i) => (q.value < F[p].value ? i : p), 0)];
  notes.aside("הערך הגדול והערך הקטן של $f$ בקטע כולו", `\\max=${at(high)}=${tex(F[high].expr)},\\qquad \\min=${at(low)}=${tex(F[low].expr)}`);

  // every area as a hump of its size
  const nodes = [{ x: xs[0].value, y: 0 }];
  for (let i = 0; i < n - 1; i++) {
    const [a, b] = [xs[i].value, xs[i + 1].value];
    nodes.push({ x: (a + b) / 2, y: (signs[i] * areas[i].value * 1.7) / (b - a), flat: true } as { x: number; y: number }, { x: b, y: 0 });
  }
  const g = smooth(nodes);
  const shape = { curves: [{ f: g, color: COLORS.sets[1], name: "f′", from: xs[0].value, to: xs[n - 1].value }], points: xs.map((x) => ({ x: x.value, y: 0, label: String(Number(x.value.toFixed(2))).replace("-", "−"), below: true })) };
  const box = windowOf(shape);
  const known = drawSketch({ ...shape, box, bare: true, areas: areas.map((_, i) => ({ from: xs[i].value, to: xs[i + 1].value, f: (x: number) => Math.max(0, g(x)), g: (x: number) => Math.min(0, g(x)), color: signs[i] > 0 ? "#b2f2bb" : "#ffc9c9" })) });
  const X = (x: number) => ((x - box.left) / (box.right - box.left)) * 460;
  const Y = (y: number) => ((box.top - y) / (box.top - box.bottom)) * 340;
  const labels = areas.map((s, i) => { const x = (xs[i].value + xs[i + 1].value) / 2; return text(X(x), Y(g(x) * 0.45), given.S[i] ? String(Number(s.value.toFixed(3))) : `S${"₁₂₃₄₅₆₇₈₉"[i] ?? ""}`, { size: 18 }); });

  const facts = [
    ...given.f.flatMap((v, i) => (v ? [`$${at(i)}=${tex(v.expr)}$`] : [])),
    ...given.S.flatMap((s, i) => (s ? [`השטח בין הגרף של $f'$ לציר $x$ בקטע ${span(i)} הוא $${tex(s.expr)}$`] : [])),
  ];
  const asks = [...given.f.flatMap((v, i) => (v ? [] : [`$${at(i)}$`])), ...given.S.flatMap((s, i) => (s ? [] : [`השטח בקטע ${span(i)}`]))];
  const sided = given.signs.map((s, i) => (s ? `${s > 0 ? "מעל" : "מתחת ל"}${s > 0 ? " ה" : ""}ציר בקטע ${span(i)}` : "")).filter(Boolean);
  const answer = [...given.f.flatMap((v, i) => (v ? [] : [`${at(i)}=${tex(F[i].expr)}`])), ...given.S.flatMap((s, i) => (s ? [] : [`S_{${i + 1}}=${tex(areas[i].expr)}`]))].join(",\\ ");
  return {
    question: `הגרף של הנגזרת $f'(x)$ פוגש את ציר $x$ בנקודות $x=${xs.map((x) => tex(x.expr)).join(",\\ ")}$${sided.length ? `, והוא נמצא ${sided.join(", ")}` : ""}.\nנתון: ${facts.join("; ")}.\nמצא את ${asks.length ? asks.join(", ") : "השטח כולו"}.`,
    steps: notes.steps, answer, sketch: [...known, ...labels], values: F.map((v) => v.value), areas: areas.map((s) => s.value),
    verified: areas.every((s, i) => Math.abs(F[i + 1].value - F[i].value - signs[i] * s.value) < 1e-7 * (1 + Math.abs(F[i].value) + s.value)),
  };
}

import type { Step } from "../linalg/answers";
import { NoWay } from "../steps/common";
import { line, text, COLORS, rect, type Skeleton } from "../probability/shapes";
import { mean, modes, squares, sum } from "../stats/descriptive";
import { lawPicture } from "../stats/lawPicture";
import { Z } from "../stats/laws";
import { fitLine, scatter } from "../stats/regression";
import { eq, num, par, signed } from "../stats/write";
import { PHI } from "./phi";

/**
 * Statistics of the 4 unit exam, written with the letters of its formula sheet:
 * the standard deviation S divides by N, m is the slope of the regression line, and the table gives P(z < z₀).
 */
export interface Solved4 { question: string; steps: Step[]; answer: string; verified: boolean; note?: string; sketch: Skeleton[] }

const r = String.raw;
const close = (a: number, b: number, e = 1e-8) => Math.abs(a - b) <= e * (1 + Math.abs(a) + Math.abs(b));
const minus = (v: number) => (v < 0 ? `-(${num(v)})` : `-${num(v)}`);

// ---------------- the table ----------------

const LAST = 3.09;
/** z with two digits after the point, as the table is entered. */
export const round2 = (z: number) => Math.round((Math.abs(z) + 1e-9) * 100) / 100 * (z < 0 ? -1 : 1);
/** P(z < z₀) from the printed table. Past its end the area is practically 0 or 1. */
export function phi(z: number): number {
  const h = Math.round(Math.abs(round2(z)) * 100);
  const right = h > LAST * 100 ? 10000 : PHI[Math.floor(h / 10)][h % 10];
  return (z < 0 ? 10000 - right : right) / 10000;
}
/** The z of an area: the nearest number in the table, or the middle when two of them are equally near. */
export function zOf(p: number): { z: number; near: number[] } {
  if (!(p > 0.0009 && p < 0.9991)) throw new NoWay("ההסתברות מחוץ לתחום של הטבלה");
  if (Math.abs(p - 0.5) < 1e-12) return { z: 0, near: [0] };
  const area = Math.max(p, 1 - p);
  let best = Infinity;
  let near: number[] = [];
  for (let h = 0; h <= LAST * 100 + 0.5; h++) {
    const d = Math.round(Math.abs(phi(h / 100) - area) * 1e6);
    if (d < best) [best, near] = [d, []];
    if (d === best) near.push(h / 100);
  }
  // a few neighbours can be printed with the same number
  const z = near.length === 1 ? near[0] : near.every((x) => phi(x) === phi(near[0])) ? near[0] : (near[0] + near[near.length - 1]) / 2;
  const side = p < 0.5 ? -1 : 1;
  return { z: side * Number(z.toFixed(3)), near: near.map((x) => side * x) };
}
const p4 = (p: number) => p.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
const percent = (p: number) => `${Number((p * 100).toFixed(2))}\\%`;

// ---------------- mean and standard deviation ----------------

const written = (items: string[], join: string) => (items.length <= 8 ? items.join(join) : `${items.slice(0, 3).join(join)}${join}\\dots${join}${items[items.length - 1]}`);

/** `counts` for a table of frequencies. `change`: what happens when every value is multiplied by a and b is added. */
export function measures({ xs, counts, change }: { xs: number[]; counts?: number[]; change?: { a: number; b: number } }): Solved4 {
  if (counts) {
    if (counts.length !== xs.length) throw new NoWay(`יש ${xs.length} ערכים ו-${counts.length} שכיחויות. צריך אותו מספר`);
    if (counts.some((c) => !Number.isInteger(c) || c < 0)) throw new NoWay("שכיחות היא מספר שלם שאינו שלילי");
    if (sum(counts) > 100_000) throw new NoWay("יש יותר מדי תצפיות");
    if (new Set(xs).size !== xs.length) throw new NoWay("כל ערך כותבים פעם אחת, עם השכיחות שלו");
  }
  const table = counts && xs.map((x, i) => [x, counts[i]] as const).filter(([, c]) => c > 0).sort((a, b) => a[0] - b[0]);
  const all = table ? table.flatMap(([x, c]) => Array<number>(c).fill(x)) : [...xs].sort((a, b) => a - b);
  const N = all.length;
  if (N < 2) throw new NoWay("צריך לפחות שתי תצפיות");
  const m = mean(all);
  const S = Math.sqrt(squares(all) / N);
  const steps: Step[] = [];
  const say = (why: string, latex: string) => steps.push({ why, latex });
  const total = sum(all);
  if (table) say("מספר התצפיות הוא סכום השכיחויות", `N=${written(table.map(([, c]) => num(c)), "+")}=${N}`);
  else say("מספר התצפיות", `N=${N}`);
  const top = table ? written(table.map(([x, c]) => r`${par(x)}\cdot ${c}`), "+") : written(all.map((x, i) => (i ? par(x) : num(x))), "+");
  say("הממוצע: סכום הערכים חלקי מספרם", r`\overline x=\frac{${top}}{${N}}=\frac{${num(total)}}{${N}}${eq(m)}`);
  const k = N >> 1;
  const median = N % 2 ? all[k] : (all[k - 1] + all[k]) / 2;
  if (N % 2) say(`החציון: הערך האמצעי בסדר עולה, במקום ה-$${k + 1}$`, r`${table ? "" : `${written(all.map(num), r`,\ `)}\\quad\\Rightarrow\\quad `}\text{Me}=${num(median)}`);
  else say(`החציון: ממוצע הערכים במקומות $${k}$ ו-$${k + 1}$ בסדר עולה`, r`${table ? "" : `${written(all.map(num), r`,\ `)}\\quad\\Rightarrow\\quad `}\text{Me}=\frac{${num(all[k - 1])}+${par(all[k])}}{2}${eq(median)}`);
  const mode = modes(all);
  const flat = new Set(all).size > 1 && mode.length === new Set(all).size;
  if (!mode.length || flat) steps.push({ text: "כל הערכים מופיעים אותו מספר פעמים, ולכן אין שכיח." });
  else say("השכיח: הערך שמופיע הכי הרבה פעמים", r`\text{Mo}=${mode.map(num).join(r`,\ `)}`);
  const term = (x: number) => r`\left(${num(x)}${minus(Number(num(m)))}\right)^2`;
  const parts = table ? table.map(([x, c]) => r`${term(x)}\cdot ${c}`) : all.map(term);
  const shown = parts.length <= 4 ? parts.join("+") : `${parts.slice(0, 2).join("+")}+\\dots+${parts[parts.length - 1]}`;
  const square = squares(all);
  say("סכום ריבועי הסטיות מהממוצע", r`${shown}${eq(square)}`);
  say("סטיית התקן: מחלקים ב-$N$ ומוציאים שורש", r`S=\sqrt{\frac{${num(square)}}{${N}}}${eq(S)}`);
  let after = "";
  if (change) {
    const { a, b } = change;
    if (a === 0) throw new NoWay("כפל ב-0 הופך את כל הערכים לשווים");
    const what = [a === 1 ? "" : `כופלים כל ערך ב-$${num(a)}$`, b === 0 ? "" : b > 0 ? `מוסיפים לכל ערך $${num(b)}$` : `מחסירים מכל ערך $${num(-b)}$`].filter(Boolean).join(" ואז ");
    if (what) {
      const factor = a === 1 ? "" : r`${par(a)}\cdot `;
      steps.push({ text: `**אחרי השינוי:** ${what}. הממוצע משתנה בדיוק כמו כל ערך. סטיית התקן לא מושפעת מחיבור, ונכפלת ב${a < 0 ? "ערך המוחלט של הכופל" : "כופל"}.` });
      say("הממוצע החדש", r`${factor}${par(m)}${b ? signed(b) : ""}${eq(a * m + b)}`);
      say("סטיית התקן החדשה", a === 1 ? `S${eq(S)}` : r`${num(Math.abs(a))}\cdot ${num(S)}${eq(Math.abs(a) * S)}`);
      after = `\n${what[0]}${what.slice(1)}. מה יהיו הממוצע וסטיית התקן החדשים?`;
    }
  }
  const data = table ? `נתונה טבלת שכיחויות:\n$$\\begin{array}{c|${"c".repeat(table.length)}} x&${table.map(([x]) => num(x)).join("&")}\\\\ \\hline f&${table.map(([, c]) => c).join("&")}\\end{array}$$` : `נתונים הערכים $${written(xs.map(num), r`,\ `)}$.`;
  const again = change ? all.map((x) => change.a * x + change.b) : all;
  return {
    question: `${data}\nחשב את הממוצע, החציון, השכיח וסטיית התקן.${after}`,
    steps,
    answer: r`\overline x${eq(m)},\quad S${eq(S)}`,
    // another way to the same numbers: S² is the mean of the squares less the square of the mean
    verified: close(sum(all.map((x) => x * x)) / N - m * m, S * S, 1e-6) && (!change || (close(mean(again), change.a * m + change.b) && close(Math.sqrt(squares(again) / N), Math.abs(change.a) * S))),
    note: "כאן הנתונים הם כל הקבוצה, ולכן מחלקים ב-N, כמו בדף הנוסחאות של 4 יחידות.",
    sketch: columns(all),
  };
}

/** A column for each value. */
function columns(all: readonly number[]): Skeleton[] {
  const values = [...new Set(all)];
  if (values.length > 14 || values.length < 2) return [];
  const count = values.map((v) => all.filter((x) => x === v).length);
  const [w, H, most] = [56, 180, Math.max(...count)];
  const out: Skeleton[] = [];
  values.forEach((v, i) => {
    const h = (count[i] / most) * (H - 24);
    out.push(rect(i * w + 10, H - h, w - 20, h, { stroke: COLORS.sets[0], fill: "#a5d8ff" }), text(i * w + w / 2, H - h - 12, String(count[i]), { size: 16 }), text(i * w + w / 2, H + 18, num(v), { size: 16 }));
  });
  out.push(line(-10, H, values.length * w + 10, H, { width: 1 }));
  return out;
}

// ---------------- the normal distribution ----------------

export type NormalAsk = "below" | "above" | "between" | "value" | "valueAbove" | "mean" | "sd";
export interface NormalData { ask: NormalAsk; mean?: number; sd?: number; x?: number; x2?: number; /** A share between 0 and 1: the area below, or above for "valueAbove". */ p?: number; /** The size of the group, when it's asked how many. */ total?: number }

const need = (v: number | undefined, what: string): number => {
  if (v === undefined || !Number.isFinite(v)) throw new NoWay(`חסר ${what}`);
  return v;
};
const share = (p: number) => { if (!(p > 0 && p < 1)) throw new NoWay("האחוז צריך להיות בין 0 ל-100"); return p; };

export function normal(d: NormalData): Solved4 {
  const steps: Step[] = [];
  const say = (why: string, latex: string) => steps.push({ why, latex });
  const sd = d.ask === "sd" ? NaN : need(d.sd, "סטיית התקן");
  if (d.ask !== "sd" && !(sd > 0)) throw new NoWay("סטיית התקן צריכה להיות חיובית");
  const m = d.ask === "mean" ? NaN : need(d.mean, "הממוצע");
  const given = [d.ask === "mean" ? "" : r`ממוצע $\overline x=${num(m)}$`, d.ask === "sd" ? "" : `סטיית תקן $S=${num(sd)}$`].filter(Boolean).join(" ו");
  const intro = `הערכים מתפלגים נורמלית, עם ${given}.`;
  const total = d.total === undefined ? undefined : d.total;
  if (total !== undefined && !(Number.isInteger(total) && total > 0)) throw new NoWay("גודל הקבוצה הוא מספר שלם וחיובי");

  /** The standard score of a value, as the table wants it. */
  const score = (x: number, name = "z") => {
    const z = (x - m) / sd;
    const short = round2(z);
    say(`ציון התקן של $${num(x)}$`, r`${name}=\frac{x-\overline x}{S}=\frac{${num(x)}${minus(m)}}{${num(sd)}}${close(z, short, 1e-12) ? "=" : r`\approx `}${short}`);
    return short;
  };
  const read = (z: number) => {
    const p = phi(z);
    say(Math.abs(z) > LAST ? "מחוץ לטבלה: השטח כמעט 0 או כמעט 1" : "מהטבלה, השטח שמשמאל", `P(z<${z})${Math.abs(z) > LAST ? r`\approx ` : "="}${p4(p)}`);
    return p;
  };
  const many = (p: number) => {
    if (total === undefined) return "";
    say(`כמה מתוך $${total}$`, r`${total}\cdot ${p4(p)}${eq(total * p)}`);
    const whole = Math.round(total * p);
    if (!close(whole, total * p)) steps.push({ text: `בערך $${whole}$.` });
    return r`,\quad ${total}\cdot ${p4(p)}\approx ${whole}`;
  };
  const mark = (z: number, x: number) => ({ at: z, label: num(x) });
  const middle = (value: number) => ({ at: 0, label: num(value), color: COLORS.muted, tall: true });

  if (d.ask === "below" || d.ask === "above" || d.ask === "between") {
    const x = need(d.x, "הערך x");
    const z = score(x, d.ask === "between" ? "z_1" : "z");
    let p: number;
    let true_: number;
    let areas: [number, number][];
    let what: string;
    const marks = [middle(m), mark((x - m) / sd, x)];
    if (d.ask === "between") {
      const y = need(d.x2, "הערך השני");
      if (!(y > x)) throw new NoWay("הערך השני צריך להיות גדול מהראשון");
      const z2 = score(y, "z_2");
      const [low, high] = [read(z), read(z2)];
      p = high - low;
      say("השטח שבין שני הערכים הוא ההפרש", r`P(${z}<z<${z2})=${p4(high)}-${p4(low)}=${p4(p)}`);
      true_ = Z.cdf((y - m) / sd) - Z.cdf((x - m) / sd);
      areas = [[(x - m) / sd, (y - m) / sd]];
      marks.push(mark((y - m) / sd, y));
      what = `בין $${num(x)}$ ל-$${num(y)}$`;
    } else {
      const left = read(z);
      p = d.ask === "below" ? left : 1 - left;
      if (d.ask === "above") say("השטח שמימין הוא המשלים ל-1", `P(z>${z})=1-${p4(left)}=${p4(p)}`);
      true_ = d.ask === "below" ? Z.cdf((x - m) / sd) : 1 - Z.cdf((x - m) / sd);
      areas = d.ask === "below" ? [[-Infinity, (x - m) / sd]] : [[(x - m) / sd, Infinity]];
      what = `${d.ask === "below" ? "קטן מ" : "גדול מ"}-$${num(x)}$`;
    }
    say("באחוזים", `${p4(p)}=${percent(p)}`);
    const extra = many(p);
    return {
      question: `${intro}\nמה ההסתברות שערך שנבחר באקראי הוא ${what}?${total === undefined ? "" : ` כמה כאלה צפויים מתוך $${total}$?`}`,
      steps, answer: `${p4(p)}${extra}`,
      verified: Math.abs(p - true_) < 0.0035, sketch: lawPicture(Z, areas, marks),
      note: "המספרים הם מהטבלה שבדף הנוסחאות, ולכן התוצאה יכולה להיות שונה מעט ממחשבון.",
    };
  }

  const p = share(need(d.p, "האחוז"));
  const above = d.ask === "valueAbove";
  const left = above ? 1 - p : p;
  if (above) say(`אם $${percent(p)}$ נמצאים מעל, השאר מתחת`, `1-${p4(p)}=${p4(left)}`);
  const { z, near } = zOf(left);
  say(left < 0.5 ? "מחפשים את השטח **בתוך** הטבלה. הוא קטן מחצי, ולכן $z$ שלילי" : "מחפשים את השטח **בתוך** הטבלה", near.length > 1 && z !== near[0] ? r`P(z<${Math.min(...near)})=${p4(phi(Math.min(...near)))},\quad P(z<${Math.max(...near)})=${p4(phi(Math.max(...near)))}\ \Rightarrow\ z\approx ${z}` : r`P(z<${near[0]})=${p4(phi(near[0]))}\ \Rightarrow\ z${phi(near[0]) === Number(left.toFixed(4)) ? "=" : r`\approx `}${z}`);
  if (d.ask === "value" || above) {
    const x = m + z * sd;
    say("חוזרים מציון התקן לערך", r`x=\overline x+z\cdot S=${num(m)}${signed(z)}\cdot ${num(sd)}${eq(x)}`);
    return {
      question: `${intro}\nמצא את הערך ש-$${percent(p)}$ מהערכים ${above ? "גדולים" : "קטנים"} ממנו.`,
      steps, answer: `x${eq(x)}`, verified: Math.abs(Z.cdf((x - m) / sd) - left) < 0.0035,
      sketch: lawPicture(Z, above ? [[z, Infinity]] : [[-Infinity, z]], [middle(m), mark(z, x)]),
    };
  }
  const x = need(d.x, "הערך x");
  if (d.ask === "mean") {
    const found = x - z * sd;
    say("מציבים בנוסחה של ציון התקן", r`${z}=\frac{${num(x)}-\overline x}{${num(sd)}}`);
    say("מבודדים את הממוצע", r`\overline x=${num(x)}${minus(z)}\cdot ${num(sd)}${eq(found)}`);
    return { question: `${intro} ידוע ש-$${percent(p)}$ מהערכים קטנים מ-$${num(x)}$.\nמצא את הממוצע.`, steps, answer: r`\overline x${eq(found)}`, verified: Math.abs(Z.cdf((x - found) / sd) - p) < 0.0035, sketch: lawPicture(Z, [[-Infinity, z]], [middle(found), mark(z, x)]) };
  }
  if (z === 0) throw new NoWay("אם מחצית מהערכים קטנים מ-x, אז x הוא הממוצע, ואי אפשר למצוא ממנו את סטיית התקן");
  const found = (x - m) / z;
  if (!(found > 0)) throw new NoWay(`הנתונים לא מתאימים: ערך שפחות ${p < 0.5 ? "ממחצית" : "מכל"} הערכים קטנים ממנו נמצא ${p < 0.5 ? "מתחת" : "מעל"} לממוצע`);
  say("מציבים בנוסחה של ציון התקן", r`${z}=\frac{${num(x)}${minus(m)}}{S}`);
  say("מבודדים את סטיית התקן", r`S=\frac{${num(x - m)}}{${z}}${eq(found)}`);
  return { question: `${intro} ידוע ש-$${percent(p)}$ מהערכים קטנים מ-$${num(x)}$.\nמצא את סטיית התקן.`, steps, answer: `S${eq(found)}`, verified: Math.abs(Z.cdf((x - m) / found) - p) < 0.0035, sketch: lawPicture(Z, [[-Infinity, z]], [middle(m), mark(z, x)]) };
}

// ---------------- correlation and the regression line ----------------

export interface Summary { xMean: number; yMean: number; sx: number; sy: number; r: number }

/** From the points, or from the five numbers of the formula sheet. */
export function regression({ xs, ys, summary, at }: { xs?: number[]; ys?: number[]; summary?: Summary; at?: number }): Solved4 {
  const steps: Step[] = [];
  const say = (why: string, latex: string) => steps.push({ why, latex });
  let s: Summary;
  let question: string;
  let ok = true;
  let sketch: Skeleton[] = [];
  let range: [number, number] | null = null;
  if (summary) {
    s = summary;
    if (!(s.sx > 0 && s.sy > 0)) throw new NoWay("סטיות התקן צריכות להיות חיוביות");
    if (!(Math.abs(s.r) <= 1)) throw new NoWay("מקדם המתאם הוא בין 1- ל-1");
    question = r`נתונים שני משתנים: $\overline x=${num(s.xMean)}$, $\overline y=${num(s.yMean)}$, $S_x=${num(s.sx)}$, $S_y=${num(s.sy)}$ ומקדם המתאם $r=${num(s.r)}$.`;
  } else {
    if (!xs || !ys) throw new NoWay("חסרים נתונים");
    const f = fitLine(xs, ys);
    const { n: N, xMean, yMean } = f;
    s = { xMean, yMean, sx: Math.sqrt(f.sxx / N), sy: Math.sqrt(f.syy / N), r: f.r };
    question = `נתונות $${N}$ תצפיות:\n$$\\begin{array}{c|${"c".repeat(N)}} x&${xs.map(num).join("&")}\\\\ \\hline y&${ys.map(num).join("&")}\\end{array}$$`;
    if (N > 10) throw new NoWay("עד 10 תצפיות. לנתונים ארוכים יש את הכלי ״ניתוח נתונים״");
    say("הממוצעים", r`\overline x=\frac{${num(sum(xs))}}{${N}}${eq(xMean)},\qquad \overline y=\frac{${num(sum(ys))}}{${N}}${eq(yMean)}`);
    const rows = xs.map((x, i) => [x, ys[i], x - xMean, ys[i] - yMean, (x - xMean) ** 2, (ys[i] - yMean) ** 2, (x - xMean) * (ys[i] - yMean)].map(num).join("&"));
    say("הסטיות מהממוצע, הריבועים והמכפלות. בשורה האחרונה הסכומים", r`\begin{array}{cc|cc|ccc} x&y&x-\overline x&y-\overline y&(x-\overline x)^2&(y-\overline y)^2&(x-\overline x)(y-\overline y)\\ \hline ${rows.join("\\\\ ")}\\ \hline &&&&${num(f.sxx)}&${num(f.syy)}&${num(f.sxy)}\end{array}`);
    say("סטיות התקן", r`S_x=\sqrt{\frac{${num(f.sxx)}}{${N}}}${eq(s.sx)},\qquad S_y=\sqrt{\frac{${num(f.syy)}}{${N}}}${eq(s.sy)}`);
    say("מקדם המתאם", r`r=\frac{${num(f.sxy)}}{N\cdot S_x\cdot S_y}=\frac{${num(f.sxy)}}{${N}\cdot ${num(s.sx)}\cdot ${num(s.sy)}}${eq(f.r)}`);
    ok = close(f.sxy / (N * s.sx * s.sy), f.r) && close((f.r * s.sy) / s.sx, f.b1) && close(yMean - f.b1 * xMean, f.b0);
    sketch = scatter(xs, ys);
    range = [Math.min(...xs), Math.max(...xs)];
  }
  const size = Math.abs(s.r);
  steps.push({ text: `המתאם ${s.r === 0 ? "הוא 0: אין קשר ליניארי" : `**${s.r > 0 ? "חיובי" : "שלילי"}**: כש-$x$ גדל, $y$ נוטה ${s.r > 0 ? "לגדול" : "לקטון"}`}. ${size > 1 - 1e-9 ? "כל הנקודות על ישר אחד." : size >= 0.7 ? "הערך המוחלט קרוב ל-$1$, ולכן הקשר הליניארי חזק." : size > 0 ? "ככל ש-$|r|$ קרוב ל-$0$, הקשר הליניארי חלש יותר." : ""}` });
  const m = (s.r * s.sy) / s.sx;
  const b = s.yMean - m * s.xMean;
  say("שיפוע קו הרגרסיה", r`m=r\cdot\frac{S_y}{S_x}=${num(s.r)}\cdot\frac{${num(s.sy)}}{${num(s.sx)}}${eq(m)}`);
  say(r`הקו עובר בנקודת הממוצעים $(\overline x,\overline y)$`, r`y-\overline y=m(x-\overline x)\ \Rightarrow\ y${minus(s.yMean)}=${num(m)}\left(x${minus(s.xMean)}\right)`);
  const equation = `y=${m === 0 ? num(b) : `${num(m)}x${Math.abs(b) < 1e-9 ? "" : signed(b)}`}`;
  say("המשוואה", equation);
  let answer = summary ? equation : `r${eq(s.r)},\\quad ${equation}`;
  if (at !== undefined) {
    const y = m * at + b;
    say(`ניבוי: מציבים $x=${num(at)}$`, r`y=${num(m)}\cdot ${par(at)}${Math.abs(b) < 1e-9 ? "" : signed(b)}${eq(y)}`);
    if (range && (at < range[0] || at > range[1])) steps.push({ text: `**שים לב:** $x=${num(at)}$ מחוץ לתחום הנתונים, ולכן הניבוי פחות אמין.` });
    answer += `,\\quad y(${num(at)})${eq(y)}`;
    ok &&= close((y - s.yMean) / s.sy, (s.r * (at - s.xMean)) / s.sx, 1e-7);
  }
  return {
    question: `${question}\n${summary ? "מצא את משוואת קו הרגרסיה" : "חשב את מקדם המתאם ומצא את משוואת קו הרגרסיה"}${at === undefined ? "." : `, ונבא את $y$ כאשר $x=${num(at)}$.`}`,
    steps, answer, verified: ok, sketch, note: "מתאם מראה קשר בנתונים, ולא שמשתנה אחד גורם לשני.",
  };
}

// ---------------- testing a hypothesis about a mean ----------------

export type Tail = "more" | "less" | "other";
export interface TestData { mu: number; sigma: number; n: number; mean: number; /** The level of significance, 0.05 for example. */ alpha: number; tail: Tail }

export function testMean({ mu, sigma, n, mean: seen, alpha, tail }: TestData): Solved4 {
  if (!(sigma > 0)) throw new NoWay("סטיית התקן צריכה להיות חיובית");
  if (!(Number.isInteger(n) && n > 0)) throw new NoWay("גודל המדגם הוא מספר שלם וחיובי");
  if (!(alpha >= 0.002 && alpha <= 0.25)) throw new NoWay("רמת המובהקות היא בדרך כלל 0.05 או 0.01");
  const steps: Step[] = [];
  const say = (why: string, latex: string) => steps.push({ why, latex });
  const sign = { more: ">", less: "<", other: r`\ne ` }[tail];
  say("השערת האפס היא מה שהיה ידוע עד עכשיו, וההשערה החלופית היא מה שרוצים לבדוק", r`H_0:\ \mu=${num(mu)}\qquad H_1:\ \mu${sign}${num(mu)}`);
  const error = sigma / Math.sqrt(n);
  say("סטיית התקן של ממוצע המדגם", r`\frac{\sigma}{\sqrt n}=\frac{${num(sigma)}}{\sqrt{${n}}}${eq(error)}`);
  const z = (seen - mu) / error;
  const short = round2(z);
  say("ציון התקן של ממוצע המדגם, אם השערת האפס נכונה", r`z=\frac{\overline x-\mu}{\sigma/\sqrt n}=\frac{${num(seen)}${minus(mu)}}{${num(error)}}${close(z, short, 1e-12) ? "=" : r`\approx `}${short}`);
  const part = tail === "other" ? alpha / 2 : alpha;
  const edge = Math.abs(zOf(1 - part).z);
  if (tail === "other") steps.push({ text: `המבחן **דו־צדדי**, ולכן מחלקים את רמת המובהקות בין שני הזנבות: $${p4(alpha)}:2=${p4(part)}$ בכל צד.` });
  say("הערך הקריטי, מהטבלה", tail === "less" ? `P(z<-${edge})\\approx ${p4(part)}` : `P(z<${edge})\\approx 1-${p4(part)}=${p4(1 - part)}`);
  const rule = { more: `z>${edge}`, less: `z<-${edge}`, other: `|z|>${edge}` }[tail];
  say("דוחים את השערת האפס אם", rule);
  const out = tail === "more" ? z > edge : tail === "less" ? z < -edge : Math.abs(z) > edge;
  const where = { more: `${short}${out ? ">" : r`\le `}${edge}`, less: `${short}${out ? "<" : r`\ge `}-${edge}`, other: `|${short}|${out ? ">" : r`\le `}${edge}` }[tail];
  say(out ? "הציון באזור הדחייה" : "הציון לא באזור הדחייה", where);
  steps.push({ text: out ? `**דוחים את השערת האפס** ברמת מובהקות $${p4(alpha)}$: המדגם תומך בהשערה החלופית.` : `**לא דוחים את השערת האפס** ברמת מובהקות $${p4(alpha)}$: אין במדגם די ראיות להשערה החלופית.` });
  // the same decision by the area of the tail, with the exact law and not the printed table
  const tailArea = tail === "more" ? 1 - Z.cdf(z) : tail === "less" ? Z.cdf(z) : 2 * (1 - Z.cdf(Math.abs(z)));
  const areas: [number, number][] = [...(tail === "less" ? [] : [[edge, Infinity] as [number, number]]), ...(tail === "more" ? [] : [[-Infinity, -edge] as [number, number]])];
  const what = { more: "גדול מ", less: "קטן מ", other: "שונה מ" }[tail];
  return {
    question: `לפי הידוע, הערכים מתפלגים נורמלית עם ממוצע $\\mu=${num(mu)}$ וסטיית תקן $\\sigma=${num(sigma)}$. במדגם של $${n}$ התקבל ממוצע $\\overline x=${num(seen)}$.\nבדוק ברמת מובהקות $${p4(alpha)}$ אם הממוצע ${what}-$${num(mu)}$.`,
    steps, answer: `z\\approx ${short}`, verified: out === tailArea < alpha || Math.abs(tailArea - alpha) < 0.001,
    sketch: lawPicture(Z, areas, [...areas.map(([a, b]) => ({ at: Number.isFinite(a) ? a : b })), { at: z, label: `z=${short}`, color: COLORS.ink, tall: true }]),
  };
}

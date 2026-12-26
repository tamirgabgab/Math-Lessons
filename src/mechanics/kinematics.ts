import { arrow, polyline, type P } from "../draw/figures";
import { axesBox } from "../physics/draw";
import { amount, br, cos, deg, G_FIELD, is, of, rad, same, say, sin, sq, tidy, type Answer, type Given, type Subject } from "../physics/core";
import { COLORS, dot, line, text, type Skeleton } from "../probability/shapes";
import { Notes } from "../steps/common";

const r = String.raw;
type Key = "v0" | "v" | "a" | "t" | "x";
type Known = Record<Key, number>;
const NAME: Record<Key, string> = { v0: "v_0", v: "v", a: "a", t: "t", x: r`\Delta x` };
const UNIT: Record<Key, string> = { v0: "m/s", v: "m/s", a: "m/s^2", t: "s", x: "m" };
const KEYS: Key[] = ["v0", "v", "a", "t", "x"];

/** The five formulas of constant acceleration. Each is known by the quantity that it doesn't have. */
const FORMULA: Record<Key, string> = {
  x: "v=v_0+at",
  v: r`\Delta x=v_0t+\tfrac12at^2`,
  t: r`v^2=v_0^2+2a\,\Delta x`,
  a: r`\Delta x=\frac{v_0+v}{2}\cdot t`,
  v0: r`\Delta x=vt-\tfrac12at^2`,
};
const GAP: Record<Key, (k: Known) => number> = {
  x: (k) => k.v - k.v0 - k.a * k.t,
  v: (k) => k.x - k.v0 * k.t - (k.a * k.t ** 2) / 2,
  t: (k) => k.v ** 2 - k.v0 ** 2 - 2 * k.a * k.x,
  a: (k) => k.x - ((k.v0 + k.v) / 2) * k.t,
  v0: (k) => k.x - k.v * k.t + (k.a * k.t ** 2) / 2,
};
const NONE = "אין תנועה כזאת: הנתונים סותרים זה את זה";
const div = (a: number, b: number) => {
  if (b === 0) throw new Error(a === 0 ? "הנתונים האלה לא מספיקים כדי למצוא את השאר" : NONE);
  return a / b;
};
/** One unknown out of one formula: how it is isolated, with the numbers, and its values. */
function isolate(missing: Key, p: Key, k: Known): { latex: string; values: number[]; square?: boolean } {
  const n = (x: number) => br(x);
  const A = amount;
  const root = (x: number, name: string, sum: string) => {
    if (x < -1e-9) throw new Error(NONE);
    const s = Math.sqrt(Math.max(0, x));
    return { latex: `${name}=\\pm\\sqrt{${sum}}=\\pm ${A(s)}`, values: s ? [s, -s] : [0], square: true };
  };
  const one = (latex: string, value: number) => ({ latex: `${latex}${is(tidy(value), UNIT[p])}`, values: [tidy(value)] });
  switch (`${missing}/${p}`) {
    case "x/v": return one(`v=${A(k.v0)}+${n(k.a)}\\cdot ${A(k.t)}`, k.v0 + k.a * k.t);
    case "x/v0": return one(`v_0=v-at=${A(k.v)}-${n(k.a)}\\cdot ${A(k.t)}`, k.v - k.a * k.t);
    case "x/a": return one(`a=\\frac{v-v_0}{t}=\\frac{${A(k.v)}-${n(k.v0)}}{${A(k.t)}}`, div(k.v - k.v0, k.t));
    case "x/t": return one(`t=\\frac{v-v_0}{a}=\\frac{${A(k.v)}-${n(k.v0)}}{${A(k.a)}}`, div(k.v - k.v0, k.a));
    case "v/x": return one(`\\Delta x=${n(k.v0)}\\cdot ${A(k.t)}+\\tfrac12\\cdot ${n(k.a)}\\cdot ${sq(k.t)}`, k.v0 * k.t + (k.a * k.t ** 2) / 2);
    case "v/v0": return one(`v_0=\\frac{\\Delta x-\\frac12at^2}{t}=\\frac{${A(k.x)}-\\frac12\\cdot ${n(k.a)}\\cdot ${sq(k.t)}}{${A(k.t)}}`, div(k.x - (k.a * k.t ** 2) / 2, k.t));
    case "v/a": return one(`a=\\frac{2(\\Delta x-v_0t)}{t^2}=\\frac{2(${A(k.x)}-${n(k.v0)}\\cdot ${A(k.t)})}{${sq(k.t)}}`, div(2 * (k.x - k.v0 * k.t), k.t ** 2));
    case "t/v": return root(k.v0 ** 2 + 2 * k.a * k.x, "v", `${sq(k.v0)}+2\\cdot ${n(k.a)}\\cdot ${n(k.x)}`);
    case "t/v0": return root(k.v ** 2 - 2 * k.a * k.x, "v_0", `${sq(k.v)}-2\\cdot ${n(k.a)}\\cdot ${n(k.x)}`);
    case "t/a": return one(`a=\\frac{v^2-v_0^2}{2\\Delta x}=\\frac{${sq(k.v)}-${sq(k.v0)}}{2\\cdot ${n(k.x)}}`, div(k.v ** 2 - k.v0 ** 2, 2 * k.x));
    case "t/x": return one(`\\Delta x=\\frac{v^2-v_0^2}{2a}=\\frac{${sq(k.v)}-${sq(k.v0)}}{2\\cdot ${n(k.a)}}`, div(k.v ** 2 - k.v0 ** 2, 2 * k.a));
    case "a/x": return one(`\\Delta x=\\frac{${A(k.v0)}+${n(k.v)}}{2}\\cdot ${A(k.t)}`, ((k.v0 + k.v) / 2) * k.t);
    case "a/v": return one(`v=\\frac{2\\Delta x}{t}-v_0=\\frac{2\\cdot ${n(k.x)}}{${A(k.t)}}-${n(k.v0)}`, div(2 * k.x, k.t) - k.v0);
    case "a/v0": return one(`v_0=\\frac{2\\Delta x}{t}-v=\\frac{2\\cdot ${n(k.x)}}{${A(k.t)}}-${n(k.v)}`, div(2 * k.x, k.t) - k.v);
    case "a/t": return one(`t=\\frac{2\\Delta x}{v_0+v}=\\frac{2\\cdot ${n(k.x)}}{${A(k.v0)}+${n(k.v)}}`, div(2 * k.x, k.v0 + k.v));
    case "v0/v": return one(`v=\\frac{\\Delta x+\\frac12at^2}{t}=\\frac{${A(k.x)}+\\frac12\\cdot ${n(k.a)}\\cdot ${sq(k.t)}}{${A(k.t)}}`, div(k.x + (k.a * k.t ** 2) / 2, k.t));
    case "v0/a": return one(`a=\\frac{2(vt-\\Delta x)}{t^2}=\\frac{2(${n(k.v)}\\cdot ${A(k.t)}-${n(k.x)})}{${sq(k.t)}}`, div(2 * (k.v * k.t - k.x), k.t ** 2));
  }
  throw new Error(NONE);
}
/** Which unknown is found first (by the formula without the other), and by which formula the second. The quadratic equation for t is never needed. */
const PLAN: Record<string, [first: Key, second: Key, by: Key]> = {
  "v0,v": ["v", "v0", "x"], "v0,a": ["a", "v0", "x"], "v0,t": ["v0", "t", "x"], "v0,x": ["v0", "x", "a"],
  "v,a": ["a", "v", "x"], "v,t": ["v", "t", "x"], "v,x": ["v", "x", "a"],
  "a,t": ["a", "t", "a"], "a,x": ["a", "x", "a"], "t,x": ["t", "x", "a"],
};

export function constant(given: Partial<Known>): Answer & { solutions: Known[] } {
  const missing = KEYS.filter((k) => given[k] === undefined);
  if (missing.length !== 2) throw new Error("ממלאים בדיוק שלושה שדות מתוך חמישה, ואת השניים האחרים משאירים ריקים");
  if (given.t !== undefined && given.t <= 0) throw new Error("הזמן צריך להיות חיובי");
  const n = new Notes();
  const list = KEYS.filter((k) => given[k] !== undefined);
  let [first, second, by] = PLAN[missing.join()];
  const base = { v0: 0, v: 0, a: 0, t: 0, x: 0, ...given };
  // at a constant velocity t can't be found from the change of the velocity
  const steady = given.a === 0 && missing.includes("t");
  if (steady) by = "v";
  n.tell(`**הנתונים:** ${list.map((k) => `$${NAME[k]}=${of(base[k], UNIT[k])}$`).join(", ")}. **מחפשים:** ${missing.map((k) => `$${NAME[k]}$`).join(" ו-")}.`);
  const solutions: Known[] = [];
  n.say(`נוסחה בלי $${NAME[second]}$`, FORMULA[second]);
  const start = isolate(second, first, base);
  n.say("מבודדים ומציבים", start.latex);
  const all = start.values.map((value) => {
    const k: Known = { ...base, [first]: value };
    if (steady) return { k: { ...k, t: div(k.x, k.v0) }, latex: `t=\\frac{\\Delta x}{v_0}=\\frac{${amount(k.x)}}{${amount(k.v0)}}` };
    const next = isolate(by, second, k);
    return { k: { ...k, [second]: next.values[0] }, latex: next.latex };
  });
  const good = all.filter(({ k }) => k.t >= -1e-12);
  if (!good.length) throw new Error("אין פתרון עם זמן חיובי. בודקים את הסימנים של הנתונים");
  n.say(`נוסחה למציאת $${NAME[second]}$`, steady ? r`\Delta x=v_0t` : FORMULA[by]);
  for (const { k, latex } of all) {
    const name = start.values.length > 1 ? `עבור $${NAME[first]}=${of(k[first], UNIT[first])}$` : "מציבים";
    n.say(name, steady ? `${latex}${is(k.t, "s")}` : latex);
    if (k.t < -1e-12) n.tell("הזמן שלילי, ולכן פוסלים.");
    else solutions.push(k);
  }
  const unique = solutions.filter((k, i) => solutions.findIndex((o) => KEYS.every((x) => same(o[x], k[x], 1))) === i);
  if (unique.length > 1) n.tell(first === "v" ? "שני הפתרונות אפשריים: הגוף עובר באותו מקום פעמיים, פעם בכל כיוון." : "שני הפתרונות אפשריים: אפשר להתחיל לנוע בכל אחד מהכיוונים.");
  n.tell(`**תשובה:** ${unique.map((k) => missing.map((m) => `$${NAME[m]}${is(k[m], UNIT[m])}$`).join(", ")).join(" או ")}`);
  const size = (k: Known) => Math.abs(k.v0) + Math.abs(k.v) + Math.abs(k.a * k.t) + Math.abs(k.x);
  return {
    question: `גוף נע לאורך קו ישר בתאוצה קבועה. נתון: ${list.map((k) => `$${NAME[k]}=${of(base[k], UNIT[k])}$`).join(", ")}. מצא את ${missing.map((k) => `$${NAME[k]}$`).join(" ואת ")}.`,
    steps: n.steps,
    verified: unique.every((k) => KEYS.every((f) => Math.abs(GAP[f](k)) < 1e-6 * (1 + size(k) ** (f === "t" ? 2 : 1)))),
    solutions: unique,
    sim: { id: "motion", state: { x0: 0, v0: unique[0].v0, a: unique[0].a, end: Math.max(0.5, Number((unique[0].t || 4).toPrecision(4))), t: 1 } },
  };
}

/** Straight up or down from a height. The axis points up. */
export function vertical(h: number, v0: number, g: number): Answer & { T: number; top: number; end: number } {
  const n = new Notes();
  n.tell("**ציר** $y$ כלפי מעלה, והראשית על הקרקע. התאוצה כל הזמן $a=-g$.");
  n.say("המהירות", `v=v_0-gt=${amount(v0)}-${amount(g)}t`);
  n.say("הגובה", `y=y_0+v_0t-\\tfrac12gt^2=${amount(h)}${v0 < 0 ? "-" : "+"}${amount(Math.abs(v0))}t-${amount(g / 2)}t^2`);
  let top = h;
  if (v0 > 0) {
    n.say("בשיא המהירות אפס", `0=${amount(v0)}-${amount(g)}t\\ \\Rightarrow\\ t${is(v0 / g, "s")}`);
    top = h + v0 ** 2 / (2 * g);
    n.say("גובה השיא", `y_{\\max}=y_0+\\frac{v_0^2}{2g}=${amount(h)}+\\frac{${sq(v0)}}{2\\cdot ${amount(g)}}${is(top, "m")}`);
  }
  const root = Math.sqrt(v0 ** 2 + 2 * g * h);
  const T = (v0 + root) / g;
  if (T <= 0) throw new Error("הגוף כבר על הקרקע. נותנים גובה חיובי או מהירות כלפי מעלה");
  n.say("בקרקע הגובה אפס", `${amount(h)}${v0 < 0 ? "-" : "+"}${amount(Math.abs(v0))}t-${amount(g / 2)}t^2=0`);
  n.say("הפתרון החיובי", `t=\\frac{v_0+\\sqrt{v_0^2+2gy_0}}{g}${is(T, "s")}`);
  const end = v0 - g * T;
  n.say("המהירות בפגיעה", `v=${amount(v0)}-${amount(g)}\\cdot ${amount(T)}${is(end, "m/s")}`);
  n.tell("המינוס אומר שהמהירות כלפי מטה.");
  return {
    question: v0 === 0 ? `גוף משוחרר ממנוחה מגובה ${say(h, "m")} מעל הקרקע ($g=${of(g, "m/s^2")}$). מצא את זמן הנפילה ואת מהירות הפגיעה בקרקע.` : `גוף נזרק ${v0 > 0 ? "אנכית כלפי מעלה" : "אנכית כלפי מטה"} מגובה ${say(h, "m")} במהירות ${say(Math.abs(v0), "m/s")} ($g=${of(g, "m/s^2")}$). מצא ${v0 > 0 ? "את הגובה המרבי, " : ""}את הזמן עד הפגיעה בקרקע ואת מהירות הפגיעה.`,
    steps: n.steps,
    verified: same(end ** 2, v0 ** 2 + 2 * g * h) && Math.abs(h + v0 * T - (g * T * T) / 2) < 1e-7 * (1 + h),
    T, top, end,
    sim: { id: "motion", state: { x0: h, v0, a: -g, end: Number(T.toPrecision(4)), t: 1 } },
  };
}

interface Body { x: number; v: number; a: number; late: number }
/** Two bodies on one line. The second may start later. */
export function meeting(A: Body, B: Body): Answer & { times: number[] } {
  const n = new Notes();
  const name = (b: Body, i: number) => {
    const s = b.late ? `(t-${amount(b.late)})` : "t";
    const parts = [b.x ? amount(b.x) : "", b.v ? `${b.v < 0 ? "-" : b.x ? "+" : ""}${Math.abs(b.v) === 1 ? "" : amount(Math.abs(b.v))}${s}` : "", b.a ? `${b.a < 0 ? "-" : b.x || b.v ? "+" : ""}${Math.abs(b.a) === 2 ? "" : amount(Math.abs(b.a) / 2)}${s}^2` : ""].join("");
    return `x_${i}(t)=${parts || "0"}`;
  };
  n.say("הגוף הראשון", name(A, 1));
  n.say(B.late ? "הגוף השני, שיצא מאוחר יותר" : "הגוף השני", name(B, 2));
  // x1 − x2 = p t² + q t + c
  const p = (A.a - B.a) / 2;
  const q = tidy(A.v - B.v + B.a * B.late, Math.abs(A.v) + Math.abs(B.v));
  const c = tidy(A.x - B.x + B.v * B.late - (B.a * B.late ** 2) / 2, Math.abs(A.x) + Math.abs(B.x) + 1);
  n.say("בפגישה המקומות שווים", "x_1(t)=x_2(t)");
  const terms = [p ? `${p === 1 ? "" : p === -1 ? "-" : amount(p)}t^2` : "", q ? `${q > 0 && p ? "+" : ""}${q === 1 ? "" : q === -1 ? "-" : amount(q)}t` : "", c ? `${c > 0 && (p || q) ? "+" : ""}${amount(c)}` : ""].join("");
  n.say("מעבירים הכול לאגף אחד", `${terms || "0"}=0`);
  let roots: number[] = [];
  if (p) {
    const D = q * q - 4 * p * c;
    if (D >= -1e-12) roots = [(-q - Math.sqrt(Math.max(0, D))) / (2 * p), (-q + Math.sqrt(Math.max(0, D))) / (2 * p)].sort((a, b) => a - b);
  } else if (q) roots = [-c / q];
  else if (!c) throw new Error("הגופים נעים יחד כל הזמן");
  const all = roots.filter((t, i) => i === 0 || !same(t, roots[0]));
  if (all.length) n.say("הפתרונות", all.map((t) => `t${is(tidy(t), "s")}`).join(",\\quad "));
  const first = Math.max(0, B.late);
  const times = all.map((t) => tidy(t)).filter((t) => t >= first - 1e-9);
  if (times.length < all.length) n.tell(B.late ? `פוסלים זמן שלפני היציאה של הגוף השני ($t<${amount(first)}$).` : "פוסלים זמן שלילי.");
  const at = (b: Body, t: number) => b.x + b.v * (t - b.late) + (b.a * (t - b.late) ** 2) / 2;
  for (const t of times) n.say(`המקום בפגישה, $t=${amount(t)}$`, `x_1(${amount(t)})${is(tidy(at(A, t)), "m")}`);
  if (!times.length) n.tell("**תשובה:** הגופים לא נפגשים.");
  else n.tell(`**תשובה:** ${times.length > 1 ? "הם נפגשים פעמיים" : "הם נפגשים פעם אחת"}: ${times.map((t) => `אחרי ${say(t, "s")}, במקום ${say(tidy(at(A, t)), "m")}`).join(", וגם ")}.`);
  const story = (b: Body) => `$x_0=${of(b.x, "m")}$, $v_0=${of(b.v, "m/s")}$, $a=${of(b.a, "m/s^2")}$`;
  return {
    question: `שני גופים נעים לאורך אותו ציר. הגוף הראשון: ${story(A)}. הגוף השני: ${story(B)}${B.late ? `, והוא יוצא ${say(B.late, "s")} אחרי הראשון` : ""}. מתי והיכן הם נפגשים?`,
    steps: n.steps,
    verified: times.every((t) => Math.abs(at(A, t) - at(B, t)) < 1e-6 * (1 + Math.abs(at(A, t)))),
    times,
  };
}

/** What a graph of the velocity, made of straight lines, says about the motion. */
export function velocityGraph(points: P[]): Answer & { displacement: number; distance: number } {
  if (points.length < 2) throw new Error("צריך לפחות שתי נקודות, למשל 0,0; 4,8; 10,8");
  if (points.some((p, i) => i > 0 && p[0] <= points[i - 1][0])) throw new Error("הזמנים צריכים לגדול מנקודה לנקודה");
  const n = new Notes();
  let [displacement, distance] = [0, 0];
  const areas: string[] = [];
  const list = points.slice(1).map((b, i) => [points[i], b] as const);
  list.forEach(([a, b]) => {
    const slope = (b[1] - a[1]) / (b[0] - a[0]);
    n.say(`השיפוע בין $t=${amount(a[0])}$ ל-$t=${amount(b[0])}$ הוא התאוצה`, `a=\\frac{${amount(b[1])}-${br(a[1])}}{${amount(b[0])}-${amount(a[0])}}${is(slope, "m/s^2")}`);
  });
  for (const [a, b] of list) {
    const between = `בין $t=${amount(a[0])}$ ל-$t=${amount(b[0])}$`;
    if (a[1] * b[1] < 0) {
      const z = a[0] + ((b[0] - a[0]) * a[1]) / (a[1] - b[1]);
      const [s1, s2] = [(a[1] * (z - a[0])) / 2, (b[1] * (b[0] - z)) / 2];
      n.say(`${between} המהירות מתאפסת`, `t${is(z, "s")}`);
      n.say("שני משולשים, אחד מכל צד של הציר", `\\Delta x_1${is(s1, "m")},\\quad \\Delta x_2${is(s2, "m")}`);
      displacement += s1 + s2;
      distance += Math.abs(s1) + Math.abs(s2);
      areas.push(br(tidy(s1)), br(tidy(s2)));
      continue;
    }
    const s = ((a[1] + b[1]) / 2) * (b[0] - a[0]);
    const kind = a[1] === b[1] ? "מלבן" : a[1] === 0 || b[1] === 0 ? "משולש" : "טרפז";
    n.say(`${between}: שטח ${kind}`, `\\Delta x=${kind === "מלבן" ? `${br(a[1])}\\cdot ${amount(b[0] - a[0])}` : `\\frac{${amount(a[1])}+${br(b[1])}}{2}\\cdot ${amount(b[0] - a[0])}`}${is(s, "m")}`);
    displacement += s;
    distance += Math.abs(s);
    areas.push(br(s));
  }
  n.say("ההעתק: סכום השטחים עם הסימן", `\\Delta x=${areas.join("+")}${is(tidy(displacement, distance), "m")}`);
  n.say("הדרך: סכום השטחים בערך מוחלט", `s${is(distance, "m")}`);
  const time = points[points.length - 1][0] - points[0][0];
  n.say("המהירות הממוצעת", `\\overline v=\\frac{\\Delta x}{\\Delta t}=\\frac{${amount(tidy(displacement, distance))}}{${amount(time)}}${is(tidy(displacement / time, distance), "m/s")}`);
  // a second calculation: thin strips
  const at = (t: number) => { const [a, b] = list.find(([, q]) => t <= q[0]) ?? list[list.length - 1]; return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]); };
  const N = 20000;
  let [s1, s2] = [0, 0];
  for (let i = 0; i < N; i++) { const v = at(points[0][0] + (time * (i + 0.5)) / N); s1 += (v * time) / N; s2 += (Math.abs(v) * time) / N; }
  return {
    question: `נתון גרף המהירות של גוף כפונקציה של הזמן. הוא מורכב מקטעים ישרים בין הנקודות ${points.map((p) => `$(${amount(p[0])},${amount(p[1])})$`).join(", ")}, והזמן בשניות והמהירות במטר לשנייה. מצא את התאוצה בכל קטע, את ההעתק, את הדרך הכוללת ואת המהירות הממוצעת.`,
    steps: n.steps,
    verified: Math.abs(s1 - displacement) < 1e-3 * (1 + distance) && Math.abs(s2 - distance) < 1e-3 * (1 + distance),
    displacement, distance,
    open: true,
    figure: axesBox([points], { x: "t (s)", y: "v (m/s)" }),
  };
}
export const readPoints = (raw: string): P[] => raw.split(/[;\n]/).map((s) => s.trim()).filter(Boolean).map((s) => {
  const m = s.replace(/[()]/g, "").split(/[,\s]+/).filter(Boolean).map(Number);
  if (m.length !== 2 || m.some((x) => !Number.isFinite(x))) throw new Error(`לא הצלחתי לקרוא את הנקודה "${s}". כותבים זמן, מהירות, למשל 0,0; 4,8`);
  return [m[0], m[1]] as P;
});

export interface Shot { h: number; v0: number; angle: number; g: number; d?: number | null; t?: number | null }
export function projectile({ h, v0, angle, g, d = null, t = null }: Shot): Answer & { T: number; range: number; top: number } {
  if (v0 <= 0) throw new Error("המהירות ההתחלתית צריכה להיות חיובית");
  if (Math.abs(angle) >= 90) throw new Error("לזריקה אנכית יש שאלה משלה. כאן הזווית בין -90 ל-90 מעלות");
  const n = new Notes();
  const [vx, vy] = [v0 * cos(angle), v0 * sin(angle)];
  n.tell("**צירים:** $x$ אופקי ו-$y$ כלפי מעלה, והראשית על הקרקע מתחת לנקודת הזריקה.");
  if (angle === 0) n.say("הזריקה אופקית", `v_x=v_0${is(v0, "m/s")},\\qquad v_{0y}=0`);
  else {
    n.say("הרכיב האופקי, קבוע", `v_x=v_0\\cos\\alpha=${amount(v0)}\\cos ${of(angle, "°")}${is(vx, "m/s")}`);
    n.say("הרכיב האנכי בהתחלה", `v_{0y}=v_0\\sin\\alpha=${amount(v0)}\\sin ${br(angle)}^{\\circ}${is(vy, "m/s")}`);
  }
  n.say("משוואות התנועה", `x=${amount(vx)}t,\\qquad y=${amount(h)}${vy ? `${vy < 0 ? "-" : "+"}${amount(Math.abs(vy))}t` : ""}-${amount(g / 2)}t^2`);
  let top = h;
  if (vy > 0) {
    n.say("בשיא $v_y=0$", `t=\\frac{v_{0y}}{g}=\\frac{${amount(vy)}}{${amount(g)}}${is(vy / g, "s")}`);
    top = h + vy ** 2 / (2 * g);
    n.say("הגובה המרבי", `y_{\\max}=y_0+\\frac{v_{0y}^2}{2g}=${amount(h)}+\\frac{${sq(vy)}}{${amount(2 * g)}}${is(top, "m")}`);
  }
  const T = (vy + Math.sqrt(vy ** 2 + 2 * g * h)) / g;
  if (T <= 0) throw new Error("הגוף נזרק מהקרקע כלפי מטה. משנים את הגובה או את הזווית");
  n.say("בפגיעה בקרקע $y=0$", vy ? `t=\\frac{v_{0y}+\\sqrt{v_{0y}^2+2gy_0}}{g}${is(T, "s")}` : `t=\\sqrt{\\frac{2y_0}{g}}=\\sqrt{\\frac{${amount(2 * h)}}{${amount(g)}}}${is(T, "s")}`);
  const range = vx * T;
  n.say("המרחק האופקי", `x=v_xt=${amount(vx)}\\cdot ${amount(T)}${is(range, "m")}`);
  const end = vy - g * T;
  n.say("הרכיב האנכי בפגיעה", `v_y=${amount(vy)}-${amount(g)}\\cdot ${amount(T)}${is(end, "m/s")}`);
  const speed = Math.hypot(vx, end);
  n.say("גודל המהירות", `v=\\sqrt{v_x^2+v_y^2}=\\sqrt{${sq(vx)}+${sq(end)}}${is(speed, "m/s")}`);
  n.say("הזווית מתחת לאופק", `\\tan\\theta=\\frac{|v_y|}{v_x}\\ \\Rightarrow\\ \\theta${is(deg(Math.atan2(-end, vx)), "°")}`);
  if (d !== null) {
    if (d <= 0) throw new Error("המרחק האופקי צריך להיות חיובי");
    const at = d / vx;
    n.say(`הזמן עד $x=${amount(d)}$`, `t=\\frac{x}{v_x}=\\frac{${amount(d)}}{${amount(vx)}}${is(at, "s")}`);
    if (d > range + 1e-9) n.tell(`זה אחרי הפגיעה בקרקע, ולכן הגוף לא מגיע למרחק ${say(d, "m")} באוויר.`);
    else n.say("הגובה שם", `y${is(tidy(h + vy * at - (g * at * at) / 2, h + 1), "m")}`);
  }
  if (t !== null) {
    if (t < 0) throw new Error("הזמן לא יכול להיות שלילי");
    if (t > T + 1e-9) n.tell(`אחרי ${say(t, "s")} הגוף כבר על הקרקע.`);
    else {
      n.say(`המקום אחרי $${of(t, "s")}$`, `x${is(vx * t, "m")},\\qquad y${is(tidy(h + vy * t - (g * t * t) / 2, h + 1), "m")}`);
      n.say("והמהירות", `v_x${is(vx, "m/s")},\\qquad v_y${is(tidy(vy - g * t, v0), "m/s")}`);
    }
  }
  const pts = Array.from({ length: 61 }, (_, i): P => [(range * i) / 60, h + (vy * T * i) / 60 - (g * ((T * i) / 60) ** 2) / 2]);
  return {
    question: `גוף נזרק ${h ? `מגובה ${say(h, "m")} מעל הקרקע` : "מהקרקע"} במהירות ${say(v0, "m/s")}${angle === 0 ? " בכיוון אופקי" : ` בזווית $${of(Math.abs(angle), "°")}$ ${angle > 0 ? "מעל" : "מתחת ל"}${angle > 0 ? " האופק" : "אופק"}`} ($g=${of(g, "m/s^2")}$, בלי התנגדות אוויר). מצא ${vy > 0 ? "את הגובה המרבי, " : ""}את זמן המעוף, את המרחק האופקי ואת מהירות הפגיעה${d !== null ? `, ואת הגובה במרחק אופקי ${say(d, "m")}` : ""}${t !== null ? `, ואת המקום והמהירות אחרי ${say(t, "s")}` : ""}.`,
    steps: n.steps,
    // the energy gives the same speed, and the path passes through the place of the fall
    verified: same(speed ** 2, v0 ** 2 + 2 * g * h) && Math.abs(h + range * Math.tan(rad(angle)) - (g * range ** 2) / (2 * vx ** 2)) < 1e-6 * (1 + h + range),
    T, range, top,
    figure: path(pts, [vx, vy], h),
    sim: { id: "projectile", state: { h, v0, angle, g, t: 1 } },
  };
}
/** The path in its real proportions, with the first velocity and its parts. */
function path(pts: P[], v: P, h: number): Skeleton[] {
  const [w, high] = [Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
  const k = Math.min(420 / w, 260 / high);
  const at = (p: P): P => [p[0] * k, -p[1] * k];
  const size = 80 / Math.hypot(...v);
  const o = at([0, h]);
  const out: Skeleton[] = [line(-30, 0, w * k + 50, 0, { color: COLORS.muted }), polyline(pts.map(at), { color: COLORS.sets[0], width: 3 }), dot(...o), dot(...at(pts[pts.length - 1]))];
  if (h) out.push(line(o[0], 0, ...o, { dashed: true, color: COLORS.muted }), text(-16, o[1] / 2, "h", { anchor: "right" }));
  if (v[1]) out.push(arrow(o, [o[0] + v[0] * size, o[1]], { color: COLORS.sets[2] }), arrow(o, [o[0], o[1] - v[1] * size], { color: COLORS.sets[2] }));
  out.push(arrow(o, [o[0] + v[0] * size, o[1] - v[1] * size], { color: COLORS.sets[1], width: 3 }), text(o[0] + v[0] * size + 16, o[1] - v[1] * size - 6, "v₀", { color: COLORS.sets[1], anchor: "left" }));
  return out;
}

/** A boat that crosses a river: the velocities add up as vectors. */
export function river(width: number, boat: number, stream: number, aim: "across" | "straight"): Answer & { time: number; drift: number } {
  const n = new Notes();
  n.tell("המהירות ביחס לקרקע היא סכום וקטורי: $\\vec v=\\vec v_1+\\vec v_2$, כאשר $v_1$ היא מהירות הסירה ביחס למים ו-$v_2$ היא מהירות הזרם. ציר $x$ לאורך הנהר, וציר $y$ לרוחבו.");
  if (aim === "across") {
    const time = width / boat;
    n.say("חרטום הסירה ניצב לגדה, ולכן הזמן תלוי רק במהירות שלה", `t=\\frac{d}{v_1}=\\frac{${amount(width)}}{${amount(boat)}}${is(time, "s")}`);
    n.say("בינתיים הזרם סוחף אותה", `x=v_2\\,t=${amount(stream)}\\cdot ${amount(time)}${is(stream * time, "m")}`);
    const v = Math.hypot(boat, stream);
    n.say("המהירות ביחס לקרקע", `v=\\sqrt{${sq(boat)}+${sq(stream)}}${is(v, "m/s")}`);
    return { question: `נהר ברוחב ${say(width, "m")} זורם במהירות ${say(stream, "m/s")}. סירה שמהירותה ביחס למים ${say(boat, "m/s")} מכוונת את החרטום בניצב לגדה. תוך כמה זמן היא חוצה, ובאיזה מרחק במורד הנהר היא מגיעה לגדה השנייה?`, steps: n.steps, verified: same(v * time, Math.hypot(width, stream * time)), time, drift: stream * time };
  }
  if (stream >= boat) throw new Error("הזרם מהיר מהסירה או שווה לה, ולכן היא לא יכולה לחצות ישר");
  const angle = Math.asin(stream / boat);
  n.say("כדי לחצות ישר, רכיב הסירה לאורך הנהר מבטל את הזרם", `v_1\\sin\\theta=v_2\\ \\Rightarrow\\ \\sin\\theta=\\frac{${amount(stream)}}{${amount(boat)}}`);
  n.say("הזווית מהניצב, נגד הזרם", `\\theta${is(deg(angle), "°")}`);
  const v = Math.sqrt(boat ** 2 - stream ** 2);
  n.say("הרכיב שנשאר לחצייה", `v=\\sqrt{v_1^2-v_2^2}=\\sqrt{${sq(boat)}-${sq(stream)}}${is(v, "m/s")}`);
  n.say("זמן החצייה", `t=\\frac{d}{v}=\\frac{${amount(width)}}{${amount(v)}}${is(width / v, "s")}`);
  return { question: `נהר ברוחב ${say(width, "m")} זורם במהירות ${say(stream, "m/s")}. מהירות הסירה ביחס למים היא ${say(boat, "m/s")}. באיזו זווית צריך לכוון אותה כדי שתחצה ישר אל הנקודה שממול, ותוך כמה זמן תגיע?`, steps: n.steps, verified: same(boat * Math.cos(angle), v), time: width / v, drift: 0 };
}

const body = (g: Given, i: 1 | 2): Body => ({ x: g.num(`x${i}`), v: g.num(`v${i}`), a: g.num(`a${i}`), late: i === 2 ? g.least("late") : 0 });
export const KINEMATICS: Subject[] = [
  {
    id: "line", title: "תנועה בקו ישר",
    tasks: [
      {
        id: "constant", title: "תאוצה קבועה", hint: "ממלאים שלושה נתונים, ומשאירים ריקים את השניים שמחפשים.",
        fields: [{ key: "v0", label: "v₀ (מ׳/ש)", start: "4", optional: true }, { key: "v", label: "v (מ׳/ש)", start: "", optional: true }, { key: "a", label: "a (מ׳/ש²)", start: "2", optional: true }, { key: "t", label: "t (שניות)", start: "5", optional: true }, { key: "x", label: "Δx (מטרים)", start: "", optional: true }],
        examples: [
          ["מהירות והעתק", { v0: "4", v: "", a: "2", t: "5", x: "" }],
          ["בלימה", { v0: "20", v: "0", a: "", t: "", x: "50" }],
          ["חולף פעמיים", { v0: "10", v: "", a: "-2", t: "", x: "16" }],
          ["בלי תאוצה וזמן", { v0: "6", v: "14", a: "", t: "", x: "40" }],
        ],
        solve: (g) => constant(Object.fromEntries(KEYS.map((k) => [k, g.maybe(k)]).filter(([, v]) => v !== null)) as Partial<Known>),
      },
      {
        id: "vertical", title: "נפילה וזריקה אנכית", hint: "מהירות חיובית היא כלפי מעלה, ושלילית כלפי מטה.",
        fields: [{ key: "h", label: "גובה (מ׳)", start: "25" }, { key: "v0", label: "v₀ (מ׳/ש)", start: "20" }, G_FIELD],
        examples: [["זריקה למעלה", { h: "25", v0: "20" }], ["נפילה חופשית", { h: "45", v0: "0" }], ["זריקה למטה", { h: "60", v0: "-5" }]],
        solve: (g) => vertical(g.least("h"), g.num("v0"), g.positive("g")),
      },
      {
        id: "meeting", title: "פגישה של שני גופים",
        fields: [{ key: "x1", label: "x₀ ראשון (מ׳)", start: "0" }, { key: "v1", label: "v₀ ראשון", start: "0" }, { key: "a1", label: "a ראשון", start: "2" }, { key: "x2", label: "x₀ שני (מ׳)", start: "24" }, { key: "v2", label: "v₀ שני", start: "5" }, { key: "a2", label: "a שני", start: "0" }, { key: "late", label: "איחור השני (ש׳)", start: "0" }],
        examples: [
          ["מרדף", { x1: "0", v1: "0", a1: "2", x2: "24", v2: "5", a2: "0", late: "0" }],
          ["זה מול זה", { x1: "0", v1: "12", a1: "0", x2: "100", v2: "-8", a2: "0", late: "0" }],
          ["יוצא באיחור", { x1: "0", v1: "6", a1: "0", x2: "0", v2: "10", a2: "0", late: "4" }],
          ["נפגשים פעמיים", { x1: "0", v1: "10", a1: "0", x2: "8", v2: "0", a2: "2", late: "0" }],
        ],
        solve: (g) => meeting(body(g, 1), body(g, 2)),
      },
      {
        id: "graph", title: "גרף מהירות-זמן",
        fields: [{ key: "points", label: "נקודות הגרף: זמן, מהירות", start: "0,0; 4,8; 10,8; 12,0", wide: true }],
        examples: [["טרפז", { points: "0,0; 4,8; 10,8; 12,0" }], ["משנה כיוון", { points: "0,6; 6,-6; 8,-6" }], ["שלושה שלבים", { points: "0,2; 3,8; 7,8; 11,0" }]],
        solve: (g) => velocityGraph(readPoints(g.text("points"))),
      },
      {
        id: "river", title: "תנועה יחסית: נהר",
        fields: [{ key: "d", label: "רוחב הנהר (מ׳)", start: "120" }, { key: "boat", label: "מהירות הסירה", start: "5" }, { key: "stream", label: "מהירות הזרם", start: "3" }, { key: "aim", label: "הסירה", start: "across", options: [["across", "החרטום ניצב לגדה"], ["straight", "חוצה ישר ממול"]] }],
        examples: [["נסחפת", { aim: "across" }], ["חוצה ישר", { aim: "straight" }]],
        solve: (g) => river(g.positive("d"), g.positive("boat"), g.least("stream"), g.text("aim") as "across"),
      },
    ],
  },
  {
    id: "throw", title: "זריקה במישור",
    tasks: [{
      id: "projectile", title: "זריקה",
      fields: [{ key: "h", label: "גובה (מ׳)", start: "0" }, { key: "v0", label: "v₀ (מ׳/ש)", start: "20" }, { key: "angle", label: "זווית מעל האופק", start: "30" }, G_FIELD, { key: "d", label: "גובה במרחק (מ׳)", start: "", optional: true }, { key: "t", label: "מצב בזמן (ש׳)", start: "", optional: true }],
      examples: [["מהקרקע", { h: "0", v0: "20", angle: "30", d: "", t: "" }], ["אופקית מגובה", { h: "20", v0: "15", angle: "0", d: "", t: "" }], ["מגג, מעל האופק", { h: "15", v0: "20", angle: "30", d: "", t: "" }], ["עובר מעל קיר?", { h: "0", v0: "25", angle: "53", d: "30", t: "" }]],
      solve: (g) => projectile({ h: g.least("h"), v0: g.num("v0"), angle: g.num("angle"), g: g.positive("g"), d: g.maybe("d"), t: g.maybe("t") }),
    }],
  },
];

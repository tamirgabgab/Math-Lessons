import { nice } from "../draw/nice";
import { evaluate } from "../investigate/expr";
import { partial, tex as written } from "../multi/common";
import { Notes, NoWay } from "../steps/common";
import { differentiated, readImplicit } from "./implicit";

/**
 * Related rates. A situation is one moment: some sizes and some rates are given, and another rate is asked for.
 * `at(t)` gives every size t seconds later, so the simulation moves by the same numbers, and the answer is checked with them.
 */
const r = String.raw;
export type RateId = "ladder" | "cone" | "balloon" | "ripple" | "cars" | "shadow" | "camera" | "rectangle" | "cylinder" | "curve";
export interface Field { label: string; initial: number; min: number; max: number }
export interface Result { symbol: string; what: string; value: number; unit: string; /** The size whose derivative this is. */ of: (s: Sizes) => number }
export type Sizes = Record<string, number>;
export interface Scene {
  story: string;
  ask: string;
  write: (n: Notes) => void;
  results: Result[];
  at: (t: number) => Sizes;
  /** The times in which the picture makes sense, around 0. */
  from: number;
  to: number;
  /** What the picture shows as numbers. */
  sizes: { id: string; label: string; unit: string }[];
}
export interface Situation { id: RateId; title: string; fields: Field[]; examples: number[][]; build: (v: readonly number[], relation: string) => Scene }

/** Data of a story is written with a decimal point (1.5), and only what has no short decimal as a fraction. */
const short = (v: number) => { const d = Number(v.toFixed(3)); return Math.abs(d - v) < 1e-10 * (1 + Math.abs(v)) ? { latex: String(Object.is(d, -0) ? 0 : d), exact: true } : nice(v); };
export const num = (v: number) => short(v).latex;
const value = (v: number) => { const n = short(v); return `${n.exact ? "=" : "\\approx "}${n.latex}`; };
const both = (v: number, unit: string) => { const n = short(v); return `${n.exact ? `=${n.latex}` : ""}${n.exact && /^-?\d+(\.\d{1,3})?$/.test(n.latex) ? "" : `\\approx ${Number(v.toFixed(3))}`}\\ \\text{${unit}}`; };
const field = (label: string, initial: number, min = 0.1, max = 100): Field => ({ label, initial, min, max });
const root = (v: number) => Math.sqrt(Math.max(0, v));
const PI = Math.PI;
const bracket = (v: number) => (v < 0 ? `\\left(${num(v)}\\right)` : num(v));

export const SITUATIONS: Situation[] = [
  {
    id: "ladder", title: "סולם שמחליק על קיר",
    fields: [field("אורך הסולם (מ׳)", 5, 1, 30), field("מהירות הרגל (מ׳/ש׳)", 1, 0.05, 10), field("מרחק הרגל מהקיר (מ׳)", 3, 0.1, 29)],
    examples: [[5, 1, 3], [13, 0.5, 5], [10, 2, 6]],
    build([L, v, x0]) {
      if (x0 >= L) throw new NoWay("הרגל צריכה להיות קרובה לקיר יותר מאורך הסולם");
      const y0 = root(L * L - x0 * x0);
      const dy = (-x0 * v) / y0;
      const w = v / y0;
      return {
        story: `סולם באורך $${num(L)}$ מטר נשען על קיר אנכי. רגל הסולם מתרחקת מהקיר במהירות קבועה של $${num(v)}$ מטר לשנייה.`,
        ask: `באיזו מהירות יורד הקצה העליון ברגע שבו הרגל נמצאת $${num(x0)}$ מטר מהקיר? באיזה קצב משתנה אז הזווית שבין הסולם לרצפה?`,
        write(n) {
          n.say("מסמנים: $x$ המרחק של הרגל מהקיר, $y$ הגובה של הקצה העליון. שניהם פונקציות של הזמן", r`\frac{dx}{dt}=${num(v)},\qquad \frac{dy}{dt}=?`);
          n.say("הקשר בין הגדלים, לפי פיתגורס. הוא נכון בכל רגע", `x^2+y^2=${num(L * L)}`);
          n.say("גוזרים את הקשר לפי $t$", r`2x\frac{dx}{dt}+2y\frac{dy}{dt}=0`);
          n.say("רק עכשיו מציבים את הרגע המבוקש. קודם מוצאים את $y$", `y=\\sqrt{${num(L * L)}-${num(x0 * x0)}}${value(y0)}`);
          n.say("מציבים ומבודדים", r`2\cdot ${num(x0)}\cdot ${num(v)}+2\cdot ${num(y0)}\cdot \frac{dy}{dt}=0\ \Longrightarrow\ \frac{dy}{dt}${both(dy, "מ׳/ש׳")}`);
          n.tell("הסימן השלילי אומר שהגובה קטן: הקצה העליון יורד.");
          n.say("הזווית $\\theta$ בין הסולם לרצפה: גוזרים את $\\cos\\theta$", r`\cos\theta=\frac{x}{${num(L)}}\ \Longrightarrow\ -\sin\theta\cdot \frac{d\theta}{dt}=\frac{1}{${num(L)}}\cdot \frac{dx}{dt}`);
          n.say(`ברגע הזה $\\sin\\theta=\\frac{y}{${num(L)}}$`, r`\frac{d\theta}{dt}=-\frac{${num(v)}}{${num(y0)}}\approx ${Number((-w).toFixed(3))}\ \text{רדיאן/ש׳}`);
        },
        results: [{ symbol: "dy/dt", what: "המהירות של הקצה העליון", value: dy, unit: "מ׳/ש׳", of: (s) => s.y }, { symbol: "dθ/dt", what: "קצב השינוי של הזווית", value: -w, unit: "רדיאן/ש׳", of: (s) => s.deg * (PI / 180) }],
        at: (t) => { const x = Math.min(L, Math.max(0, x0 + v * t)); const y = root(L * L - x * x); return { x, y, L, deg: (Math.atan2(y, x) * 180) / PI }; },
        from: -x0 / v, to: (L * 0.995 - x0) / v,
        sizes: [{ id: "x", label: "מרחק הרגל x", unit: "מ׳" }, { id: "y", label: "הגובה y", unit: "מ׳" }, { id: "deg", label: "הזווית", unit: "°" }],
      };
    },
  },
  {
    id: "cone", title: "מיכל בצורת חרוט שמתמלא",
    fields: [field("רדיוס המיכל (מ׳)", 3, 0.5, 20), field("גובה המיכל (מ׳)", 6, 0.5, 30), field("קצב המילוי (מ״ק/דקה)", 2, 0.05, 50), field("גובה המים (מ׳)", 4, 0.1, 29)],
    examples: [[3, 6, 2, 4], [2, 4, 1.5, 3], [5, 10, 2, 6]],
    build([R, H, q, h0]) {
      if (h0 >= H) throw new NoWay("גובה המים צריך להיות קטן מגובה המיכל");
      const k = R / H;
      const dh = q / (PI * k * k * h0 * h0);
      const h = (t: number) => Math.min(H, Math.cbrt(Math.max(0, h0 ** 3 + (3 * q * t) / (PI * k * k))));
      const K = short(k);
      return {
        story: `מיכל בצורת חרוט שהקודקוד שלו למטה. הרדיוס למעלה $${num(R)}$ מטר והגובה $${num(H)}$ מטר. ממלאים אותו במים בקצב קבוע של $${num(q)}$ מ״ק בדקה.`,
        ask: `באיזה קצב עולים פני המים ברגע שגובה המים הוא $${num(h0)}$ מטר? באיזה קצב גדל אז הרדיוס של פני המים?`,
        write(n) {
          n.say("מסמנים: $h$ גובה המים, $\\rho$ רדיוס פני המים, $V$ נפח המים", r`\frac{dV}{dt}=${num(q)},\qquad \frac{dh}{dt}=?`);
          n.say("הנפח", r`V=\frac{\pi \rho^2h}{3}`);
          n.say("יש שני גדלים שמשתנים. לפי דמיון משולשים אפשר להשאיר רק את $h$", r`\frac{\rho}{h}=\frac{${num(R)}}{${num(H)}}\ \Longrightarrow\ \rho=${K.latex === "1" ? "" : K.latex}h`);
          n.say("מציבים בנפח", r`V=\frac{\pi}{3}\cdot ${num(k * k)}h^3=${coefficient(k * k / 3)}\pi h^3`);
          n.say("גוזרים לפי $t$", r`\frac{dV}{dt}=${coefficient(k * k)}\pi h^2\cdot \frac{dh}{dt}`);
          n.say("מציבים את הרגע המבוקש", r`${num(q)}=${coefficient(k * k)}\pi\cdot ${num(h0)}^2\cdot \frac{dh}{dt}\ \Longrightarrow\ \frac{dh}{dt}=\frac{${num(q)}}{${coefficient(k * k * h0 * h0)}\pi}\approx ${Number(dh.toFixed(3))}\ \text{מ׳/דקה}`);
          n.say("והרדיוס של פני המים", r`\frac{d\rho}{dt}=${K.latex}\cdot \frac{dh}{dt}\approx ${Number((k * dh).toFixed(3))}\ \text{מ׳/דקה}`);
          n.tell("הקצב קטן ככל שהמיכל מתמלא, כי פני המים רחבים יותר.");
        },
        results: [{ symbol: "dh/dt", what: "קצב העלייה של פני המים", value: dh, unit: "מ׳/דקה", of: (s) => s.h }, { symbol: "dρ/dt", what: "קצב הגידול של הרדיוס", value: k * dh, unit: "מ׳/דקה", of: (s) => s.r }],
        at: (t) => ({ h: h(t), r: k * h(t), V: (PI * k * k * h(t) ** 3) / 3, R, H }),
        from: -(PI * k * k * h0 ** 3) / (3 * q), to: (PI * k * k * (H ** 3 - h0 ** 3)) / (3 * q),
        sizes: [{ id: "h", label: "גובה המים", unit: "מ׳" }, { id: "r", label: "רדיוס פני המים", unit: "מ׳" }, { id: "V", label: "הנפח", unit: "מ״ק" }],
      };
    },
  },
  {
    id: "cylinder", title: "מיכל גלילי שמתרוקן",
    fields: [field("רדיוס המיכל (מ׳)", 2, 0.2, 20), field("קצב הריקון (מ״ק/דקה)", 3, 0.05, 50), field("גובה המים (מ׳)", 5, 0.2, 30)],
    examples: [[2, 3, 5], [1, 0.5, 2]],
    build([R, q, h0]) {
      const dh = -q / (PI * R * R);
      return {
        story: `מיכל גלילי שרדיוס הבסיס שלו $${num(R)}$ מטר מתרוקן בקצב קבוע של $${num(q)}$ מ״ק בדקה. בהתחלה גובה המים הוא $${num(h0)}$ מטר.`,
        ask: "באיזה קצב יורדים פני המים?",
        write(n) {
          n.say("הנפח קטן, ולכן הנגזרת שלו שלילית", r`\frac{dV}{dt}=-${num(q)},\qquad \frac{dh}{dt}=?`);
          n.say("הנפח. הרדיוס קבוע ולכן מותר להציב אותו כבר עכשיו", r`V=\pi R^2h=${coefficient(R * R)}\pi h`);
          n.say("גוזרים לפי $t$", r`\frac{dV}{dt}=${coefficient(R * R)}\pi\cdot \frac{dh}{dt}`);
          n.say("מציבים", r`-${num(q)}=${coefficient(R * R)}\pi\cdot \frac{dh}{dt}\ \Longrightarrow\ \frac{dh}{dt}=-\frac{${num(q)}}{${coefficient(R * R)}\pi}\approx ${Number(dh.toFixed(3))}\ \text{מ׳/דקה}`);
          n.tell("התשובה לא תלויה בגובה המים: בגליל פני המים יורדים בקצב קבוע.");
        },
        results: [{ symbol: "dh/dt", what: "קצב השינוי של גובה המים", value: dh, unit: "מ׳/דקה", of: (s) => s.h }],
        at: (t) => { const h = Math.max(0, h0 + dh * t); return { h, r: R, R, H: h0 * 1.15, V: PI * R * R * h }; },
        from: 0, to: -h0 / dh,
        sizes: [{ id: "h", label: "גובה המים", unit: "מ׳" }, { id: "V", label: "הנפח", unit: "מ״ק" }],
      };
    },
  },
  {
    id: "balloon", title: "בלון כדורי שמתנפח",
    fields: [field("קצב הניפוח (סמ״ק/ש׳)", 100, 1, 1000), field("הרדיוס (ס״מ)", 5, 0.5, 50)],
    examples: [[100, 5], [60, 10], [36, 3]],
    build([q, r0]) {
      const dr = q / (4 * PI * r0 * r0);
      const rad = (t: number) => Math.cbrt(Math.max(0, r0 ** 3 + (3 * q * t) / (4 * PI)));
      return {
        story: `מנפחים בלון כדורי בקצב קבוע של $${num(q)}$ סמ״ק בשנייה.`,
        ask: `באיזה קצב גדל הרדיוס, ובאיזה קצב גדל שטח הפנים, ברגע שהרדיוס הוא $${num(r0)}$ ס״מ?`,
        write(n) {
          n.say("מסמנים: $r$ הרדיוס, $V$ הנפח, $S$ שטח הפנים", r`\frac{dV}{dt}=${num(q)},\qquad \frac{dr}{dt}=?,\qquad \frac{dS}{dt}=?`);
          n.say("הנפח, והנגזרת שלו לפי $t$", r`V=\frac{4}{3}\pi r^3\ \Longrightarrow\ \frac{dV}{dt}=4\pi r^2\cdot \frac{dr}{dt}`);
          n.say("מציבים את הרגע המבוקש", r`${num(q)}=4\pi\cdot ${num(r0)}^2\cdot \frac{dr}{dt}\ \Longrightarrow\ \frac{dr}{dt}=\frac{${num(q)}}{${num(4 * r0 * r0)}\pi}=${over(q, 4 * r0 * r0)}\approx ${Number(dr.toFixed(3))}\ \text{ס״מ/ש׳}`);
          n.say("שטח הפנים, והנגזרת שלו לפי $t$", r`S=4\pi r^2\ \Longrightarrow\ \frac{dS}{dt}=8\pi r\cdot \frac{dr}{dt}`);
          n.say("מציבים", r`\frac{dS}{dt}=8\pi\cdot ${num(r0)}\cdot ${over(q, 4 * r0 * r0)}=${num((2 * q) / r0)}\ \text{סמ״ר/ש׳}`);
        },
        results: [{ symbol: "dr/dt", what: "קצב הגידול של הרדיוס", value: dr, unit: "ס״מ/ש׳", of: (s) => s.r }, { symbol: "dS/dt", what: "קצב הגידול של שטח הפנים", value: (2 * q) / r0, unit: "סמ״ר/ש׳", of: (s) => s.S }],
        at: (t) => ({ r: rad(t), V: (4 / 3) * PI * rad(t) ** 3, S: 4 * PI * rad(t) ** 2, most: r0 * 1.7 }),
        from: -((4 * PI * r0 ** 3) / (3 * q)), to: ((4 * PI) / (3 * q)) * ((1.7 * r0) ** 3 - r0 ** 3),
        sizes: [{ id: "r", label: "הרדיוס", unit: "ס״מ" }, { id: "S", label: "שטח הפנים", unit: "סמ״ר" }, { id: "V", label: "הנפח", unit: "סמ״ק" }],
      };
    },
  },
  {
    id: "ripple", title: "גל עיגולי במים",
    fields: [field("קצב הרדיוס (מ׳/ש׳)", 0.5, 0.05, 20), field("הרדיוס (מ׳)", 4, 0.2, 60)],
    examples: [[0.5, 4], [2, 10]],
    build([v, r0]) {
      return {
        story: `אבן שנזרקה לאגם יוצרת גל בצורת עיגול. הרדיוס שלו גדל בקצב קבוע של $${num(v)}$ מטר לשנייה.`,
        ask: `באיזה קצב גדלים שטח העיגול וההיקף שלו ברגע שהרדיוס הוא $${num(r0)}$ מטר?`,
        write(n) {
          n.say("השטח, והנגזרת שלו לפי $t$. לפי כלל השרשרת מכפילים ב-$\\frac{dr}{dt}$", r`A=\pi r^2\ \Longrightarrow\ \frac{dA}{dt}=2\pi r\cdot \frac{dr}{dt}`);
          n.say("מציבים את הרגע המבוקש", r`\frac{dA}{dt}=2\pi\cdot ${num(r0)}\cdot ${num(v)}${both(2 * PI * r0 * v, "מ״ר/ש׳")}`);
          n.say("ההיקף", r`P=2\pi r\ \Longrightarrow\ \frac{dP}{dt}=2\pi\cdot \frac{dr}{dt}${both(2 * PI * v, "מ׳/ש׳")}`);
          n.tell("ההיקף גדל בקצב קבוע. השטח גדל מהר יותר ככל שהעיגול גדול.");
        },
        results: [{ symbol: "dA/dt", what: "קצב הגידול של השטח", value: 2 * PI * r0 * v, unit: "מ״ר/ש׳", of: (s) => s.A }, { symbol: "dP/dt", what: "קצב הגידול של ההיקף", value: 2 * PI * v, unit: "מ׳/ש׳", of: (s) => s.P }],
        at: (t) => { const x = Math.max(0, r0 + v * t); return { r: x, A: PI * x * x, P: 2 * PI * x, most: r0 * 2 }; },
        from: -r0 / v, to: r0 / v,
        sizes: [{ id: "r", label: "הרדיוס", unit: "מ׳" }, { id: "A", label: "השטח", unit: "מ״ר" }, { id: "P", label: "ההיקף", unit: "מ׳" }],
      };
    },
  },
  {
    id: "cars", title: "שתי מכוניות בצומת",
    fields: [field("מהירות א׳, מזרחה (קמ״ש)", 60, -120, 120), field("מהירות ב׳, צפונה (קמ״ש)", 80, -120, 120), field("המרחק של א׳ מהצומת (ק״מ)", 3, 0.1, 100), field("המרחק של ב׳ מהצומת (ק״מ)", 4, 0.1, 100)],
    examples: [[60, 80, 3, 4], [-50, -60, 0.3, 0.4], [90, -40, 5, 12]],
    build([u, w, x0, y0]) {
      const z0 = Math.hypot(x0, y0);
      const dz = (x0 * u + y0 * w) / z0;
      const way = (v: number, name: string) => (v === 0 ? `${name} עומדת` : `${name} ${v > 0 ? "מתרחקת מהצומת" : "מתקרבת לצומת"} במהירות $${num(Math.abs(v))}$ קמ״ש`);
      const t = 0.7 * Math.min(z0 / Math.max(1, Math.hypot(u, w)), ...[[u, x0], [w, y0]].filter(([v]) => v < 0).map(([v, d]) => -d / v));
      return {
        story: `שני כבישים ישרים מאונכים זה לזה. מכונית א׳ נמצאת מזרחית לצומת ומכונית ב׳ צפונית לו. ${way(u, "מכונית א׳")}, ו${way(w, "מכונית ב׳")}.`,
        ask: `באיזה קצב משתנה המרחק ביניהן ברגע שמכונית א׳ במרחק $${num(x0)}$ ק״מ מהצומת ומכונית ב׳ במרחק $${num(y0)}$ ק״מ ממנו?`,
        write(n) {
          n.say("מסמנים: $x,y$ המרחקים מהצומת, $z$ המרחק בין המכוניות. מרחק שקטן מקבל נגזרת שלילית", r`\frac{dx}{dt}=${num(u)},\qquad \frac{dy}{dt}=${num(w)},\qquad \frac{dz}{dt}=?`);
          n.say("הקשר, לפי פיתגורס", "x^2+y^2=z^2");
          n.say("גוזרים לפי $t$ ומחלקים ב-2", r`x\frac{dx}{dt}+y\frac{dy}{dt}=z\frac{dz}{dt}`);
          n.say("המרחק ברגע המבוקש", `z=\\sqrt{${num(x0)}^2+${num(y0)}^2}${value(z0)}`);
          n.say("מציבים", r`${num(x0)}\cdot ${bracket(u)}+${num(y0)}\cdot ${bracket(w)}=${num(z0)}\cdot \frac{dz}{dt}\ \Longrightarrow\ \frac{dz}{dt}${both(dz, "קמ״ש")}`);
          n.tell(Math.abs(dz) < 1e-9 ? "ברגע הזה המרחק לא משתנה." : dz > 0 ? "התשובה חיובית: המכוניות מתרחקות זו מזו." : "התשובה שלילית: המכוניות מתקרבות זו לזו.");
        },
        results: [{ symbol: "dz/dt", what: "קצב השינוי של המרחק", value: dz, unit: "קמ״ש", of: (s) => s.z }],
        at: (s) => { const [x, y] = [x0 + u * s, y0 + w * s]; return { x, y, z: Math.hypot(x, y), far: Math.max(x0, y0, x0 + u * t, y0 + w * t) }; },
        from: 0, to: t,
        sizes: [{ id: "x", label: "מכונית א׳ מהצומת", unit: "ק״מ" }, { id: "y", label: "מכונית ב׳ מהצומת", unit: "ק״מ" }, { id: "z", label: "המרחק ביניהן", unit: "ק״מ" }],
      };
    },
  },
  {
    id: "shadow", title: "צל של אדם ליד פנס",
    fields: [field("גובה הפנס (מ׳)", 6, 1, 30), field("גובה האדם (מ׳)", 1.8, 0.3, 3), field("מהירות ההליכה (מ׳/ש׳)", 1.5, 0.1, 10), field("המרחק מהפנס (מ׳)", 4, 0.2, 50)],
    examples: [[6, 1.8, 1.5, 4], [5, 2, 1, 3], [8, 1.6, 2, 6]],
    build([H, h, v, x0]) {
      if (h >= H) throw new NoWay("הפנס צריך להיות גבוה מהאדם");
      const k = h / (H - h);
      return {
        story: `פנס רחוב בגובה $${num(H)}$ מטר. אדם בגובה $${num(h)}$ מטר מתרחק ממנו בהליכה במהירות $${num(v)}$ מטר לשנייה.`,
        ask: `באיזה קצב מתארך הצל, ובאיזו מהירות זז קצה הצל, ברגע שהאדם במרחק $${num(x0)}$ מטר מהפנס?`,
        write(n) {
          n.say("מסמנים: $x$ המרחק של האדם מהפנס, $s$ אורך הצל", r`\frac{dx}{dt}=${num(v)},\qquad \frac{ds}{dt}=?`);
          n.say("הקשר, לפי דמיון משולשים: המשולש של הפנס והמשולש של האדם", r`\frac{x+s}{${num(H)}}=\frac{s}{${num(h)}}`);
          n.say("מבודדים את $s$", r`${num(h)}x=${num(H - h)}s\ \Longrightarrow\ s=${num(k)}x`);
          n.say("גוזרים לפי $t$ ומציבים", r`\frac{ds}{dt}=${num(k)}\cdot \frac{dx}{dt}=${num(k)}\cdot ${num(v)}${both(k * v, "מ׳/ש׳")}`);
          n.say("קצה הצל נמצא במרחק $x+s$ מהפנס", r`\frac{d(x+s)}{dt}=\frac{dx}{dt}+\frac{ds}{dt}${both(v + k * v, "מ׳/ש׳")}`);
          n.tell("שתי התשובות לא תלויות במרחק מהפנס. קצה הצל זז מהר יותר מהאדם.");
        },
        results: [{ symbol: "ds/dt", what: "קצב ההתארכות של הצל", value: k * v, unit: "מ׳/ש׳", of: (s) => s.s }, { symbol: "d(x+s)/dt", what: "המהירות של קצה הצל", value: v + k * v, unit: "מ׳/ש׳", of: (s) => s.tip }],
        at: (t) => { const x = Math.max(0, x0 + v * t); return { x, s: k * x, tip: x + k * x, H, h, far: 2 * x0 * (1 + k) }; },
        from: -x0 / v, to: x0 / v,
        sizes: [{ id: "x", label: "המרחק מהפנס x", unit: "מ׳" }, { id: "s", label: "אורך הצל s", unit: "מ׳" }],
      };
    },
  },
  {
    id: "camera", title: "מצלמה שעוקבת אחרי טיל",
    fields: [field("מרחק המצלמה (מ׳)", 400, 1, 5000), field("מהירות הטיל (מ׳/ש׳)", 100, 1, 1000), field("גובה הטיל (מ׳)", 300, 1, 10000)],
    examples: [[400, 100, 300], [100, 20, 100], [1000, 250, 1000]],
    build([D, v, y0]) {
      const z0 = Math.hypot(D, y0);
      const w = (v * D) / (z0 * z0);
      const dz = (y0 * v) / z0;
      return {
        story: `טיל עולה אנכית במהירות $${num(v)}$ מטר לשנייה. מצלמה על הקרקע, במרחק $${num(D)}$ מטר מנקודת השיגור, עוקבת אחריו.`,
        ask: `באיזה קצב גדלה זווית ההגבהה של המצלמה, ובאיזה קצב גדל המרחק של הטיל ממנה, ברגע שהטיל בגובה $${num(y0)}$ מטר?`,
        write(n) {
          n.say("מסמנים: $y$ גובה הטיל, $\\theta$ זווית ההגבהה", r`\frac{dy}{dt}=${num(v)},\qquad \frac{d\theta}{dt}=?`);
          n.say("הקשר בין הזווית לגובה", r`\tan\theta=\frac{y}{${num(D)}}`);
          n.say("גוזרים לפי $t$", r`\frac{1}{\cos^2\theta}\cdot \frac{d\theta}{dt}=\frac{1}{${num(D)}}\cdot \frac{dy}{dt}`);
          n.say("ברגע המבוקש מוצאים את היתר $z$ ואת $\\cos\\theta$", r`z=\sqrt{${num(D)}^2+${num(y0)}^2}${value(z0)},\qquad \cos\theta=\frac{${num(D)}}{${num(z0)}}`);
          n.say("מציבים", r`\frac{d\theta}{dt}=\cos^2\theta\cdot \frac{${num(v)}}{${num(D)}}=\left(\frac{${num(D)}}{${num(z0)}}\right)^2\cdot \frac{${num(v)}}{${num(D)}}${both(w, "רדיאן/ש׳")}\approx ${Number(((w * 180) / PI).toFixed(2))}^\circ\ \text{לשנייה}`);
          n.say("המרחק מהמצלמה: גוזרים את $z^2=y^2+D^2$", r`2z\frac{dz}{dt}=2y\frac{dy}{dt}\ \Longrightarrow\ \frac{dz}{dt}=\frac{${num(y0)}\cdot ${num(v)}}{${num(z0)}}${both(dz, "מ׳/ש׳")}`);
        },
        results: [{ symbol: "dθ/dt", what: "קצב הגידול של הזווית", value: w, unit: "רדיאן/ש׳", of: (s) => s.deg * (PI / 180) }, { symbol: "dz/dt", what: "קצב הגידול של המרחק", value: dz, unit: "מ׳/ש׳", of: (s) => s.z }],
        at: (t) => { const y = Math.max(0, y0 + v * t); return { y, D, z: Math.hypot(D, y), deg: (Math.atan2(y, D) * 180) / PI, far: 2 * y0 }; },
        from: -y0 / v, to: y0 / v,
        sizes: [{ id: "y", label: "גובה הטיל y", unit: "מ׳" }, { id: "deg", label: "הזווית", unit: "°" }, { id: "z", label: "המרחק z", unit: "מ׳" }],
      };
    },
  },
  {
    id: "rectangle", title: "מלבן שהצלעות שלו משתנות",
    fields: [field("הצלע a (ס״מ)", 8, 0.5, 60), field("הצלע b (ס״מ)", 6, 0.5, 60), field("הקצב של a (ס״מ/ש׳)", 2, -20, 20), field("הקצב של b (ס״מ/ש׳)", -1, -20, 20)],
    examples: [[8, 6, 2, -1], [5, 12, 1, 2]],
    build([a0, b0, u, w]) {
      const [A, z0] = [u * b0 + a0 * w, Math.hypot(a0, b0)];
      const dz = (a0 * u + b0 * w) / z0;
      const way = (v: number) => (v === 0 ? "לא משתנה" : `${v > 0 ? "גדלה" : "קטנה"} בקצב של $${num(Math.abs(v))}$ ס״מ לשנייה`);
      const t = Math.min(0.9 * (a0 + b0) / Math.max(0.1, Math.abs(u) + Math.abs(w)), ...[[u, a0], [w, b0]].filter(([v]) => v < 0).map(([v, d]) => (-0.97 * d) / v));
      return {
        story: `במלבן הצלע $a$ ${way(u)} והצלע $b$ ${way(w)}.`,
        ask: `באיזה קצב משתנים השטח, ההיקף והאלכסון ברגע ש-$a=${num(a0)}$ ס״מ ו-$b=${num(b0)}$ ס״מ?`,
        write(n) {
          n.say("הנתונים", r`\frac{da}{dt}=${num(u)},\qquad \frac{db}{dt}=${num(w)}`);
          n.say("השטח: שתי הצלעות משתנות, ולכן גוזרים לפי כלל המכפלה", r`S=ab\ \Longrightarrow\ \frac{dS}{dt}=\frac{da}{dt}\cdot b+a\cdot \frac{db}{dt}`);
          n.say("מציבים", r`\frac{dS}{dt}=${bracket(u)}\cdot ${num(b0)}+${num(a0)}\cdot ${bracket(w)}${both(A, "סמ״ר/ש׳")}`);
          n.say("ההיקף", r`P=2a+2b\ \Longrightarrow\ \frac{dP}{dt}=2\cdot ${bracket(u)}+2\cdot ${bracket(w)}${both(2 * u + 2 * w, "ס״מ/ש׳")}`);
          n.say("האלכסון, לפי פיתגורס", r`z^2=a^2+b^2\ \Longrightarrow\ 2z\frac{dz}{dt}=2a\frac{da}{dt}+2b\frac{db}{dt},\qquad z=\sqrt{${num(a0 * a0)}+${num(b0 * b0)}}${value(z0)}`);
          n.say("מציבים", r`\frac{dz}{dt}=\frac{${num(a0)}\cdot ${bracket(u)}+${num(b0)}\cdot ${bracket(w)}}{${num(z0)}}${both(dz, "ס״מ/ש׳")}`);
        },
        results: [{ symbol: "dS/dt", what: "קצב השינוי של השטח", value: A, unit: "סמ״ר/ש׳", of: (s) => s.S }, { symbol: "dP/dt", what: "קצב השינוי של ההיקף", value: 2 * (u + w), unit: "ס״מ/ש׳", of: (s) => s.P }, { symbol: "dz/dt", what: "קצב השינוי של האלכסון", value: dz, unit: "ס״מ/ש׳", of: (s) => s.z }],
        at: (s) => { const [a, b] = [Math.max(0, a0 + u * s), Math.max(0, b0 + w * s)]; return { a, b, S: a * b, P: 2 * (a + b), z: Math.hypot(a, b), wide: Math.max(a0, a0 + u * t), high: Math.max(b0, b0 + w * t) }; },
        from: 0, to: t,
        sizes: [{ id: "a", label: "הצלע a", unit: "ס״מ" }, { id: "b", label: "הצלע b", unit: "ס״מ" }, { id: "S", label: "השטח", unit: "סמ״ר" }],
      };
    },
  },
  {
    id: "curve", title: "נקודה שזזה על עקומה",
    fields: [field("x ברגע הזה", 3, -50, 50), field("y ברגע הזה", 4, -50, 50), field("dx/dt (יחידות לשנייה)", 2, -20, 20)],
    examples: [[3, 4, 2]],
    build([x0, y0, u], relation) {
      const E = readImplicit(relation);
      const F = (x: number, y: number) => evaluate(E.F, { x, y });
      const off = Math.abs(F(x0, y0));
      if (!(off < 1e-6 * (1 + Math.abs(evaluate(E.L, { x: x0, y: y0 }))))) {
        throw new NoWay(`הנקודה $\\left(${num(x0)},\\ ${num(y0)}\\right)$ לא נמצאת על העקומה. בודקים בהצבה במשוואה`);
      }
      const [P, Q] = [partial(E.F, "x"), partial(E.F, "y")];
      const [p, q] = [P, Q].map((e) => evaluate(e, { x: x0, y: y0 }));
      if (Math.abs(q) < 1e-9) throw new NoWay("בנקודה הזאת המשיק אנכי, ו-dy/dt לא נקבע מהמשוואה");
      const dy = (-p * u) / q;
      const d0 = Math.hypot(x0, y0);
      const dd = d0 > 1e-9 ? (x0 * u + y0 * dy) / d0 : 0;
      /** y above x, following the curve from the point. */
      const follow = (x: number) => {
        let y = y0;
        const N = Math.max(1, Math.ceil(Math.abs(x - x0) / 0.02));
        for (let i = 1; i <= N; i++) {
          const s = x0 + ((x - x0) * i) / N;
          for (let k = 0; k < 8; k++) { const g = evaluate(Q, { x: s, y }); const next = y - F(s, y) / g; if (!Number.isFinite(next) || Math.abs(next - y) > 0.8) return NaN; y = next; }
        }
        return y;
      };
      let reach = 0;
      const rate = Math.abs(u) || 1;
      while (reach < 2.5 && Number.isFinite(follow(x0 + Math.sign(u) * (reach + 0.05)))) reach += 0.05;
      const far = Math.max(2, ...[0, 0.25, 0.5, 0.75, 1].flatMap((q) => { const x = x0 + (q * reach * Math.sign(u)); return [Math.abs(x), Math.abs(follow(x)) || 0]; }));
      const t = (x: string) => written(x === "x" ? P : Q).trim();
      return {
        story: `נקודה נעה על העקומה $${E.tex}$. ברגע שהיא בנקודה $\\left(${num(x0)},\\ ${num(y0)}\\right)$ שיעור ה-$x$ שלה משתנה בקצב $\\frac{dx}{dt}=${num(u)}$.`,
        ask: "באיזה קצב משתנה אז שיעור ה-$y$? באיזה קצב משתנה המרחק שלה מהראשית?",
        write(n) {
          n.say("גוזרים את משוואת העקומה לפי $t$. גם $x$ וגם $y$ תלויים בזמן", `${differentiated(E.L, r`\frac{dy}{dt}`, r`\frac{dx}{dt}`)}=${differentiated(E.R, r`\frac{dy}{dt}`, r`\frac{dx}{dt}`)}`);
          n.say(`מציבים את הנקודה ואת הקצב הנתון. ערך המקדם של $\\frac{dx}{dt}$, אחרי שמעבירים הכול לאגף אחד, הוא $${t("x")}$, ושל $\\frac{dy}{dt}$ הוא $${t("y")}$`, r`${bracket(p)}\cdot ${bracket(u)}+${bracket(q)}\cdot \frac{dy}{dt}=0\ \Longrightarrow\ \frac{dy}{dt}${value(dy)}`);
          if (d0 > 1e-9) n.say("המרחק מהראשית: גוזרים את $D^2=x^2+y^2$", r`2D\frac{dD}{dt}=2x\frac{dx}{dt}+2y\frac{dy}{dt}\ \Longrightarrow\ \frac{dD}{dt}=\frac{${bracket(x0)}\cdot ${bracket(u)}+${bracket(y0)}\cdot ${bracket(dy)}}{${num(d0)}}${value(dd)}`);
        },
        results: [{ symbol: "dy/dt", what: "קצב השינוי של y", value: dy, unit: "יחידות/ש׳", of: (s) => s.y }, ...(d0 > 1e-9 ? [{ symbol: "dD/dt", what: "קצב השינוי של המרחק מהראשית", value: dd, unit: "יחידות/ש׳", of: (s: Sizes) => s.D }] : [])],
        at: (s) => { const x = x0 + u * s; const y = follow(x); return { x, y, D: Math.hypot(x, y), far }; },
        from: 0, to: Math.max(0.02, reach / rate),
        sizes: [{ id: "x", label: "x", unit: "" }, { id: "y", label: "y", unit: "" }, { id: "D", label: "המרחק מהראשית", unit: "" }],
      };
    },
  },
];
/** 1·π is π. */
function coefficient(v: number): string {
  const t = num(v);
  return t === "1" ? "" : t;
}
/** a/(bπ), reduced. */
function over(a: number, b: number): string {
  const q = nice(a / b).latex;
  const m = /^\\frac\{(\d+)\}\{(\d+)\}$/.exec(q);
  return m ? `\\frac{${m[1]}}{${m[2]}\\pi}` : `\\frac{${q}}{\\pi}`;
}
export const situation = (id: string) => SITUATIONS.find((s) => s.id === id) ?? SITUATIONS[0];
export const START_CURVE = "x^2+y^2=25";

export function solveRates(id: string, v: readonly number[], relation = START_CURVE) {
  const own = situation(id);
  own.fields.forEach((f, i) => {
    if (!Number.isFinite(v[i])) throw new NoWay(`חסר ערך בשדה "${f.label}"`);
    if (f.min > 0 && v[i] <= 0) throw new NoWay(`הערך בשדה "${f.label}" צריך להיות חיובי`);
  });
  const scene = own.build(v, relation);
  const n = new Notes();
  scene.write(n);
  // the same rates, measured on the sizes a moment before and after
  const h = 1e-4 * (scene.to - scene.from);
  const verified = scene.results.every((x) => {
    const [a, b] = [scene.at(-h), scene.at(h)].map(x.of);
    const now = (b - a) / (2 * h);
    return Math.abs(now - x.value) < 1e-3 * (1 + Math.abs(x.value));
  });
  return { question: `${scene.story} ${scene.ask}`, steps: n.steps, verified, scene };
}

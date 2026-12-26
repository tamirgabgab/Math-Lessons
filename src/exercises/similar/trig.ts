import { acos, asin, near, root, roots, sin, cos, tan } from "../checks/num";
import { dec, frac, gcd, poly, r, sqrt, terms, triple, type Makers } from "./make";

const near2 = (list: number[], want: number[]) => list.length === want.length && want.every((w) => list.some((x) => near(x, w, 1e-3)));
/** 30^\circ, 90^\circ */
const angles = (list: number[]) => list.map((a) => `${a}^\\circ`).join(",\\ ");

/** The angles in [0, 360) with this value of the sine or the cosine. */
const SPECIAL: Record<"sin" | "cos", Record<string, number[]>> = {
  sin: { "\\frac12": [30, 150], "-\\frac12": [210, 330], "\\frac{\\sqrt2}{2}": [45, 135], "-\\frac{\\sqrt2}{2}": [225, 315], "\\frac{\\sqrt3}{2}": [60, 120], "-\\frac{\\sqrt3}{2}": [240, 300], "1": [90], "-1": [270] },
  cos: { "\\frac12": [60, 300], "-\\frac12": [120, 240], "\\frac{\\sqrt2}{2}": [45, 315], "-\\frac{\\sqrt2}{2}": [135, 225], "\\frac{\\sqrt3}{2}": [30, 330], "-\\frac{\\sqrt3}{2}": [150, 210], "1": [0], "-1": [180] },
};

export default {
  "trig.identities/from-sin": (d) => {
    const [a, b, c] = triple(d);
    if (gcd(a, c) > 1) return null;
    const cosine = d.int(0, 1);
    const [F, G] = cosine ? ["\\cos", "\\sin"] : ["\\sin", "\\cos"];
    const t = cosine ? frac(b, a) : frac(a, b);
    return {
      question: r`$\alpha$ זווית חדה, ו-$${F}\alpha=${frac(a, c)}$. מצא את $${G}\alpha$ ואת $\tan\alpha$ בלי מחשבון, בעזרת משולש ישר זווית.`,
      solution: [
        r`משרטטים משולש ישר זווית שבו הניצב ${cosine ? "שליד" : "שמול"} $\alpha$ הוא $${a}$ והיתר $${c}$.`,
        r`לפי פיתגורס הניצב השני הוא $\sqrt{${c * c}-${a * a}}=${b}$.`,
        r`**תשובה:** $${G}\alpha=${frac(b, c)}$, $\tan\alpha=${t}$.`,
      ],
      check: () => { const x = cosine ? acos(a / c) : asin(a / c); return { [`${G}\\alpha=${frac(b, c)}`]: cosine ? sin(x) : cos(x), [`\\tan\\alpha=${t}`]: tan(x) }; },
    };
  },
  "trig.identities/obtuse": (d) => {
    const [a, b, c] = triple(d);
    if (gcd(a, c) > 1) return null;
    return {
      question: r`$\alpha$ זווית קהה, ו-$\sin\alpha=${frac(a, c)}$. מצא את $\cos\alpha$.`,
      solution: [
        r`הזווית $180^\circ-\alpha$ חדה, והסינוס שלה זהה: $${frac(a, c)}$.`,
        r`במשולש ישר זווית עם ניצב $${a}$ ויתר $${c}$ הניצב השני הוא $${b}$, ולכן $\cos(180^\circ-\alpha)=${frac(b, c)}$.`,
        r`$\cos\alpha=-\cos(180^\circ-\alpha)$.`,
        r`**תשובה:** $\cos\alpha=${frac(-b, c)}$.`,
      ],
      check: () => ({ [`\\cos\\alpha=${frac(-b, c)}`]: cos(180 - asin(a / c)) }),
    };
  },
  "trig.identities/tan-expression": (d) => {
    const [t, a, b, e] = [d.int(2, 5), d.int(1, 5), d.signed(5), d.signed(4)];
    const [top, bottom] = [a * t + b, t + e];
    if (!bottom || !top || top % bottom || (a === 1 && b === e)) return null;
    const by = (n: number, name: string) => `${Math.abs(n) === 1 ? "" : Math.abs(n)}\\${name}\\alpha`;
    const pm = (n: number) => (n < 0 ? "-" : "+");
    return {
      question: r`נתון $\tan\alpha=${t}$. חשב את $\frac{${by(a, "sin")}${pm(b)}${by(b, "cos")}}{\sin\alpha${pm(e)}${by(e, "cos")}}$.`,
      solution: [
        r`$\cos\alpha\neq0$, כי $\tan\alpha$ מוגדר. לכן מותר לחלק בו את המונה ואת המכנה.`,
        r`$$\frac{${by(a, "tan")}${pm(b)}${Math.abs(b)}}{\tan\alpha${pm(e)}${Math.abs(e)}}=\frac{${a === 1 ? "" : `${a}\\cdot`}${t}${pm(b)}${Math.abs(b)}}{${t}${pm(e)}${Math.abs(e)}}$$`,
        r`**תשובה:** $${top / bottom}$.`,
      ],
      check: () => { const x = Math.atan(t); return { [`**תשובה:** $${top / bottom}$`]: near((a * Math.sin(x) + b * Math.cos(x)) / (Math.sin(x) + e * Math.cos(x)), top / bottom) }; },
    };
  },
  "trig.equations/basic": (d) => {
    const f = d.pick(["sin", "cos"] as const);
    const F = `\\${f}`;
    const value = d.pick(Object.keys(SPECIAL[f]).filter((k) => SPECIAL[f][k].length > 1));
    const at = SPECIAL[f][value];
    const [num] = /\\sqrt[23]|1/.exec(value)!;
    const left = `2${F} x=${value.startsWith("-") ? "-" : ""}${num}`;
    return {
      question: r`פתור: $${left}$ בתחום $0^\circ\le x\le360^\circ$.`,
      solution: [
        r`$${F} x=${value}$, ולכן $x=${at[0]}^\circ+360^\circ k$ או $x=${at[1]}^\circ+360^\circ k$.`,
        r`**תשובה:** $x=${at[0]}^\circ$ או $x=${at[1]}^\circ$.`,
      ],
      check: () => {
        const want = (value.startsWith("-") ? -1 : 1) * (num === "1" ? 1 : Math.sqrt(+num.slice(-1)));
        return { [`$x=${at[0]}^\\circ$ או $x=${at[1]}^\\circ$`]: near2(roots((x) => 2 * (f === "sin" ? sin(x) : cos(x)) - want, -0.123, 360.123), at) };
      },
    };
  },
  "trig.equations/quadratic": (d) => {
    const [f, half, one] = [d.pick(["sin", "cos"] as const), d.pick([1, -1]), d.pick([1, -1])];
    const F = `\\${f}`;
    // (2t − half)(t − one)
    const c = [2, -2 * one - half, half * one];
    const [h, u] = [half > 0 ? "\\frac12" : "-\\frac12", `${one}`];
    const [first, second] = [SPECIAL[f][u], SPECIAL[f][h]];
    const all = [...first, ...second].sort((a, b) => a - b);
    const said = terms([[c[0], `${F}^2x`], [c[1], `${F} x`], [c[2], ""]]);
    return {
      question: r`פתור: $${said}=0$ בתחום $0^\circ\le x<360^\circ$.`,
      solution: [
        r`מציבים $t=${F} x$: $${poly(c, "t")}=0$, ולכן $t=${u}$ או $t=${h}$.`,
        r`$${F} x=${u}$ נותן $x=${first[0]}^\circ$. $${F} x=${h}$ נותן $x=${second[0]}^\circ$ או $x=${second[1]}^\circ$.`,
        r`**תשובה:** $x=${angles(all)}$.`,
      ],
      check: () => ({ [`$x=${angles(all)}$`]: all.every((a) => { const t = f === "sin" ? sin(a) : cos(a); return near(c[0] * t * t + c[1] * t + c[2], 0, 1e-9); }) && all.length === 3 }),
    };
  },
  "trig.equations/double": (d) => {
    const f = d.pick(["sin", "cos"] as const);
    const F = `\\${f}`;
    const value = d.pick(Object.keys(SPECIAL[f]).filter((k) => SPECIAL[f][k].length > 1));
    const at = SPECIAL[f][value];
    const [x1, x2] = at.map((a) => a / 2);
    return {
      question: r`פתור: $${F}2x=${value}$ בתחום $0^\circ\le x\le180^\circ$.`,
      solution: [
        r`$2x=${at[0]}^\circ+360^\circ k$ או $2x=${at[1]}^\circ+360^\circ k$.`,
        r`מחלקים ב-$2$, גם את המחזור: $x=${x1}^\circ+180^\circ k$ או $x=${x2}^\circ+180^\circ k$.`,
        r`**תשובה:** $x=${x1}^\circ$ או $x=${x2}^\circ$.`,
      ],
      check: () => {
        const n = /\\sqrt(\d)/.exec(value)?.[1] ?? "1";
        const want = ((value.startsWith("-") ? -1 : 1) * Math.sqrt(+n)) / 2;
        return { [`$x=${x1}^\\circ$ או $x=${x2}^\\circ$`]: near2(roots((x) => (f === "sin" ? sin(2 * x) : cos(2 * x)) - want, -0.123, 180.123), [x1, x2]) };
      },
    };
  },
  "trig.plane/right": (d) => {
    const [c, a] = [d.int(6, 25), d.int(20, 70)];
    if (a === 45 || a === 30 || a === 60) return null;
    const [x, y] = [(c * sin(a)).toFixed(2), (c * cos(a)).toFixed(2)];
    return {
      question: r`במשולש ישר זווית היתר הוא $${c}$ ס״מ, ואחת הזוויות החדות $${a}^\circ$. מצא את הניצבים.`,
      solution: [
        r`הניצב שמול הזווית: $${c}\sin${a}^\circ\approx${x}$.`,
        r`הניצב שליד הזווית: $${c}\cos${a}^\circ\approx${y}$.`,
        r`**תשובה:** בערך $${x}$ ס״מ ו-$${y}$ ס״מ.`,
      ],
      check: () => ({ [`\\sin${a}^\\circ\\approx${x}`]: c * cos(90 - a), [`\\cos${a}^\\circ\\approx${y}`]: Math.sqrt(c * c - (c * cos(90 - a)) ** 2) }),
    };
  },
  "trig.plane/elevation": (d) => {
    const [s, a, e] = [d.int(4, 16) * 5, d.int(20, 60), d.pick([1.5, 1.6, 1.7, 1.8])];
    const [h, all] = [(s * tan(a)).toFixed(2), (s * tan(a) + e).toFixed(2)];
    if (a === 45 || dec(+h + e) !== dec(+all)) return null;
    return {
      question: r`אדם עומד במרחק $${s}$ מטר מבסיס מגדל, ורואה את ראש המגדל בזווית של $${a}^\circ$ מעל האופק. גובה עיניו $${e}$ מטר. מה גובה המגדל?`,
      solution: [
        r`הגובה מעל העיניים: $${s}\tan${a}^\circ\approx${h}$.`,
        r`מוסיפים את גובה העיניים.`,
        r`**תשובה:** $${s}\tan${a}^\circ+${e}\approx${all}$ מטר.`,
      ],
      check: () => ({ [`+${e}\\approx${all}`]: root((x) => Math.atan2(x - e, s) - (a * Math.PI) / 180, 0, 1000) }),
    };
  },
  "trig.plane/sine-law": (d) => {
    const [a, b, s] = [d.int(35, 80), d.int(35, 80), d.int(5, 20)];
    if (a === b || a + b < 95) return null;
    const [ac, R] = [((s * sin(b)) / sin(a)).toFixed(2), (s / (2 * sin(a))).toFixed(2)];
    return {
      question: r`במשולש $ABC$ נתון $\sphericalangle A=${a}^\circ$, $\sphericalangle B=${b}^\circ$ ו-$BC=${s}$. מצא את $AC$ ואת רדיוס המעגל החוסם.`,
      solution: [
        r`משפט הסינוסים: $\frac{BC}{\sin A}=\frac{AC}{\sin B}=2R$.`,
        r`$AC=\frac{${s}\sin${b}^\circ}{\sin${a}^\circ}\approx${ac}$.`,
        r`$R=\frac{${s}}{2\sin${a}^\circ}\approx${R}$.`,
        r`**תשובה:** $AC\approx${ac}$, $R\approx${R}$.`,
      ],
      // the three vertices on a circle of radius R
      check: () => { const radius = root((x) => 2 * x * sin(a) - s, 0, 100); return { [`R\\approx${R}`]: radius, [`AC\\approx${ac}`]: radius * Math.sqrt(2 - 2 * cos(2 * b)) }; },
    };
  },
  "trig.plane/area": (d) => {
    const [a, b] = [d.int(4, 16), d.int(5, 20)];
    if (a >= b || (a * b) % 4) return null;
    const s = (a * b) / 4;
    return {
      question: r`שטח משולש הוא $${s}$ סמ״ר, ושתיים מצלעותיו הן $${a}$ ס״מ ו-$${b}$ ס״מ. מצא את הזווית שביניהן.`,
      solution: [
        r`$S=\frac{ab\sin\gamma}{2}$, ולכן $${s}=\frac{${a}\cdot${b}\sin\gamma}{2}=${(a * b) / 2}\sin\gamma$.`,
        r`$\sin\gamma=\frac12$. הזווית במשולש יכולה להיות חדה או קהה.`,
        r`**תשובה:** $\gamma=30^\circ$ או $\gamma=150^\circ$.`,
      ],
      check: () => ({ [`$\\gamma=30^\\circ$ או $\\gamma=150^\\circ$`]: near2(roots((x) => (a * b * sin(x)) / 2 - s, 0.01, 179.99), [30, 150]) }),
    };
  },
  "trig.plane/cosine-law": (d) => {
    const [a, b, g] = [d.int(3, 12), d.int(4, 14), d.pick([60, 120])];
    if (a >= b) return null;
    const q = a * a + b * b - (g === 60 ? 1 : -1) * a * b;
    const c = Math.sqrt(q);
    const at = asin((a * sin(g)) / c);
    const [value, angle] = [((a * sin(g)) / c).toFixed(3), at.toFixed(2)];
    const whole = sqrt(q);
    const last = whole.includes("sqrt") ? `c=${whole}\\approx${c.toFixed(2)}` : `c=${whole}`;
    return {
      question: r`במשולש שתי צלעות הן $${a}$ ו-$${b}$, והזווית שביניהן $${g}^\circ$. מצא את הצלע השלישית, ואת הזווית שמול הצלע $${a}$.`,
      solution: [
        r`משפט הקוסינוסים: $c^2=${a * a}+${b * b}-2\cdot${a}\cdot${b}\cos${g}^\circ=${q}$, ולכן $${last}$.`,
        r`משפט הסינוסים: $\sin\alpha=\frac{${a}\sin${g}^\circ}{${whole}}\approx${value}$. הצלע $${a}$ קטנה מהצלע $${b}$, ולכן הזווית שמולה חדה.`,
        r`**תשובה:** $${last}$ והזווית $\alpha\approx${angle}^\circ$.`,
      ],
      check: () => { const far = Math.hypot(b - a * cos(g), a * sin(g)); return { [last]: far, [`\\alpha\\approx${angle}`]: acos((b * b + far * far - a * a) / (2 * b * far)) }; },
    };
  },
} satisfies Makers as Makers;

import { near } from "../checks/num";
import { dec, frac, plus, poly, r, terms, whole, wrap, type Makers } from "./make";

/** (x-2)^2, x^2 */
const sq = (c: number, x = "x") => (c ? `(${poly([1, -c], x)})^2` : `${x}^2`);
const circle = (a: number, b: number, q: number) => `${sq(a)}+${sq(b, "y")}=${q}`;
/** Every tenth of a degree of a circle fits a condition. */
const around = (a: number, b: number, R: number, ok: (x: number, y: number) => boolean) => Array.from({ length: 36 }, (_, i) => (i * Math.PI) / 18 + 0.01).every((t) => ok(a + R * Math.cos(t), b + R * Math.sin(t)));

export default {
  "ana.line/line-two-points": (d) => {
    const [x, y, m, k] = [d.signed(6), d.signed(8), d.pick([1, 2, 3, 4, -1, -2, -3, -4]), d.int(2, 5)];
    const [u, v, n] = [x + k, y + m * k, y - m * x];
    if (!n || !whole((n / m) * 2) || !v) return null;
    const zero = dec(-n / m);
    const line = poly([m, n]);
    return {
      question: r`מצא את משוואת הישר שעובר בנקודות $A(${x},${y})$ ו-$B(${u},${v})$, ואת נקודות החיתוך שלו עם הצירים.`,
      solution: [
        r`$m=\frac{${v}-${wrap(y)}}{${u}-${wrap(x)}}=${m}$.`,
        r`$y${plus(-y)}=${terms([[m, `(${poly([1, -x])})`]])}$, כלומר $y=${line}$.`,
        r`$x=0$ נותן $y=${n}$, ו-$y=0$ נותן $x=${zero}$.`,
        r`**תשובה:** $y=${line}$. חיתוך: $(0,${n})$ ו-$(${zero},0)$.`,
      ],
      check: () => ({ [`y=${line}`]: (t) => y + ((v - y) / (u - x)) * (t - x), [`x=${zero}`]: x - (y * (u - x)) / (v - y) }),
    };
  },
  "ana.line/perpendicular": (d) => {
    const [m, c, k, y] = [d.pick([2, 3, 4, 5, -2, -3, -4]), d.signed(9), d.signed(3), d.signed(7)];
    const x = m * k;
    const n = y + k;
    const line = terms([[[-1, m], "x"], [n, ""]]);
    return {
      question: r`מצא את משוואת הישר שעובר בנקודה $(${x},${y})$ ומאונך לישר $y=${poly([m, c])}$.`,
      solution: [
        r`מכפלת השיפועים של ישרים מאונכים היא $-1$, ולכן $m=${frac(-1, m)}$.`,
        r`$y${plus(-y)}=${frac(-1, m)}(${poly([1, -x])})$.`,
        r`**תשובה:** $y=${line}$.`,
      ],
      check: () => ({ [`y=${line}`]: (t) => y - (t - x) / m }),
    };
  },
  "ana.line/bisector": (d) => {
    const [p, q, a, m] = [d.signed(5), d.signed(6), d.int(1, 3), d.pick([2, 3, -2, -3, 1, -1])];
    // the slope of the bisector is m, so AB goes in the direction (m, -1)
    const [dx, dy] = m > 0 ? [m * a, -a] : [-m * a, a];
    const [A, B] = [[p - dx, q - dy], [p + dx, q + dy]];
    const line = poly([m, q - m * p]);
    return {
      question: r`נתונות הנקודות $A(${A.join(",")})$ ו-$B(${B.join(",")})$. מצא את משוואת האנך האמצעי לקטע $AB$.`,
      solution: [
        r`אמצע הקטע: $M(${p},${q})$.`,
        r`$m_{AB}=\frac{${B[1]}-${wrap(A[1])}}{${B[0]}-${wrap(A[0])}}=${frac(-1, m)}$, ולכן שיפוע האנך הוא $${m}$.`,
        r`$y${plus(-q)}=${terms([[m, `(${poly([1, -p])})`]])}$.`,
        r`**תשובה:** $y=${line}$.`,
      ],
      check: () => ({ [`y=${line}`]: (x) => ((x - A[0]) ** 2 + A[1] ** 2 - (x - B[0]) ** 2 - B[1] ** 2) / (2 * (A[1] - B[1])) }),
    };
  },
  "ana.circle/centre-point": (d) => {
    const [a, b, [u, v]] = [d.signed(6), d.signed(6), d.pick([[3, 4], [4, 3], [6, 8], [5, 12], [1, 2], [2, 3], [-3, 4], [4, -3], [-1, -3], [2, -5]])];
    const q = u * u + v * v;
    return {
      question: r`מצא את משוואת המעגל שמרכזו $M(${a},${b})$ והוא עובר בנקודה $(${a + u},${b + v})$.`,
      solution: [
        r`$R^2=(${a + u}${plus(-a)})^2+(${b + v}${plus(-b)})^2=${q}$.`,
        r`**תשובה:** $${circle(a, b, q)}$.`,
      ],
      check: () => ({ [`)^2=${q}`]: Math.hypot(u, v) ** 2, [circle(a, b, q)]: around(a, b, Math.hypot(u, v), (x, y) => near((x - a) ** 2 + (y - b) ** 2, q)) }),
    };
  },
  "ana.circle/general": (d) => {
    const [a, b, R] = [d.signed(6), d.signed(6), d.int(2, 7)];
    const c = a * a + b * b - R * R;
    if (!c) return null;
    const general = `x^2+y^2${plus(-2 * a)}x${plus(-2 * b)}y${plus(c)}`;
    return {
      question: r`מצא את המרכז ואת הרדיוס של המעגל $${general}=0$.`,
      solution: [
        r`משלימים לריבוע: $${sq(a)}-${a * a}+${sq(b, "y")}-${b * b}${plus(c)}=0$.`,
        r`$${circle(a, b, R * R)}$.`,
        r`**תשובה:** מרכז $(${a},${b})$ ורדיוס $${R}$.`,
      ],
      check: () => ({ [`מרכז $(${a},${b})$ ורדיוס $${R}$`]: around(a, b, R, (x, y) => Math.abs(x * x + y * y - 2 * a * x - 2 * b * y + c) < 1e-9) }),
    };
  },
  "ana.circle/tangent": (d) => {
    const [[p, q, R], s, t] = [d.pick([[3, 4, 5], [4, 3, 5], [6, 8, 10], [8, 6, 10], [5, 12, 13], [12, 5, 13]]), d.pick([1, -1]), d.pick([1, -1])];
    const [x, y, k] = [s * p, t * q, R * R];
    const line = terms([[[-x, y], "x"], [[k, y], ""]]);
    const [n, z] = [frac(k, y), frac(k, x)];
    return {
      question: r`הנקודה $A(${x},${y})$ נמצאת על המעגל $x^2+y^2=${k}$. מצא את משוואת המשיק למעגל ב-$A$, ואת שטח המשולש שהוא יוצר עם הצירים.`,
      solution: [
        r`שיפוע הרדיוס $OA$ הוא $${frac(y, x)}$. המשיק מאונך לו, ולכן שיפועו $${frac(-x, y)}$.`,
        r`$y${plus(-y)}=${frac(-x, y)}(${poly([1, -x])})$, כלומר $y=${line}$.`,
        r`חיתוך עם הצירים: $\left(0,${n}\right)$ ו-$\left(${z},0\right)$.`,
        r`**תשובה:** $y=${line}$, והשטח $\frac12\cdot${frac(k, q)}\cdot${frac(k, p)}=${frac(k * k, 2 * p * q)}$.`,
      ],
      check: () => ({ [`y=${line}`]: (u) => (k - x * u) / y, [`\\cdot${frac(k, p)}=${frac(k * k, 2 * p * q)}`]: Math.abs((k / x) * (k / y)) / 2 }),
    };
  },
  "ana.parabola/focus": (d) => {
    const p = d.int(1, 12);
    if (p === 6) return null;
    const f = p / 2;
    return {
      question: r`מצא את המוקד ואת משוואת המדריך של הפרבולה $y^2=${2 * p}x$.`,
      solution: [
        r`$y^2=2px$, ולכן $2p=${2 * p}$ ו-$p=${p}$.`,
        r`**תשובה:** מוקד $(${f},0)$ ומדריך $x=-${f}$.`,
      ],
      check: () => ({ [`מוקד $(${f},0)$ ומדריך $x=-${f}$`]: [1, 2, 7.3].every((x) => near(Math.hypot(x - f, Math.sqrt(2 * p * x)), x + f)) }),
    };
  },
  "ana.parabola/from-point": (d) => {
    const [x, y] = [d.int(1, 8), d.signed(10, 2)];
    const p = (y * y) / (2 * x);
    if (!whole(p) || p > 16 || (x === 2 && y === 4)) return null;
    return {
      question: r`פרבולה קנונית $y^2=2px$ עוברת בנקודה $(${x},${y})$. מצא את משוואתה ואת מרחק הנקודה מהמוקד.`,
      solution: [
        r`$${y * y}=${2 * x}p$, ולכן $p=${p}$ והפרבולה היא $y^2=${2 * p}x$.`,
        r`המרחק מהמוקד שווה למרחק מהמדריך: $${x}+\frac p2=${x}+${p / 2}=${x + p / 2}$.`,
        r`**תשובה:** $y^2=${2 * p}x$, והמרחק $${x + p / 2}$.`,
      ],
      check: () => ({ [`p=${p}`]: (y * y) / x / 2, [`${x}+${p / 2}=${x + p / 2}`]: Math.hypot(x - p / 2, y) }),
    };
  },
  "ana.parabola/tangent": (d) => {
    const [p, t] = [d.int(1, 6), d.signed(4)];
      // the point (pt²/2, pt)
    const [x, y] = [(p * t * t) / 2, p * t];
    if (!whole(x) || (p === 2 && t === 3)) return null;
    const line = terms([[[1, t], "x"], [[p * t, 2], ""]]);
    return {
      question: r`מצא את משוואת המשיק לפרבולה $y^2=${2 * p}x$ בנקודה $(${x},${y})$ שעליה, ואת נקודת החיתוך שלו עם ציר $x$.`,
      solution: [
        r`$2p=${2 * p}$, ולכן $p=${p}$. לפי נוסחת המשיק: $${terms([[y, "y"]])}=${p === 1 ? "" : p}${p === 1 ? `x+${x}` : `(x+${x})`}$.`,
        r`$y=${line}$.`,
        r`$y=0$ נותן $x=-${x}$, שיעור נגדי לזה של נקודת ההשקה.`,
        r`**תשובה:** $y=${line}$, והחיתוך $(-${x},0)$.`,
      ],
      // the slope of the parabola at the point is p/y
      check: () => ({ [`y=${line}`]: (u) => y + (p / y) * (u - x), [`x=-${x}`]: x - y / (p / y) }),
    };
  },
  "ana.ellipse/foci": (d) => {
    const [[c, b, a]] = [d.pick([[3, 4, 5], [6, 8, 10], [8, 6, 10], [5, 12, 13], [12, 5, 13], [8, 15, 17]])];
    return {
      question: r`מצא את המוקדים ואת אורכי הצירים של האליפסה $\frac{x^2}{${a * a}}+\frac{y^2}{${b * b}}=1$.`,
      solution: [
        r`$a=${a}$, $b=${b}$, ו-$c^2=a^2-b^2=${c * c}$.`,
        r`**תשובה:** מוקדים $(\pm${c},0)$, צירים באורך $${2 * a}$ ו-$${2 * b}$.`,
      ],
      check: () => ({ [`(\\pm${c},0)`]: Array.from({ length: 20 }, (_, i) => i).every((i) => near(Math.hypot(a * Math.cos(i) - c, b * Math.sin(i)) + Math.hypot(a * Math.cos(i) + c, b * Math.sin(i)), 2 * a)) }),
    };
  },
  "ana.ellipse/from-definition": (d) => {
    const [c, a] = [d.int(1, 8), d.int(3, 10)];
    const b2 = a * a - c * c;
    if (c >= a || (c === 3 && a === 5)) return null;
    return {
      question: r`סכום המרחקים של נקודה מהנקודות $(${c},0)$ ו-$(-${c},0)$ הוא תמיד $${2 * a}$. מצא את משוואת המקום הגאומטרי.`,
      solution: [
        r`לפי ההגדרה זו אליפסה: $2a=${2 * a}$, $c=${c}$.`,
        r`$b^2=${a * a}-${c * c}=${b2}$.`,
        r`**תשובה:** $\frac{x^2}{${a * a}}+\frac{y^2}{${b2}}=1$.`,
      ],
      check: () => { const b = Math.sqrt(b2); return { [`\\frac{x^2}{${a * a}}+\\frac{y^2}{${b2}}=1`]: Array.from({ length: 20 }, (_, i) => i).every((i) => near(Math.hypot(a * Math.cos(i) - c, b * Math.sin(i)) + Math.hypot(a * Math.cos(i) + c, b * Math.sin(i)), 2 * a)) }; },
    };
  },
  "ana.ellipse/triangle": (d) => {
    const [[c, b, a], [u, v]] = [d.pick([[3, 4, 5], [6, 8, 10], [8, 6, 10], [5, 12, 13], [12, 5, 13]]), d.pick([[0.6, 0.8], [0.8, 0.6]])];
    const [x, y] = [dec(a * u), dec(b * v)];
    if (a === 5 && u === 0.6) return null;
    const S = dec(c * b * v);
    return {
      question: r`הנקודה $P$ ברביע הראשון על האליפסה $\frac{x^2}{${a * a}}+\frac{y^2}{${b * b}}=1$, ו-$F_1,F_2$ הם המוקדים. שטח המשולש $PF_1F_2$ הוא $${S}$. מצא את $P$ ואת היקף המשולש.`,
      solution: [
        r`$c^2=${a * a}-${b * b}=${c * c}$, ולכן $F_1F_2=${2 * c}$.`,
        r`$\frac{${2 * c}y}{2}=${S}$, ולכן $y=${y}$.`,
        r`$\frac{x^2}{${a * a}}=1-\frac{${dec((b * v) ** 2)}}{${b * b}}=${dec(u * u)}$, ולכן $x=${x}$.`,
        r`$PF_1+PF_2=2a=${2 * a}$ לפי ההגדרה.`,
        r`**תשובה:** $P(${x},${y})$, וההיקף $${2 * a}+${2 * c}=${2 * a + 2 * c}$.`,
      ],
      check: () => ({ [`${2 * a}+${2 * c}=${2 * a + 2 * c}`]: Math.hypot(+x - c, +y) + Math.hypot(+x + c, +y) + 2 * c, [`P(${x},${y})`]: near((c * +y), +S) && near((+x / a) ** 2 + (+y / b) ** 2, 1) }),
    };
  },
  "ana.locus/equal-distance": (d) => {
    const [a, b, k, m] = [d.signed(5), d.signed(5), d.int(1, 3), d.pick([2, 3, -2, -3, 1, -1])];
    const [dx, dy] = m > 0 ? [2 * m * k, -2 * k] : [-2 * m * k, 2 * k];
    const [u, v] = [a + dx, b + dy];
    // 2dx·x + 2dy·y = u² + v² − a² − b²
    const right = u * u + v * v - a * a - b * b;
    if (!u || !v || !right) return null;
    const line = poly([m, right / (2 * dy)]);
    const side = (p: number, q: number) => terms([[-2 * p, "x"], [-2 * q, "y"], [p * p + q * q, ""]]);
    return {
      question: r`מצא את המקום הגאומטרי של הנקודות שמרחקן מ-$A(${a},${b})$ שווה למרחקן מ-$B(${u},${v})$.`,
      solution: [
        r`$${sq(a)}+${sq(b, "y")}=${sq(u)}+${sq(v, "y")}$.`,
        r`$${side(a, b)}=${side(u, v)}$, כלומר $${terms([[2 * dx, "x"], [2 * dy, "y"]])}=${right}$.`,
        r`**תשובה:** הישר $y=${line}$, שהוא האנך האמצעי ל-$AB$.`,
      ],
      check: () => ({ [`הישר $y=${line}$`]: [-3, 0.4, 5].every((x) => { const y = m * x + right / (2 * dy); return near(Math.hypot(x - a, y - b), Math.hypot(x - u, y - v)); }) }),
    };
  },
  "ana.locus/focus-directrix": (d) => {
    const c = d.pick([1, 3, 4, 5, 6, 7]);
    return {
      question: r`מצא את המקום הגאומטרי של הנקודות שמרחקן מהנקודה $(${c},0)$ שווה למרחקן מהישר $x=-${c}$.`,
      solution: [
        r`$(x-${c})^2+y^2=(x+${c})^2$.`,
        r`$y^2=${4 * c}x$.`,
        r`**תשובה:** הפרבולה $y^2=${4 * c}x$.`,
      ],
      check: () => ({ [`הפרבולה $y^2=${4 * c}x$`]: [0.5, 2, 9].every((x) => near(Math.hypot(x - c, Math.sqrt(4 * c * x)), x + c)) }),
    };
  },
  "ana.locus/ratio": (d) => {
    const [k, m] = [d.int(1, 5), d.pick([2, 3])];
    // |PA| = m|PO| with A(a, 0): the centre is −a/(m²−1), and the radius am/(m²−1)
    const n = m * m - 1;
    const a = n * k;
    const R = m * k;
    if (a === 6 && m === 2) return null;
    return {
      question: r`מצא את המקום הגאומטרי של הנקודות שמרחקן מ-$A(${a},0)$ גדול פי $${m}$ ממרחקן מראשית הצירים.`,
      solution: [
        r`$(x-${a})^2+y^2=${m * m}(x^2+y^2)$.`,
        r`$${n}x^2+${n}y^2+${2 * a}x-${a * a}=0$, כלומר $x^2+y^2+${2 * k}x-${(a * a) / n}=0$.`,
        r`משלימים לריבוע: $(x+${k})^2+y^2=${R * R}$.`,
        r`**תשובה:** מעגל שמרכזו $(-${k},0)$ ורדיוסו $${R}$.`,
      ],
      check: () => ({ [`מעגל שמרכזו $(-${k},0)$ ורדיוסו $${R}$`]: around(-k, 0, R, (x, y) => near(Math.hypot(x - a, y), m * Math.hypot(x, y))) }),
    };
  },
  "ana.locus/midpoint": (d) => {
    const [R, a] = [d.int(1, 6), d.int(2, 8)];
    if (2 * R === 4 && 2 * a === 6) return null;
    return {
      question: r`הנקודה $P$ נעה על המעגל $x^2+y^2=${4 * R * R}$, ונתונה הנקודה $A(${2 * a},0)$. מצא את המקום הגאומטרי של אמצעי הקטעים $AP$.`,
      solution: [
        r`$P(s,t)$, ואמצע הקטע $M(x,y)$: $x=\frac{s+${2 * a}}2$, $y=\frac t2$.`,
        r`$s=2x-${2 * a}$, $t=2y$. מציבים במעגל: $(2x-${2 * a})^2+4y^2=${4 * R * R}$.`,
        r`**תשובה:** $(x-${a})^2+y^2=${R * R}$, מעגל שמרכזו $(${a},0)$ ורדיוסו $${R}$.`,
      ],
      check: () => ({ [`מעגל שמרכזו $(${a},0)$ ורדיוסו $${R}$`]: around(0, 0, 2 * R, (x, y) => near(Math.hypot((x + 2 * a) / 2 - a, y / 2), R)) }),
    };
  },
} satisfies Makers as Makers;

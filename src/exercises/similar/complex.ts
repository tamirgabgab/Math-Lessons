import { cos, near, sin } from "../checks/num";
import { frac, plus, poly, r, sqrt, terms, type Makers } from "./make";

type C = [number, number];
const mul = ([a, b]: C, [c, d]: C): C => [a * c - b * d, a * d + b * c];
/** 3+2i, -i, 5 */
const z = ([a, b]: C) => terms([[a, ""], [b, "i"]]);
const cis = (rad: string, a: number) => `${rad}(\\cos${a}^\\circ+i\\sin${a}^\\circ)`;
const sq = (c: number, x: string) => (c ? `(${poly([1, -c], x)})^2` : `${x}^2`);

export default {
  "cx.algebra/operations": (d) => {
    const [a, b, c]: C[] = [[d.int(1, 5), d.signed(5)], [d.int(1, 5), d.signed(5)], [d.int(1, 4), d.signed(4)]];
    const n = c[0] ** 2 + c[1] ** 2;
    const k = d.pick([1, 2]) * n;
    const [p, q]: C[] = [mul(a, b), [(k * c[0]) / n, (-k * c[1]) / n]];
    if (!p[0] || !p[1]) return null;
    const bar = z([c[0], -c[1]]);
    return {
      question: r`חשב: $(${z(a)})(${z(b)})$ ואת $\frac{${k}}{${z(c)}}$.`,
      solution: [
        r`$(${z(a)})(${z(b)})=${a[0] * b[0]}${plus(a[0] * b[1])}i${plus(a[1] * b[0])}i${plus(a[1] * b[1])}i^2=${z(p)}$, כי $i^2=-1$.`,
        r`כופלים בצמוד: $\frac{${k}(${bar})}{(${z(c)})(${bar})}=\frac{${k}(${bar})}{${n}}=${z(q)}$.`,
        r`**תשובה:** $${z(p)}$ ו-$${z(q)}$.`,
      ],
      check: () => ({
        [`i^2=${z(p)}`]: near(Math.hypot(...p), Math.hypot(...a) * Math.hypot(...b)) && near(Math.sin(Math.atan2(p[1], p[0]) - Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0])), 0),
        [`{${n}}=${z(q)}`]: near(mul(q, c)[0], k) && near(mul(q, c)[1], 0),
      }),
    };
  },
  "cx.algebra/quadratic": (d) => {
    const [a, b] = [d.signed(6), d.int(1, 7)];
    const [p, q] = [-2 * a, a * a + b * b];
    if (a === 2 && b === 3) return null;
    return {
      question: r`פתור: $${poly([1, p, q], "z")}=0$.`,
      solution: [
        r`$\Delta=${p * p}-${4 * q}=${-4 * b * b}$, ולכן $\sqrt\Delta=${2 * b}i$.`,
        r`$z=\frac{${-p}\pm${2 * b}i}{2}$.`,
        r`**תשובה:** $z=${a}\pm${b === 1 ? "" : b}i$.`,
      ],
      check: () => ({ [`z=${a}\\pm${b === 1 ? "" : b}i`]: [1, -1].every((s) => { const x: C = [a, s * b]; const y = mul(x, x); return y[0] + p * x[0] + q === 0 && y[1] + p * x[1] === 0; }) }),
    };
  },
  "cx.algebra/conjugate": (d) => {
    const [x, y, k] = [d.signed(6), d.signed(6), d.pick([2, 3, 4, 5])];
    const right: C = [(1 + k) * x, (1 - k) * y];
    return {
      question: r`פתור: $z+${k}\overline z=${z(right)}$.`,
      solution: [
        r`נסמן $z=x+yi$. אז $\overline z=x-yi$, ו-$z+${k}\overline z=${1 + k}x${k === 2 ? "-" : `-${k - 1}`}yi$.`,
        r`משווים חלק ממשי וחלק מדומה: $${1 + k}x=${right[0]}$, $${k === 2 ? "-" : `-${k - 1}`}y=${right[1]}$.`,
        r`**תשובה:** $z=${z([x, y])}$.`,
      ],
      check: () => ({ [`z=${z([x, y])}`]: near(x + k * x, right[0]) && near(y - k * y, right[1]) }),
    };
  },
  "cx.algebra/square-root": (d) => {
    const [x, y] = [d.int(1, 6), d.signed(6)];
    if (Math.abs(y) === x || (x === 3 && y === 2)) return null;
    const [a, b] = [x * x - y * y, 2 * x * y];
    return {
      question: r`מצא את כל המספרים המרוכבים $z$ שמקיימים $z^2=${z([a, b])}$.`,
      solution: [
        r`$z=x+yi$: $x^2-y^2=${a}$ ו-$2xy=${b}$.`,
        r`$y=${b < 0 ? "-" : ""}\frac{${Math.abs(b / 2)}}x$, ומציבים: $x^2-\frac{${(b / 2) ** 2}}{x^2}=${a}$, כלומר $${terms([[1, "x^4"], [-a, "x^2"], [-((b / 2) ** 2), ""]])}=0$.`,
        r`$x^2=${x * x}$ (השורש $${-y * y}$ נפסל, כי $x$ ממשי), ולכן $x=\pm${x}$. $y$ מתקבל מהמכפלה $xy=${b / 2}$.`,
        r`**תשובה:** $z=${z([x, y])}$ או $z=${z([-x, -y])}$.`,
      ],
      check: () => ({ [`$z=${z([x, y])}$ או $z=${z([-x, -y])}$`]: ([[x, y], [-x, -y]] as C[]).every((w) => mul(w, w)[0] === a && mul(w, w)[1] === b) }),
    };
  },
  "cx.polar/to-polar": (d) => {
    const [k, kind, s, t] = [d.int(1, 5), d.pick([30, 45, 60]), d.pick([1, -1]), d.pick([1, -1])];
    const [x, y] = kind === 45 ? [`${k}`, `${k}`] : kind === 60 ? [`${k}`, `${k === 1 ? "" : k}\\sqrt3`] : [`${k === 1 ? "" : k}\\sqrt3`, `${k}`];
    const rad = kind === 45 ? sqrt(2 * k * k) : `${2 * k}`;
    const [u, v] = kind === 45 ? [k * k, k * k] : kind === 60 ? [k * k, 3 * k * k] : [3 * k * k, k * k];
    const at = s > 0 ? (t > 0 ? kind : 360 - kind) : t > 0 ? 180 - kind : 180 + kind;
    if (k === 1 && at === 60) return null;
    const which = s > 0 ? (t > 0 ? "הראשון" : "הרביעי") : t > 0 ? "השני" : "השלישי";
    const tan = { 30: "\\frac1{\\sqrt3}", 45: "1", 60: "\\sqrt3" }[kind];
    const im = y === "1" ? "i" : y.includes("sqrt") ? `${y}\\,i` : `${y}i`;
    return {
      question: r`כתוב את $z=${s < 0 ? "-" : ""}${x}${t < 0 ? "-" : "+"}${im}$ בהצגה קוטבית.`,
      solution: [
        r`$r=\sqrt{${u}+${v}}=${rad}$.`,
        r`$\tan\theta=${s * t < 0 ? "-" : ""}${tan}$, והנקודה ברביע ${which}, ולכן $\theta=${at}^\circ$.`,
        r`**תשובה:** $z=${cis(rad, at)}$.`,
      ],
      check: () => ({ [`z=${cis(rad, at)}`]: near(Math.hypot(Math.sqrt(u), Math.sqrt(v)) * cos(at), s * Math.sqrt(u)) && near(Math.hypot(Math.sqrt(u), Math.sqrt(v)) * sin(at), t * Math.sqrt(v)), [`}=${rad}`]: Math.sqrt(u + v) }),
    };
  },
  "cx.polar/product": (d) => {
    const [p, q, sum, a] = [d.int(2, 6), d.int(2, 6), d.pick([90, 180, 270, 360]), d.int(2, 30) * 5];
    const b = sum - a;
    if (b < 10 || a === b || (a === 40 && b === 50)) return null;
    const [n, value] = [p * q, { 90: "i", 180: "-", 270: "-i", 360: "" }[sum]!];
    const out = sum === 90 || sum === 270 ? `${value.replace("i", "")}${n}i` : `${value}${n}`;
    return {
      question: r`נתון $z_1=${cis(`${p}`, a)}$ ו-$z_2=${cis(`${q}`, b)}$. מצא את $z_1z_2$ בהצגה אלגברית.`,
      solution: [
        r`כופלים מודולים ומחברים זוויות: $${cis(`${n}`, sum)}$.`,
        r`**תשובה:** $${out}$.`,
      ],
      check: () => { const w = mul([p * cos(a), p * sin(a)], [q * cos(b), q * sin(b)]); const want: C = sum === 90 ? [0, n] : sum === 180 ? [-n, 0] : sum === 270 ? [0, -n] : [n, 0]; return { [`**תשובה:** $${out}$`]: Math.hypot(w[0] - want[0], w[1] - want[1]) < 1e-9 }; },
    };
  },
  "cx.polar/power": (d) => {
    const [minus, k] = [d.int(0, 1), d.int(2, 7)];
    const n = 2 * k;
    if (!minus && n === 10) return null;
    const at = minus ? 315 : 45;
    const all = at * n;
    const last = all % 360;
    const R = 2 ** k;
    const out = ({ 0: `${R}`, 90: `${R}i`, 180: `-${R}`, 270: `-${R}i` } as Record<number, string>)[last];
    const base = `1${minus ? "-" : "+"}i`;
    return {
      question: r`חשב: $(${base})^{${n}}$.`,
      solution: [
        r`$${base}=${cis("\\sqrt2", at)}$.`,
        r`דה מואבר: $(\sqrt2)^{${n}}(\cos${all}^\circ+i\sin${all}^\circ)=${cis(`${R}`, last)}$.`,
        r`**תשובה:** $${out}$.`,
      ],
      check: () => { let w: C = [1, 0]; for (let i = 0; i < n; i++) w = mul(w, [1, minus ? -1 : 1]); return { [`**תשובה:** $${out}$`]: z(w) === out }; },
    };
  },
  "cx.locus/circle": (d) => {
    const [a, b, R] = [d.signed(6), d.signed(6), d.int(1, 7)];
    const inside = `z${plus(-a)}${terms([[1, ""], [-b, "i"]]).slice(1)}`;
    return {
      question: r`מהו המקום הגאומטרי של המספרים $z$ שמקיימים $|${inside}|=${R}$?`,
      solution: [
        r`$${inside}=z-(${z([a, b])})$. הביטוי $|z-z_0|$ הוא המרחק בין $z$ ל-$z_0$.`,
        r`**תשובה:** מעגל שמרכזו $(${a},${b})$ ורדיוסו $${R}$: $${sq(a, "x")}+${sq(b, "y")}=${R * R}$.`,
      ],
      check: () => ({ [`מעגל שמרכזו $(${a},${b})$ ורדיוסו $${R}$`]: [0, 1, 2, 4].every((t) => near(Math.hypot(a + R * Math.cos(t) - a, b + R * Math.sin(t) - b), R)) && inside === `z${plus(-a)}${-b < 0 ? "-" : "+"}${Math.abs(b) === 1 ? "" : Math.abs(b)}i` }),
    };
  },
  "cx.locus/line": (d) => {
    const [a, b] = [d.signed(6), d.signed(6)];
    if (a === 2 && b === 4) return null;
    // −2ax + a² = −2by + b²
    const line = terms([[[a, b], "x"], [[b * b - a * a, 2 * b], ""]]);
    const im = `${Math.abs(b) === 1 ? "" : Math.abs(b)}i`;
    return {
      question: r`מהו המקום הגאומטרי של המספרים $z$ שמקיימים $|z${plus(-a)}|=|z${b > 0 ? "-" : "+"}${im}|$?`,
      solution: [
        r`מרחקים שווים מהנקודות $(${a},0)$ ו-$(0,${b})$, ולכן זה האנך האמצעי.`,
        r`$${sq(a, "x")}+y^2=x^2+${sq(b, "y")}$, כלומר $${terms([[-2 * a, "x"], [a * a, ""]])}=${terms([[-2 * b, "y"], [b * b, ""]])}$.`,
        r`**תשובה:** הישר $y=${line}$.`,
      ],
      check: () => ({ [`y=${line}`]: (x) => ((x - a) ** 2 - x * x - b * b) / (-2 * b) }),
    };
  },
  "cx.locus/greatest": (d) => {
    const [[a, b, c], R, s] = [d.pick([[3, 4, 5], [4, 3, 5], [6, 8, 10], [8, 6, 10], [5, 12, 13], [12, 5, 13]]), d.int(1, 9), d.pick([1, -1])];
    if (R >= c || (a === 3 && R === 2 && s > 0)) return null;
    const [n, y] = [c + R, s * b];
    const far = `${frac(n * a, c)}${s > 0 ? "+" : "-"}${frac(n * b, c)}i`;
    return {
      question: r`$z$ מקיים $|z-${a}${plus(-y)}i|=${R}$. מצא את הערך הגדול ביותר ואת הערך הקטן ביותר של $|z|$, ואת $z$ שנותן את הגדול ביותר.`,
      solution: [
        r`$z$ על מעגל שמרכזו $(${a},${y})$ ורדיוסו $${R}$. $|z|$ הוא המרחק מהראשית.`,
        r`מרחק המרכז מהראשית: $${c}$. המרחקים הקיצוניים מתקבלים על הישר שעובר בראשית ובמרכז: $${c}+${R}$ ו-$${c}-${R}$.`,
        r`הנקודה הרחוקה באותו כיוון כמו $${z([a, y])}$: $z=${frac(n, c)}(${z([a, y])})$.`,
        r`**תשובה:** הגדול ביותר $${n}$, הקטן ביותר $${c - R}$, ו-$z=${far}$.`,
      ],
      check: () => {
        const all = Array.from({ length: 36000 }, (_, i) => Math.hypot(a + R * Math.cos(i / 5729.5779), y + R * Math.sin(i / 5729.5779)));
        const [p, q] = [(n * a) / c, (n * y) / c];
        return { [`הגדול ביותר $${n}$, הקטן ביותר $${c - R}$`]: near(Math.max(...all), n, 1e-6) && near(Math.min(...all), c - R, 1e-6), [`z=${far}`]: near(Math.hypot(p - a, q - y), R) && near(Math.hypot(p, q), n) };
      },
    };
  },
} satisfies Makers as Makers;

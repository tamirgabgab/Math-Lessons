import { d as slope, extreme, integral, near, root, roots } from "../checks/num";
import { big, dec, plus, poly, r, terms, type Makers } from "./make";

/** e^{3x}, e^x */
const e = (k: number) => (k === 1 ? "e^x" : `e^{${poly([k, 0])}}`);
/** The power of e: e, e^3, 1. */
const ePower = (k: number) => (k === 0 ? "1" : k === 1 ? "e" : `e^{${k}}`);

export default {
  "exp.powers/simplify": (d) => {
    const [b, p, q, s] = [d.pick([2, 3]), d.int(2, 7), d.int(2, 5), d.int(2, 5)];
    const k = p + 2 * q - 3 * s;
    if (k < 0 || k > 4) return null;
    return {
      question: r`חשב בלי מחשבון: $\frac{${b}^${p}\cdot${b * b}^${q}}{${b ** 3}^${s}}$.`,
      solution: [
        r`כותבים הכול בבסיס $${b}$: $${b * b}^${q}=${b}^{${2 * q}}$, $${b ** 3}^${s}=${b}^{${3 * s}}$.`,
        r`$\frac{${b}^${p}\cdot${b}^{${2 * q}}}{${b}^{${3 * s}}}=${b}^{${p}+${2 * q}-${3 * s}}$.`,
        r`**תשובה:** $${b}^${k}=${b ** k}$.`,
      ],
      check: () => ({ [`${b}^${k}=${b ** k}`]: (b ** p * (b * b) ** q) / (b ** 3) ** s }),
    };
  },
  "exp.powers/equation": (d) => {
    const [b, a, x, c] = [d.pick([2, 3, 5]), d.int(2, 4), d.signed(4), d.signed(6)];
    const k = a * x + c;
    if (k < 2 || k > (b === 2 ? 7 : b === 3 ? 5 : 3)) return null;
    return {
      question: r`פתור: $${b}^{${poly([a, c])}}=${b ** k}$.`,
      solution: [
        r`$${b ** k}=${b}^${k}$, ולכן $${poly([a, c])}=${k}$.`,
        r`**תשובה:** $x=${x}$.`,
      ],
      check: () => ({ [`x=${x}`]: root((t) => b ** (a * t + c) - b ** k, -8, 8) }),
    };
  },
  "exp.powers/substitution": (d) => {
    const [b, p, q] = [d.pick([2, 3, 5]), d.int(0, 3), d.int(1, 4)];
    if (p >= q || b ** q > 30) return null;
    const [u, v] = [b ** p, b ** q];
    return {
      question: r`פתור: $${b * b}^x-${u + v}\cdot${b}^x+${u * v}=0$.`,
      solution: [
        r`$${b * b}^x=(${b}^x)^2$. מציבים $t=${b}^x$, $t>0$: $t^2-${u + v}t+${u * v}=0$.`,
        r`$t=${u}$ או $t=${v}$, ושניהם חיוביים.`,
        r`**תשובה:** $x=${p}$ או $x=${q}$.`,
      ],
      check: () => { const at = roots((x) => (b * b) ** x - (u + v) * b ** x + u * v, -5.0123, 6.0157); return { [`$x=${p}$ או $x=${q}$`]: at.length === 2 && near(at[0], p, 1e-4) && near(at[1], q, 1e-4) }; },
    };
  },
  "exp.powers/common-factor": (d) => {
    const [b, x, s] = [d.pick([2, 3, 5]), d.int(1, 4), d.pick([1, -1])];
    const k = b ** 3 + s * b - 1;
    const total = k * b ** (x - 1);
    if (total > 2000) return null;
    return {
      question: r`פתור: $${b}^{x+2}${s > 0 ? "+" : "-"}${b}^{x}-${b}^{x-1}=${total}$.`,
      solution: [
        r`מוציאים את החזקה הקטנה, $${b}^{x-1}$: $${b}^{x-1}(${b ** 3}${plus(s * b)}-1)=${total}$.`,
        r`$${k}\cdot${b}^{x-1}=${total}$, ולכן $${b}^{x-1}=${b ** (x - 1)}$.`,
        r`**תשובה:** $x=${x}$.`,
      ],
      check: () => ({ [`x=${x}`]: root((t) => b ** (t + 2) + s * b ** t - b ** (t - 1) - total, -5, 10) }),
    };
  },
  "exp.logs/values": (d) => {
    const [b, k, c, m] = [d.pick([2, 3, 5]), d.int(2, 4), d.pick([2, 3, 4, 5, 6, 7]), d.int(2, 9)];
    return {
      question: `חשב בלי מחשבון:\n- $\\log_${b}${b ** k}$\n- $\\log_{${c * c}}${c}$\n- $\\ln e^${m}$`,
      solution: [
        r`$${b}^${k}=${b ** k}$, ולכן $\log_${b}${b ** k}=${k}$.`,
        r`$${c * c}^{\frac12}=${c}$, ולכן $\log_{${c * c}}${c}=\frac12$.`,
        r`**תשובה:** $${k}$, $\frac12$, ו-$\ln e^${m}=${m}$.`,
      ],
      check: () => ({ [`\\log_${b}${b ** k}=${k}`]: Math.log(b ** k) / Math.log(b), [`\\log_{${c * c}}${c}=\\frac12`]: Math.log(c) / Math.log(c * c) }),
    };
  },
  "exp.logs/equation": (d) => {
    const [b, k, a, c] = [d.pick([2, 3, 5]), d.int(1, 4), d.int(2, 5), d.signed(9)];
    const v = b ** k;
    if (v > 130 || (v - c) % a) return null;
    const x = (v - c) / a;
    return {
      question: r`פתור: $\log_${b}(${poly([a, c])})=${k}$.`,
      solution: [
        r`לפי ההגדרה: $${poly([a, c])}=${b}^${k}=${v}$, ולכן $x=${x}$.`,
        r`תחום: $${poly([a, c])}>0$, ומתקיים.`,
        r`**תשובה:** $x=${x}$.`,
      ],
      check: () => ({ [`x=${x}`]: root((t) => Math.log(a * t + c) / Math.log(b) - k, -c / a + 1e-9, 200) }),
    };
  },
  "exp.logs/sum": (d) => {
    const [b, k, i] = [d.pick([2, 3, 6]), d.int(1, 5), d.int(0, 5)];
    const v = b ** k;
    const [x, z] = [b ** i, v / b ** i];
    const a = x - z;
    if (i > k || a < 1 || v > 100) return null;
    return {
      question: r`פתור: $\log_${b}x+\log_${b}(x-${a})=${k}$.`,
      solution: [
        r`תחום: $x>0$ וגם $x>${a}$, כלומר $x>${a}$.`,
        r`$\log_${b}\left(x(x-${a})\right)=${k}$, ולכן $x^2-${a === 1 ? "" : a}x-${v}=0$.`,
        r`$x=${x}$ או $x=${-z}$. השני מחוץ לתחום.`,
        r`**תשובה:** $x=${x}$.`,
      ],
      check: () => ({ [`x=${x}`]: root((t) => Math.log(t * (t - a)) / Math.log(b) - k, a + 1e-9, 200) }),
    };
  },
  "exp.logs/log-squared": (d) => {
    const [p, q] = [d.int(-3, 4), d.int(1, 5)];
    if (p >= q || !p || p + q === 0) return null;
    const said = (c: string) => c.replace(/t\^2/, "\\ln^2x").replace(/t/, "\\ln x");
    const c = poly([1, -p - q, p * q], "t");
    return {
      question: r`פתור: $${said(c)}=0$.`,
      solution: [
        r`תחום: $x>0$. מציבים $t=\ln x$: $${c}=0$, ולכן $t=${p}$ או $t=${q}$.`,
        r`$\ln x=${p}$ נותן $x=${ePower(p)}$, ו-$\ln x=${q}$ נותן $x=${ePower(q)}$.`,
        r`**תשובה:** $x=${ePower(p)}$ או $x=${ePower(q)}$.`,
      ],
      check: () => {
        const at = roots((t) => { const l = Math.log(Math.exp(t)); return l * l - (p + q) * l + p * q; }, -6.0123, 7.0157);
        return { [`$x=${ePower(p)}$ או $x=${ePower(q)}$`]: at.length === 2 && near(at[0], p, 1e-4) && near(at[1], q, 1e-4) };
      },
    };
  },
  "exp.growth/savings": (d) => {
    const [m, p, n] = [d.int(4, 60) * 1000, d.int(2, 8), d.int(3, 10)];
    const q = dec(1 + p / 100);
    const v = (m * (1 + p / 100) ** n).toFixed(2);
    return {
      question: r`הפקידו $${big(m)}$ ש״ח בריבית של $${p}\%$ לשנה. כמה כסף יהיה בחיסכון כעבור $${n}$ שנים?`,
      solution: [
        r`גורם הגדילה לשנה הוא $q=${q}$.`,
        r`$M=${m}\cdot${q}^{${n}}$.`,
        r`**תשובה:** $M\approx${v}$ ש״ח.`,
      ],
      check: () => { let x = m; for (let i = 0; i < n; i++) x += (x * p) / 100; return { [`M\\approx${v}`]: x }; },
    };
  },
  "exp.growth/decay": (d) => {
    const [m, p, n] = [d.int(6, 24) * 10000, d.pick([10, 15, 20, 25]), d.pick([2, 3])];
    const q = dec(1 - p / 100);
    const v = dec(m * (1 - p / 100) ** n);
    return {
      question: r`ערכה של מכונית יורד ב-$${p}\%$ בכל שנה. היא נקנתה ב-$${big(m)}$ ש״ח. מה יהיה ערכה כעבור ${n === 2 ? "שנתיים" : "$3$ שנים"}?`,
      solution: [
        r`$q=1-${p / 100}=${q}$.`,
        r`$M=${m}\cdot${q}^${n}$.`,
        r`**תשובה:** $M=${v}$ ש״ח.`,
      ],
      check: () => { let x = m; for (let i = 0; i < n; i++) x -= (x * p) / 100; return { [`M=${v}`]: x }; },
    };
  },
  "exp.growth/half-life": (d) => {
    const [h, p] = [d.int(3, 30), d.pick([10, 15, 20, 30, 40, 60, 70])];
    const [q, t] = [p / 100, ((h * Math.log(p / 100)) / Math.log(0.5)).toFixed(2)];
    return {
      question: r`זמן מחצית החיים של חומר רדיואקטיבי הוא $${h}$ ימים. כעבור כמה ימים יישארו ממנו $${p}\%$ מהכמות ההתחלתית?`,
      solution: [
        r`$M(t)=M_0\cdot\left(\frac12\right)^{\frac t{${h}}}$.`,
        r`$\left(\frac12\right)^{\frac t{${h}}}=${q}$, ולכן $\frac t{${h}}=\frac{\ln${q}}{\ln0.5}$.`,
        r`**תשובה:** $t=${h}\cdot\frac{\ln${q}}{\ln0.5}\approx${t}$ ימים.`,
      ],
      check: () => ({ [`\\approx${t}`]: root((x) => 2 ** (-x / h) - q, 0, 500) }),
    };
  },
  "explog.derivative/derive": (d) => {
    const [a, b] = [d.int(2, 6), d.signed(7, 2)];
    const s = b < 0 ? "-" : "+";
    const n = Math.abs(b);
    return {
      question: r`גזור: $f(x)=${e(a)}${s}${n}\ln x$, ומצא את $f'(1)$.`,
      solution: [
        r`$(${e(a)})'=${a}${e(a)}$, ו-$(${n}\ln x)'=\frac{${n}}x$.`,
        r`**תשובה:** $f'(x)=${a}${e(a)}${s}\frac{${n}}x$, ו-$f'(1)=${a}e^${a}${s}${n}$.`,
      ],
      check: () => { const f = (x: number) => Math.exp(a * x) + b * Math.log(x); return { [`f'(x)=${a}${e(a)}${s}\\frac{${n}}x`]: (x) => a * Math.exp(a * x) + slope((t) => b * Math.log(t), x), [`f'(1)=${a}e^${a}${s}${n}`]: slope(f, 1) }; },
    };
  },
  "explog.derivative/tangent": (d) => {
    const [k, c] = [d.signed(5), d.signed(6)];
    const f = `${e(k)}${plus(c)}`;
    const line = poly([k, 1 + c]);
    return {
      question: r`מצא את משוואת המשיק לגרף של $f(x)=${f}$ בנקודה שבה $x=0$.`,
      solution: [
        r`$f(0)=1${plus(c)}=${1 + c}$, ו-$f'(x)=${terms([[k, e(k)]])}$, ולכן $f'(0)=${k}$.`,
        r`**תשובה:** $y=${line}$.`,
      ],
      check: () => { const g = (x: number) => Math.exp(k * x) + c; return { [`y=${line}`]: (x) => g(0) + slope(g, 0) * x }; },
    };
  },
  "explog.derivative/exp-extremum": (d) => {
    const a = d.signed(5);
    if (a === 2) return null;
    const x = a - 1;
    const f = (t: number) => (t - a) * Math.exp(t);
    const [inner, y] = [poly([1, -a]), `-${ePower(x)}`];
    return {
      question: r`נתונה הפונקציה $f(x)=(${inner})e^x$. מצא את נקודת הקיצון ואת סוגה, ואת נקודות החיתוך עם הצירים.`,
      solution: [
        r`$f'(x)=e^x+(${inner})e^x=${x ? `(${poly([1, -x])})` : "x"}e^x$. $e^x>0$ תמיד, ולכן הנגזרת מתאפסת רק ב-$x=${x}$.`,
        r`הנגזרת שלילית לפני $${x}$ וחיובית אחריו, ולכן זה מינימום. $f(${x})=${y}$.`,
        r`חיתוך: $f(0)=${-a}$, ו-$f(x)=0$ ב-$x=${a}$.`,
        r`**תשובה:** מינימום $\left(${x},${y}\right)$. חיתוך עם הצירים: $(0,${-a})$, $(${a},0)$.`,
      ],
      check: () => ({ [`f(${x})=${y}`]: f(x), "ולכן זה מינימום": extreme(f, x) === -1, [`f(0)=${-a}`]: f(0) }),
    };
  },
  "explog.integral/one-over-x": (d) => {
    const [m, k] = [d.int(2, 9), d.int(1, 5)];
    return {
      question: r`חשב: $\int_1^{${ePower(k)}}\frac${m}x\,dx$.`,
      solution: [
        r`$\left[${m}\ln x\right]_1^{${ePower(k)}}=${m}\cdot${k}-0$.`,
        r`**תשובה:** $${m * k}$.`,
      ],
      check: () => ({ [`**תשובה:** $${m * k}$`]: near(integral((x) => m / x, 1, Math.exp(k), 20000), m * k, 1e-5) }),
    };
  },
  "explog.integral/exp": (d) => {
    const [a, k] = [d.int(1, 3), d.int(1, 5)];
    const c = k * a * a - 1;
    const value = `${ePower(a)}${c ? plus(c) : ""}`;
    return {
      question: r`חשב: $\int_0^${a}\left(e^x+${2 * k}x\right)dx$.`,
      solution: [
        r`$\left[e^x+${k === 1 ? "" : k}x^2\right]_0^${a}=(${ePower(a)}+${k * a * a})-1$.`,
        r`**תשובה:** $${value}\approx${(Math.exp(a) + c).toFixed(3)}$.`,
      ],
      check: () => ({ [`${value}\\approx${(Math.exp(a) + c).toFixed(3)}`]: integral((x) => Math.exp(x) + 2 * k * x, 0, a) }),
    };
  },
  "explog.integral/find-function": (d) => {
    const [a, b, y] = [d.signed(6), d.signed(5), d.signed(8)];
    const c = y - b;
    const f = terms([[a, "\\ln x"], [b, "x"], [c, ""]]);
    return {
      question: r`נתון $f'(x)=${a < 0 ? "-" : ""}\frac{${Math.abs(a)}}x${plus(b)}$ עבור $x>0$, והגרף עובר בנקודה $(1,${y})$. מצא את $f(x)$.`,
      solution: [
        r`$f(x)=${terms([[a, "\\ln x"], [b, "x"]])}+C$. בתחום $x>0$, ולכן אין צורך בערך מוחלט.`,
        r`$f(1)=0${plus(b)}+C=${y}$, ולכן $C=${c}$.`,
        r`**תשובה:** $f(x)=${f}$.`,
      ],
      check: () => ({ [`f(x)=${f}`]: (x) => y + integral((t) => a / t + b, 1, x) }),
    };
  },
  "explog.integral/area-hyperbola": (d) => {
    const [m, k] = [d.int(2, 9), d.pick([2, 4])];
    if (k === 2 && m === 6) return null;
    const b = ePower(k / 2);
    return {
      question: r`השטח שבין גרף הפונקציה $y=\frac${m}x$, ציר $x$ והישרים $x=1$, $x=a$ ($a>1$) הוא $${m * k}$. מצא את $a$, ואת $b$ שעבורו הישר $x=b$ מחלק את השטח לשני חלקים שווים.`,
      solution: [
        r`$\int_1^a\frac${m}x\,dx=${m}\ln a=${m * k}$, ולכן $\ln a=${k}$ ו-$a=e^${k}$.`,
        r`$${m}\ln b=${(m * k) / 2}$, ולכן $b=${b}$.`,
        r`**תשובה:** $a=e^${k}$, $b=${b}$. הישר לא עובר באמצע הקטע, כי הפונקציה יורדת.`,
      ],
      check: () => ({ [`a=e^${k}`]: near(integral((x) => m / x, 1, Math.exp(k), 20000), m * k, 1e-5), [`b=${b}`]: near(integral((x) => m / x, 1, Math.exp(k / 2), 20000), (m * k) / 2, 1e-5) }),
    };
  },
} satisfies Makers as Makers;

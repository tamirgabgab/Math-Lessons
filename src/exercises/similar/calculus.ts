import { d as slope, extreme, integral, near, root, roots, same } from "../checks/num";
import { frac, minus, plus, poly, r, terms, whole, type Makers } from "./make";

const pt = (x: number | string, y: number | string) => `(${x},${y})`;

export default {
  "calc.derivative/polynomial": (d) => {
    const [a, b, c, e, x] = [d.int(1, 3), d.signed(6), d.signed(7), d.signed(9), d.pick([1, -1, 2])];
    const f = poly([a, 0, b, c, e]);
    const g = poly([4 * a, 0, 2 * b, c]);
    const at = [4 * a * x ** 3, 2 * b * x, c];
    const m = at[0] + at[1] + at[2];
    return {
      question: r`גזור את הפונקציה $f(x)=${f}$, ומצא את שיפוע המשיק בנקודה שבה $x=${x}$.`,
      solution: [
        r`$f'(x)=${g}$.`,
        r`$f'(${x})=${at[0]}${plus(at[1])}${plus(at[2])}=${m}$.`,
        r`**תשובה:** $f'(x)=${g}$, והשיפוע $${m}$.`,
      ],
      check: () => { const F = (t: number) => a * t ** 4 + b * t * t + c * t + e; return { [`f'(x)=${g}`]: (t) => slope(F, t), [`f'(${x})=${at[0]}${plus(at[1])}${plus(at[2])}=${m}`]: slope(F, x) }; },
    };
  },
  "calc.derivative/product": (d) => {
    const [a, b, c] = [d.signed(6), d.int(2, 5), d.signed(6)];
    const g = poly([3 * b, 2 * c, a * b]);
    return {
      question: r`גזור ופשט: $f(x)=(${poly([1, 0, a])})(${poly([b, c])})$.`,
      solution: [
        r`נגזרת מכפלה: $f'(x)=2x(${poly([b, c])})+(${poly([1, 0, a])})\cdot${b}$.`,
        r`**תשובה:** $f'(x)=${g}$.`,
      ],
      check: () => ({ [`f'(x)=${g}`]: (x) => slope((t) => (t * t + a) * (b * t + c), x) }),
    };
  },
  "calc.derivative/quotient": (d) => {
    const [b, m] = [d.signed(4), d.int(2, 5)];
    const a = m * m - b * b;
    if (!a) return null;
    const [p, q] = [b + m, b - m];
    if (!p || !q) return null;
    const [top, below] = [poly([1, -2 * b, -a]), poly([1, -b])];
    return {
      question: r`גזור ופשט: $f(x)=\frac{${poly([1, 0, a])}}{${below}}$. באילו נקודות הנגזרת מתאפסת?`,
      solution: [
        r`$$f'(x)=\frac{2x(${below})-(${poly([1, 0, a])})}{(${below})^2}=\frac{${top}}{(${below})^2}$$`,
        r`המונה מתאפס כאשר $${minus(p)}${minus(q)}=0$.`,
        r`**תשובה:** הנגזרת מתאפסת ב-$x=${p}$ וב-$x=${q}$.`,
      ],
      check: () => {
        const f = (x: number) => (x * x + a) / (x - b);
        return { [`\\frac{${top}}{(${below})^2}`]: (x) => slope(f, x), [`$x=${p}$ וב-$x=${q}$`]: Math.abs(slope(f, p)) < 1e-6 && Math.abs(slope(f, q)) < 1e-6 };
      },
    };
  },
  "calc.derivative/tangent": (d) => {
    const [a, k, x] = [d.pick([2, 4, 6]), d.int(2, 5), d.int(1, 9)];
    const b = k * k - a * x;
    const m = [a / 2, k] as const;
    const line = terms([[m, "x"], [[k * k - (a / 2) * x, k], ""]]);
    if (Math.abs(b) > 20 || !b) return null;
    const under = poly([a, b]);
    return {
      question: r`מצא את משוואת המשיק לגרף הפונקציה $f(x)=\sqrt{${under}}$ בנקודה שבה $x=${x}$.`,
      solution: [
        r`נקודת ההשקה: $f(${x})=\sqrt{${k * k}}=${k}$.`,
        r`$f'(x)=\frac{${a}}{2\sqrt{${under}}}=\frac{${a / 2}}{\sqrt{${under}}}$, ולכן $f'(${x})=${frac(...m)}$.`,
        r`$y-${k}=${terms([[m, `(x-${x})`]])}$.`,
        r`**תשובה:** $y=${line}$.`,
      ],
      check: () => { const f = (t: number) => Math.sqrt(a * t + b); return { [`y=${line}`]: (t) => f(x) + slope(f, x) * (t - x) }; },
    };
  },
  "calc.investigation/cubic": (d) => {
    const [p, q, c] = [d.int(-4, 2), d.int(1, 5), d.signed(8)];
    if (p >= q || (p + q) % 2 || !p) return null;
    const co = [1, (-3 * (p + q)) / 2, 3 * p * q, c];
    const F = (x: number) => x ** 3 + co[1] * x * x + co[2] * x + c;
    const f = poly(co);
    return {
      question: r`מצא את נקודות הקיצון של $f(x)=${f}$ ואת סוגן, ואת תחומי העלייה והירידה.`,
      solution: [
        r`$f'(x)=${poly([3, 2 * co[1], co[2]])}=3${minus(q)}${minus(p)}$, ולכן $x=${p}$ ו-$x=${q}$ חשודות.`,
        r`הנגזרת חיובית עבור $x<${p}$, שלילית בין השורשים, וחיובית עבור $x>${q}$.`,
        r`$f(${p})=${F(p)}$, $f(${q})=${F(q)}$.`,
        r`**תשובה:** מקסימום $${pt(p, F(p))}$, מינימום $${pt(q, F(q))}$. עולה עבור $x<${p}$ או $x>${q}$, ויורדת עבור $${p}<x<${q}$.`,
      ],
      check: () => ({ [`f(${p})=${F(p)}`]: F(p), [`מקסימום $${pt(p, F(p))}$, מינימום $${pt(q, F(q))}$`]: extreme(F, p) === 1 && extreme(F, q) === -1, [`f'(x)=${poly([3, 2 * co[1], co[2]])}`]: (x) => slope(F, x) }),
    };
  },
  "calc.investigation/asymptotes": (d) => {
    const [a, b, c, k] = [d.signed(6), d.signed(8), d.signed(7), d.pick([1, 2])];
    if (k === 2 && a % 2) return null;
    const x = -c / k;
    if (!whole(x)) return null;
    const [top, y] = [a * x + b, a / k];
    if (!top) return null;
    return {
      question: r`מצא את תחום ההגדרה ואת האסימפטוטות של $f(x)=\frac{${poly([a, b])}}{${poly([k, c])}}$.`,
      solution: [
        r`המכנה מתאפס ב-$x=${x}$, ולכן התחום הוא $x\neq${x}$. המונה שם $${top}\neq0$, ולכן $x=${x}$ אסימפטוטה אנכית.`,
        r`החזקות במונה ובמכנה שוות, ולכן האסימפטוטה האופקית היא יחס המקדמים${k === 1 ? "" : r`, $\frac{${a}}{${k}}$`}.`,
        r`**תשובה:** תחום $x\neq${x}$, אסימפטוטות $x=${x}$ ו-$y=${y}$.`,
      ],
      check: () => { const f = (t: number) => (a * t + b) / (k * t + c); return { [`y=${y}`]: Math.round(f(1e9) * 1e6) / 1e6, [`x=${x}$ אסימפטוטה אנכית`]: Math.abs(f(x + 1e-9)) > 1e6 }; },
    };
  },
  "calc.investigation/rational": (d) => {
    const a = d.signed(6);
    const f = (x: number) => (x * x) / (x - a);
    const [lo, hi] = [Math.min(0, 2 * a), Math.max(0, 2 * a)];
    const below = poly([1, -a]);
    return {
      question: r`נתונה הפונקציה $f(x)=\frac{x^2}{${below}}$. מצא תחום הגדרה, נקודות קיצון ואסימפטוטה אנכית.`,
      solution: [
        r`תחום: $x\neq${a}$. המונה ב-$x=${a}$ הוא $${a * a}$, ולכן $x=${a}$ אסימפטוטה אנכית.`,
        r`$$f'(x)=\frac{2x(${below})-x^2}{(${below})^2}=\frac{x${minus(2 * a)}}{(${below})^2}$$`,
        r`הנגזרת חיובית עבור $x<${lo}$, שלילית עבור $${lo}<x<${a}$ ועבור $${a}<x<${hi}$, וחיובית עבור $x>${hi}$.`,
        r`$f(${lo})=${f(lo)}$, $f(${hi})=${f(hi)}$.`,
        r`**תשובה:** מקסימום $${pt(lo, f(lo))}$, מינימום $${pt(hi, f(hi))}$. המקסימום נמוך מהמינימום, וזה אפשרי כי ביניהם אסימפטוטה.`,
      ],
      check: () => ({ [`מקסימום $${pt(lo, f(lo))}$, מינימום $${pt(hi, f(hi))}$`]: extreme(f, lo) === 1 && extreme(f, hi) === -1, [`\\frac{x${minus(2 * a)}}{(${below})^2}`]: (x) => slope(f, x) }),
    };
  },
  "calc.investigation/how-many-solutions": (d) => {
    const [p, c] = [d.int(1, 4), d.signed(9)];
    const [k, low] = [2 * p * p, c - p ** 4];
    return {
      question: r`נתונה הפונקציה $f(x)=x^4-${k}x^2${plus(c)}$. מצא את נקודות הקיצון שלה, וקבע לאילו ערכי $k$ יש למשוואה $f(x)=k$ בדיוק ארבעה פתרונות.`,
      solution: [
        r`$f'(x)=4x^3-${2 * k}x=4x(x-${p})(x+${p})$.`,
        r`$f(0)=${c}$ מקסימום, $f(\pm${p})=${p ** 4}-${k * p * p}${plus(c)}=${low}$ מינימום.`,
        r`הישר $y=k$ חותך את הגרף בארבע נקודות כאשר הוא בין המינימום למקסימום המקומי.`,
        r`**תשובה:** מקסימום $(0,${c})$, מינימום $(\pm${p},${low})$. ארבעה פתרונות עבור $${low}<k<${c}$.`,
      ],
      check: () => { const n = (y: number) => roots((x) => x ** 4 - k * x * x + c - y).length; return { [`$${low}<k<${c}$`]: n(low + 0.1) === 4 && n(c - 0.1) === 4 && n(low - 0.1) === 0 && n(c + 0.1) === 2 }; },
    };
  },
  "calc.related/shift": (d) => {
    const [x, y, k, m, max] = [d.signed(5), d.signed(8), d.signed(6), d.signed(5), d.int(0, 1)];
    if (y + k === 0) return null;
    const [one, other] = max ? ["מקסימום", "מינימום"] : ["מינימום", "מקסימום"];
    return {
      question: r`לפונקציה $f(x)$ יש נקודת ${one} $${pt(x, y)}$. מצא את נקודת הקיצון המתאימה ואת סוגה בכל אחת מהפונקציות: $f(x)${plus(k)}$, $f(${poly([1, -m])})$, $-f(x)$.`,
      solution: [
        r`$f(x)${plus(k)}$: הזזה ${k > 0 ? "למעלה" : "למטה"} ב-$${Math.abs(k)}$.`,
        r`$f(${poly([1, -m])})$: הזזה ${m > 0 ? "ימינה" : "שמאלה"} ב-$${Math.abs(m)}$.`,
        r`$-f(x)$: שיקוף סביב ציר $x$, ו${one} הופך ל${other}.`,
        r`**תשובה:** ${one} $${pt(x, y + k)}$, ${one} $${pt(x + m, y)}$, ${other} $${pt(x, -y)}$.`,
      ],
      check: () => {
        const f = (t: number) => y - (max ? 1 : -1) * (t - x) ** 2;
        const s = max ? 1 : -1;
        return { [`${one} $${pt(x, y + k)}$, ${one} $${pt(x + m, y)}$, ${other} $${pt(x, -y)}$`]: extreme((t) => f(t) + k, x) === s && extreme((t) => f(t - m), x + m) === s && f(x + m - m) === y && extreme((t) => -f(t), x) === -s };
      },
    };
  },
  "calc.related/from-derivative": (d) => {
    const [p, q, up] = [d.signed(5), d.signed(7), d.int(0, 1)];
    if (p >= q) return null;
    const [first, second] = up ? ["מקסימום", "מינימום"] : ["מינימום", "מקסימום"];
    const [outer, inner] = [`עבור $x<${p}$ או $x>${q}$`, `עבור $${p}<x<${q}$`];
    return {
      question: r`נתון $f'(x)=${up ? "" : "-"}${minus(p)}${minus(q)}$. מצא את תחומי העלייה והירידה של $f$, ואת סוג הקיצון בכל נקודה.`,
      solution: [
        up ? r`הנגזרת היא פרבולה מחייכת: חיובית מחוץ לשורשים $${p}$ ו-$${q}$, ושלילית ביניהם.` : r`הנגזרת היא פרבולה בוכה: שלילית מחוץ לשורשים $${p}$ ו-$${q}$, וחיובית ביניהם.`,
        up ? r`ב-$x=${p}$ הנגזרת עוברת מחיובית לשלילית. ב-$x=${q}$ היא עוברת משלילית לחיובית.` : r`ב-$x=${p}$ הנגזרת עוברת משלילית לחיובית. ב-$x=${q}$ היא עוברת מחיובית לשלילית.`,
        r`**תשובה:** עולה ${up ? outer : inner}, יורדת ${up ? inner : outer}. ${first} ב-$x=${p}$, ${second} ב-$x=${q}$.`,
      ],
      check: () => {
        const F = (x: number) => (up ? 1 : -1) * (x ** 3 / 3 - ((p + q) * x * x) / 2 + p * q * x);
        return { [`${first} ב-$x=${p}$, ${second} ב-$x=${q}$`]: extreme(F, p, 1e-2) === (up ? 1 : -1) && extreme(F, q, 1e-2) === (up ? -1 : 1), [`עולה ${up ? outer : inner}`]: [p - 1, (p + q) / 2, q + 1].every((x, i) => slope(F, x) > 0 === ((i !== 1) === !!up)) };
      },
    };
  },
  "calc.related/inside": (d) => {
    const [a, m, k, c] = [d.int(1, 3), d.signed(4), d.pick([2, 3, -1, -2]), d.signed(7)];
    const top = 2 * a ** 3;
    const [A, B] = [pt(-a - m, k * top + c), pt(a - m, -k * top + c)];
    const inner = poly([1, m]);
    const [first, second] = k > 0 ? ["מקסימום", "מינימום"] : ["מינימום", "מקסימום"];
    return {
      question: r`נתונה $f(x)=x^3-${3 * a * a}x$, ו-$g(x)=${k === -1 ? "-" : k}f(${inner})${plus(c)}$. מצא את נקודות הקיצון של $g$ בלי לפתוח סוגריים.`,
      solution: [
        r`$f'(x)=3x^2-${3 * a * a}$, ולכן ל-$f$ מקסימום $${pt(-a, top)}$ ומינימום $${pt(a, -top)}$.`,
        r`$f(${inner})$: הזזה ${m > 0 ? "שמאלה" : "ימינה"} ב-$${Math.abs(m)}$. הכפל ב-$${k}$ מכפיל את ערכי $y$${k < 0 ? ", והמינוס מחליף בין מקסימום למינימום" : ""}. אחר כך ${c > 0 ? "מוסיפים" : "מחסרים"} $${Math.abs(c)}$.`,
        r`$${pt(-a, top)}\to(${-a - m},\ ${k}\cdot${top}${plus(c)})$, ו-$${pt(a, -top)}\to(${a - m},\ ${k}\cdot(${-top})${plus(c)})$.`,
        r`**תשובה:** ${first} $${A}$, ${second} $${B}$.`,
      ],
      check: () => {
        const g = (x: number) => k * ((x + m) ** 3 - 3 * a * a * (x + m)) + c;
        const s = Math.sign(k);
        return { [`${first} $${A}$, ${second} $${B}$`]: extreme(g, -a - m) === s && extreme(g, a - m) === -s && near(g(-a - m), k * top + c) && near(g(a - m), -k * top + c) };
      },
    };
  },
  "calc.optimization/fence": (d) => {
    const s = d.int(3, 25);
    if (s === 10) return null;
    return {
      question: r`באורך גדר של $${4 * s}$ מטר מגדרים שטח מלבני. מה מידות המלבן ששטחו מקסימלי?`,
      solution: [
        r`נסמן צלע אחת ב-$x$. ההיקף $${4 * s}$, ולכן הצלע השנייה $${2 * s}-x$, ו-$0<x<${2 * s}$.`,
        r`$S(x)=x(${2 * s}-x)=${2 * s}x-x^2$, $S'(x)=${2 * s}-2x$.`,
        r`$S'(x)=0$ ב-$x=${s}$. הנגזרת חיובית לפניו ושלילית אחריו, ולכן זה מקסימום.`,
        r`**תשובה:** ריבוע שצלעו $${s}$ מטר, ושטחו $${s * s}$ מ״ר.`,
      ],
      check: () => ({ [`ב-$x=${s}$`]: extreme((x) => (x * (4 * s - 2 * x)) / 2, s) === 1, [`ושטחו $${s * s}$`]: near((s * (4 * s - 2 * s)) / 2, s * s) }),
    };
  },
  "calc.optimization/numbers": (d) => {
    const k = d.int(1, 9);
    const n = 3 * k;
    const P = (x: number) => x * x * (n - x);
    return {
      question: r`סכום שני מספרים חיוביים הוא $${n}$. מצא אותם, אם מכפלת האחד בריבוע השני מקסימלית.`,
      solution: [
        r`נסמן ב-$x$ את המספר שמעלים בריבוע: $P(x)=x^2(${n}-x)=${n}x^2-x^3$, $0<x<${n}$.`,
        r`$P'(x)=${2 * n}x-3x^2=3x(${2 * k}-x)$, ומתאפסת בתחום ב-$x=${2 * k}$.`,
        r`הנגזרת חיובית לפני $${2 * k}$ ושלילית אחריו, ולכן זה מקסימום.`,
        r`**תשובה:** $${2 * k}$ ו-$${k}$. המכפלה $${4 * k ** 3}$.`,
      ],
      check: () => ({ [`ב-$x=${2 * k}$`]: extreme(P, 2 * k) === 1, [`המכפלה $${4 * k ** 3}$`]: P(2 * k) === 4 * k ** 3 }),
    };
  },
  "calc.optimization/box": (d) => {
    const x = d.int(1, 7);
    const a = 6 * x;
    const V = (t: number) => t * (a - 2 * t) ** 2;
    return {
      question: r`מגזרים ריבועים שווים מפינות של לוח ריבועי שצלעו $${a}$ ס״מ, ומקפלים לתיבה פתוחה. מה צריכה להיות צלע הריבוע שגוזרים כדי שהנפח יהיה מקסימלי, ומהו הנפח?`,
      solution: [
        r`נסמן ב-$x$ את צלע הריבוע, $0<x<${a / 2}$. $V(x)=x(${a}-2x)^2$.`,
        r`$V'(x)=(${a}-2x)^2-4x(${a}-2x)=(${a}-2x)(${a}-6x)$.`,
        r`בתחום הנגזרת מתאפסת רק ב-$x=${x}$, חיובית לפניו ושלילית אחריו.`,
        r`**תשובה:** $x=${x}$ ס״מ, והנפח $V=${x}\cdot${4 * x}^2=${16 * x ** 3}$ סמ״ק.`,
      ],
      check: () => ({ [`ב-$x=${x}$`]: extreme(V, x) === 1, [`V=${x}\\cdot${4 * x}^2=${16 * x ** 3}`]: V(x) }),
    };
  },
  "calc.optimization/under-parabola": (d) => {
    const a = d.int(1, 6);
    const c = 3 * a * a;
    const S = (x: number) => 2 * x * (c - x * x);
    return {
      question: r`מלבן חסום בין הפרבולה $y=${c}-x^2$ לציר $x$, כך ששני קדקודיו על ציר $x$ ושניים על הפרבולה. מצא את השטח המקסימלי שלו.`,
      solution: [
        r`נסמן ב-$x$ את שיעור הקדקוד הימני, $0<x<\sqrt{${c}}$. הרוחב $2x$ והגובה $${c}-x^2$.`,
        r`$S(x)=${2 * c}x-2x^3$, $S'(x)=${2 * c}-6x^2$.`,
        r`$S'(x)=0$ ב-$x=${a}$. הנגזרת חיובית לפניו ושלילית אחריו.`,
        r`**תשובה:** השטח המקסימלי $S(${a})=${2 * c * a}-${2 * a ** 3}=${4 * a ** 3}$.`,
      ],
      check: () => ({ [`ב-$x=${a}$`]: extreme(S, a) === 1, [`-${2 * a ** 3}=${4 * a ** 3}`]: S(a) }),
    };
  },
  "calc.integral/definite": (d) => {
    const [a, b, c, p, q] = [d.int(1, 3), d.signed(4), d.signed(6), d.int(-1, 2), d.int(1, 4)];
    if (p >= q) return null;
    const F = (x: number) => a * x ** 3 + b * x * x + c * x;
    const at = (x: number) => `${a * x ** 3}${plus(b * x * x)}${plus(c * x)}`;
    return {
      question: r`חשב: $\int_{${p}}^{${q}}(${poly([3 * a, 2 * b, c])})\,dx$.`,
      solution: [
        r`פונקציה קדומה: $F(x)=${poly([a, b, c, 0])}$.`,
        p ? r`$F(${q})-F(${p})=(${at(q)})-(${at(p)})$.` : r`$F(${q})-F(0)=(${at(q)})-0$.`,
        r`**תשובה:** $${F(q) - F(p)}$.`,
      ],
      check: () => ({ [`**תשובה:** $${F(q) - F(p)}$`]: near(integral((x) => 3 * a * x * x + 2 * b * x + c, p, q), F(q) - F(p)) }),
    };
  },
  "calc.integral/find-function": (d) => {
    const [a, b, x, c] = [d.int(1, 4), d.signed(6), d.pick([1, -1, 2]), d.signed(8)];
    const y = a * x ** 3 + b * x + c;
    return {
      question: r`נתון $f'(x)=${poly([3 * a, 0, b])}$, והגרף של $f$ עובר בנקודה $${pt(x, y)}$. מצא את $f(x)$.`,
      solution: [
        r`$f(x)=${poly([a, 0, b, 0])}+C$.`,
        r`$f(${x})=${a * x ** 3}${plus(b * x)}+C=${y}$, ולכן $C=${c}$.`,
        r`**תשובה:** $f(x)=${poly([a, 0, b, c])}$.`,
      ],
      check: () => ({ [`f(x)=${poly([a, 0, b, c])}`]: (t) => y + integral((u) => 3 * a * u * u + b, x, t) }),
    };
  },
  "calc.integral/area-parabola": (d) => {
    const [a, up] = [d.int(2, 9), d.int(0, 1)];
    const [f, turned] = [up ? `x^2-${a}x` : `${a}x-x^2`, `${a}x-x^2`];
    return {
      question: r`מצא את השטח הכלוא בין הפרבולה $y=${f}$ לציר $x$.`,
      solution: [
        r`חיתוך עם ציר $x$: ${up ? `$x(x-${a})=0$` : `$x(${a}-x)=0$`}, כלומר $x=0$ ו-$x=${a}$.`,
        r`בקטע הזה הפרבולה ${up ? "מתחת לציר" : "מעל הציר"}, ולכן השטח הוא $\int_0^${a}(${turned})\,dx$.`,
        r`$\left[${terms([[[a, 2], "x^2"]])}-\frac{x^3}{3}\right]_0^${a}=${frac(a ** 3, 2)}-${frac(a ** 3, 3)}$.`,
        r`**תשובה:** $${frac(a ** 3, 6)}$.`,
      ],
      check: () => ({ [frac(a ** 3, 6)]: integral((x) => Math.abs(x * x - a * x), 0, a) }),
    };
  },
  "calc.integral/between": (d) => {
    const [p, q] = [d.int(-4, 0), d.int(1, 5)];
    const [m, n] = [p + q, -p * q];
    if (!m && !n) return null;
    const line = poly([m, n]);
    const F = terms([[[m, 2], "x^2"], [n, "x"], [[-1, 3], "x^3"]]);
    const at = (x: number) => terms([[[m * x * x, 2], ""], [n * x, ""], [[-(x ** 3), 3], ""]]);
    return {
      question: r`מצא את השטח הכלוא בין הפרבולה $y=x^2$ לישר $y=${line}$.`,
      solution: [
        r`חיתוך: $${poly([1, -m, -n])}=0$, ולכן $x=${p}$ ו-$x=${q}$.`,
        r`בין הנקודות הישר למעלה: $S=\int_{${p}}^{${q}}(${line}-x^2)\,dx$.`,
        r`$\left[${F}\right]_{${p}}^{${q}}=\left(${at(q)}\right)-\left(${at(p)}\right)$.`,
        r`**תשובה:** $S=${frac((q - p) ** 3, 6)}$.`,
      ],
      check: () => ({ [`S=${frac((q - p) ** 3, 6)}`]: integral((x) => Math.abs(m * x + n - x * x), p, q) }),
    };
  },
  "calc.volume/line": (d) => {
    const [m, a] = [d.int(1, 5), d.int(1, 6)];
    const V = frac(m * m * a ** 3, 3);
    const f = m === 1 ? "x" : `${m}x`;
    return {
      question: r`השטח שבין הישר $y=${f}$, ציר $x$ והישר $x=${a}$ מסתובב סביב ציר $x$. מצא את נפח הגוף.`,
      solution: [
        r`$V=\pi\int_0^${a}${m === 1 ? "x^2" : `(${f})^2`}\,dx=\pi\left[${terms([[[m * m, 3], "x^3"]])}\right]_0^${a}$.`,
        r`**תשובה:** $V=${V === "1" ? "" : V}\pi$. בדיקה: זה חרוט עם רדיוס $${m * a}$ וגובה $${a}$, ונפחו $\frac{\pi\cdot${(m * a) ** 2}\cdot${a}}{3}$.`,
      ],
      check: () => ({ [`V=${V === "1" ? "" : V}\\pi`]: Math.PI * integral((x) => (m * x) ** 2, 0, a) }),
    };
  },
  "calc.volume/root": (d) => {
    const [k, a] = [d.int(1, 5), d.int(2, 8)];
    const f = k === 1 ? "x" : `${k}x`;
    const V = frac(k * a * a, 2);
    return {
      question: r`השטח שבין גרף הפונקציה $y=\sqrt{${f}}$, ציר $x$ והישר $x=${a}$ מסתובב סביב ציר $x$. מצא את הנפח.`,
      solution: [
        r`$V=\pi\int_0^${a}(\sqrt{${f}})^2\,dx=\pi\int_0^${a}${f}\,dx$.`,
        r`**תשובה:** $V=\pi\cdot\frac{${k * a * a}}2=${V}\pi$.`,
      ],
      check: () => ({ [`=${V}\\pi`]: Math.PI * integral((x) => k * x, 0, a) }),
    };
  },
  "calc.volume/find-a": (d) => {
    const [a, q] = [d.int(2, 9), d.int(2, 6)];
    const v = (a * a * (q - 1)) / q;
    if (!whole(v)) return null;
    const c = frac(q - 1, q);
    return {
      question: r`השטח שבין גרף הפונקציה $y=\frac{a}{x}$ ($a>0$), ציר $x$ והישרים $x=1$, $x=${q}$ מסתובב סביב ציר $x$, והנפח המתקבל הוא $${v}\pi$. מצא את $a$.`,
      solution: [
        r`$V=\pi\int_1^${q}\frac{a^2}{x^2}\,dx=\pi a^2\left[-\frac1x\right]_1^${q}=${c}\pi a^2$.`,
        r`$${c}\pi a^2=${v}\pi$, ולכן $a^2=${a * a}$.`,
        r`**תשובה:** $a=${a}$.`,
      ],
      check: () => ({ [`a=${a}`]: root((t) => integral((x) => (t / x) ** 2, 1, q) - v, 0.1, 50) }),
    };
  },
  "calc.volume/between": (d) => {
    const k = d.int(2, 9);
    const V = [2 * k ** 5, 15] as const;
    return {
      question: r`השטח הכלוא בין הגרפים $y=${k}x$ ו-$y=x^2$ מסתובב סביב ציר $x$. מצא את הנפח.`,
      solution: [
        r`הגרפים נחתכים ב-$x=0$ וב-$x=${k}$, וביניהם הישר למעלה.`,
        r`מחסרים נפחים: $V=\pi\int_0^${k}\left(${k * k}x^2-x^4\right)dx$. לא מעלים בריבוע את ההפרש $${k}x-x^2$.`,
        r`**תשובה:** $V=\pi\left(${frac(k ** 5, 3)}-${frac(k ** 5, 5)}\right)=${frac(...V)}\pi$.`,
      ],
      check: () => ({ [`=${frac(...V)}\\pi`]: Math.PI * integral((x) => (k * x) ** 2 - x ** 4, 0, k), [`$x=0$ וב-$x=${k}$`]: same((x) => k * x > x * x, (x) => 0 < x && x < k) }),
    };
  },
} satisfies Makers as Makers;

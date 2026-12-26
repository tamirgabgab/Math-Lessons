import { near, root, roots, same } from "../checks/num";
import { frac, gcd, minus, plus, poly, r, terms, whole, wrap, type Makers } from "./make";

/** The numbers of a list, one after the other: \pm1. */
const inside = (list: number[], v: number) => list.some((x) => near(x, v, 1e-4));

export default {
  "alg.basics/expand": (d) => {
    const [a, b, c] = [d.int(2, 5), d.signed(6), d.int(1, 6)];
    if (Math.abs(b) === c || gcd(a, b) > 1) return null;
    const answer = poly([2 * a * b, b * b + c * c]);
    return {
      question: r`פשט: $(${poly([a, b])})^2-(${poly([a, c])})(${poly([a, -c])})$.`,
      solution: [
        r`פותחים לפי נוסחאות הכפל: $(${poly([a, b])})^2=${poly([a * a, 2 * a * b, b * b])}$, ו-$(${poly([a, c])})(${poly([a, -c])})=${poly([a * a, 0, -c * c])}$.`,
        r`מחסרים, והמינוס הופך את הסימנים: $${poly([a * a, 2 * a * b, b * b])}${terms([[-a * a, "x^2"], [c * c, ""]])}$.`,
        r`**תשובה:** $${answer}$.`,
      ],
      check: () => ({ [answer]: (x) => (a * x + b) ** 2 - (a * x + c) * (a * x - c) }),
    };
  },
  "alg.basics/factor": (d) => {
    const [k, m, p, q] = [d.int(2, 6), d.int(2, 6), d.signed(9), d.signed(9)];
    if (p === q || p + q === 0) return null;
    const [first, second] = [poly([k, 0, -k * m * m]), poly([1, -p - q, p * q])];
    const [a, b] = [`${k}(x^2-${m * m})=${k}(x-${m})(x+${m})`, `${second}=${minus(p)}${minus(q)}`];
    return {
      question: `פרק לגורמים:\n- $${first}$\n- $${second}$`,
      solution: [
        r`מוציאים גורם משותף ואז הפרש ריבועים: $${first}=${a}$.`,
        r`מחפשים שני מספרים שמכפלתם $${p * q}$ וסכומם $${-p - q}$: אלה $${-p}$ ו-$${-q}$.`,
        r`**תשובה:** $${k}(x-${m})(x+${m})$, ו-$${b}$.`,
      ],
      check: () => ({ [a]: (x) => k * x * x - k * m * m, [b]: (x) => x * x - (p + q) * x + p * q }),
    };
  },
  "alg.basics/reduce": (d) => {
    const [a, b] = [d.signed(6), d.signed(6)];
    if (Math.abs(a) === Math.abs(b)) return null;
    const [top, bottom] = [poly([1, 0, -a * a]), poly([1, -a - b, a * b])];
    const answer = r`\frac{${poly([1, a])}}{${poly([1, -b])}}`;
    return {
      question: r`צמצם את השבר $\frac{${top}}{${bottom}}$, וכתוב לאילו ערכי $x$ הוא מוגדר.`,
      solution: [
        r`מפרקים: $${top}=${minus(a)}${minus(-a)}$, ו-$${bottom}=${minus(b)}${minus(a)}$.`,
        r`המכנה לא מתאפס, ולכן $x\neq${b}$ וגם $x\neq${a}$.`,
        r`מצמצמים ב-$${poly([1, -a])}$, שאינו אפס בתחום.`,
        r`**תשובה:** $${answer}$, עבור $x\neq${b},${a}$. הערך $x=${a}$ נשאר מחוץ לתחום גם אחרי הצמצום.`,
      ],
      check: () => ({ [answer]: (x) => (x * x - a * a) / (x * x - (a + b) * x + a * b), [`x\\neq${b},${a}`]: [a, b].every((x) => x * x - (a + b) * x + a * b === 0) }),
    };
  },
  "alg.basics/common-denominator": (d) => {
    const [a, k] = [d.int(1, 6), d.int(2, 7)];
    const answer = r`\frac{${k}}{x+${a}}`;
    return {
      question: r`פשט: $\frac{${k}}{x-${a}}-\frac{${2 * a * k}}{x^2-${a * a}}$.`,
      solution: [
        r`$x^2-${a * a}=(x-${a})(x+${a})$, ולכן זה המכנה המשותף. התחום: $x\neq\pm${a}$.`,
        r`$$\frac{${k}(x+${a})-${2 * a * k}}{(x-${a})(x+${a})}=\frac{${poly([k, -k * a])}}{(x-${a})(x+${a})}=\frac{${k}(x-${a})}{(x-${a})(x+${a})}$$`,
        r`**תשובה:** $${answer}$, עבור $x\neq\pm${a}$.`,
      ],
      check: () => ({ [answer]: (x) => k / (x - a) - (2 * a * k) / (x * x - a * a) }),
    };
  },
  "alg.equations/quadratic": (d) => {
    const [a, x1, p] = [d.int(2, 4), d.signed(5), d.signed(7)];
    if (gcd(a, p) > 1) return null;
    const [b, c, s] = [-(a * x1 + p), p * x1, Math.abs(a * x1 - p)];
    if (!b) return null;
    const [big, small] = [frac(-b + s, 2 * a), frac(-b - s, 2 * a)];
    return {
      question: r`פתור: $${poly([a, b, c])}=0$.`,
      solution: [
        r`$\Delta=${b < 0 ? `(${b})` : b}^2-4\cdot${a}\cdot${wrap(c)}=${b * b - 4 * a * c}$.`,
        r`$$x_{1,2}=\frac{${-b}\pm${s}}{${2 * a}}$$`,
        r`**תשובה:** $x_1=${big}$, $x_2=${small}$.`,
      ],
      check: () => {
        const at = roots((x) => a * x * x + b * x + c);
        return { [`x_1=${big}`]: Math.max(...at), [`x_2=${small}`]: Math.min(...at) };
      },
    };
  },
  "alg.equations/linear-system": (d) => {
    const [a, b, k, y] = [d.int(2, 6), d.int(2, 6), d.signed(5), d.signed(6)];
    const x = y + k;
    const c = a * x + b * y;
    if (!x || !c) return null;
    return {
      question: r`פתור את המערכת: $$\begin{cases}${a}x+${b}y=${c}\\x-y=${k}\end{cases}$$`,
      solution: [
        r`מהמשוואה השנייה: $x=y${plus(k)}$.`,
        r`מציבים בראשונה: $${a}(y${plus(k)})+${b}y=${c}$, כלומר $${a + b}y=${(a + b) * y}$ ו-$y=${y}$.`,
        r`**תשובה:** $x=${x}$, $y=${y}$.`,
      ],
      check: () => ({ [`x=${x}`]: (-c - b * k) / (-a - b), [`y=${y}`]: (a * k - c) / (-a - b) }),
    };
  },
  "alg.equations/fractions": (d) => {
    const [a, b] = [d.int(1, 5), d.int(1, 6)];
    const x = -2 * a - b;
    return {
      question: r`פתור: $\frac{x}{x-${a}}+\frac{${b}}{x+${a}}=\frac{${2 * a * a}}{x^2-${a * a}}$.`,
      solution: [
        r`תחום: $x\neq\pm${a}$. המכנה המשותף הוא $(x-${a})(x+${a})$.`,
        r`כופלים בו: $x(x+${a})${b === 1 ? "+" : `+${b}`}(x-${a})=${2 * a * a}$.`,
        r`מסדרים: $${poly([1, a + b, -a * b - 2 * a * a])}=0$, ולכן $x=${a}$ או $x=${x}$.`,
        r`$x=${a}$ מאפס מכנה, ולכן נפסל.`,
        r`**תשובה:** $x=${x}$.`,
      ],
      check: () => ({ [`x=${x}`]: root((t) => t / (t - a) + b / (t + a) - (2 * a * a) / (t * t - a * a), -40, -a - 0.01) }),
    };
  },
  "alg.equations/biquadratic": (d) => {
    const [p, q] = [d.int(1, 5), d.int(2, 6)];
    if (p >= q) return null;
    const [s, m] = [p * p + q * q, p * p * q * q];
    return {
      question: r`פתור: $x^4-${s}x^2+${m}=0$.`,
      solution: [
        r`מציבים $t=x^2$, כאשר $t\ge0$: $t^2-${s}t+${m}=0$.`,
        r`מכאן $t=${p * p}$ או $t=${q * q}$, ושניהם מתאימים.`,
        r`$x^2=${p * p}$ נותן $x=\pm${p}$, ו-$x^2=${q * q}$ נותן $x=\pm${q}$.`,
        r`**תשובה:** $x=\pm${p}$ או $x=\pm${q}$.`,
      ],
      check: () => {
        const at = roots((x) => x ** 4 - s * x * x + m);
        return { [`x=\\pm${p}$ או $x=\\pm${q}`]: at.length === 4 && [p, -p, q, -q].every((x) => inside(at, x)) };
      },
    };
  },
  "alg.equations/irrational": (d) => {
    const [x, s] = [d.int(2, 9), d.int(1, 6)];
    if (x <= s) return null;
    const [a, b] = [x - s, x * s];
    return {
      question: r`פתור: $\sqrt{${poly([a, b])}}=x$.`,
      solution: [
        r`אגף שמאל לא שלילי, ולכן גם $x\ge0$.`,
        r`מעלים בריבוע: $${poly([a, b])}=x^2$, כלומר $${poly([1, -a, -b])}=0$.`,
        r`הפתרונות הם $x=${x}$ ו-$x=${-s}$. השני לא מקיים $x\ge0$, ולכן נפסל.`,
        r`בדיקה: $\sqrt{${a === 1 ? x : r`${a}\cdot${x}`}+${b}}=\sqrt{${x * x}}=${x}$.`,
        r`**תשובה:** $x=${x}$.`,
      ],
      check: () => ({ [`x=${x}`]: root((t) => Math.sqrt(a * t + b) - t, 0, 100) }),
    };
  },
  "alg.equations/circle-line": (d) => {
    const [x, y] = [d.signed(7), d.int(1, 8)];
    if (x >= y || x + y === 0) return null;
    const [s, k] = [x + y, x * x + y * y];
    return {
      question: r`פתור את המערכת: $$\begin{cases}x^2+y^2=${k}\\x+y=${s}\end{cases}$$`,
      solution: [
        r`מהמשוואה השנייה: $y=${s}-x$.`,
        r`מציבים: $x^2+(${s}-x)^2=${k}$, כלומר $${poly([2, -2 * s, 2 * x * y])}=0$.`,
        r`מחלקים ב-$2$: $${poly([1, -s, x * y])}=0$, ולכן $x=${x}$ או $x=${y}$.`,
        r`**תשובה:** $(${x},${y})$ ו-$(${y},${x})$.`,
      ],
      check: () => {
        const at = roots((t) => t * t + (s - t) ** 2 - k);
        return { [`x=${x}$ או $x=${y}`]: at.length === 2 && inside(at, x) && inside(at, y), [`$(${x},${y})$ ו-$(${y},${x})$`]: near(s - at[0], at[1], 1e-4) };
      },
    };
  },
  "alg.equations/parameter": (d) => {
    const [[p, q], turn] = [d.pick([[4, 1], [9, 1], [9, 4], [8, 2], [12, 3], [16, 1]]), d.pick([1, -1])];
    const [m1, m2, k] = [turn * p, -turn * q, Math.sqrt(p * q)];
    const c = m1 + m2;
    return {
      question: r`לאילו ערכי $m$ יש למשוואה $mx^2-${2 * k}x+m${plus(-c)}=0$ פתרון אחד בלבד?`,
      solution: [
        r`**מקרה מיוחד:** אם $m=0$ המשוואה היא $${poly([-2 * k, -c])}=0$, ויש לה פתרון אחד. לכן $m=0$ מתאים.`,
        r`אם $m\neq0$ המשוואה ריבועית, ויש לה פתרון אחד כאשר $\Delta=0$: $${4 * k * k}-4m(m${plus(-c)})=0$.`,
        r`מחלקים ב-$-4$: $${poly([1, -c, -k * k], "m")}=0$, ולכן $m=${m1}$ או $m=${m2}$.`,
        r`**תשובה:** $m=0$, $m=${m1}$ או $m=${m2}$.`,
      ],
      check: () => ({ [`$m=0$, $m=${m1}$ או $m=${m2}$`]: roots((m) => 4 * k * k - 4 * m * (m - c)).every((m) => near(m, m1, 1e-4) || near(m, m2, 1e-4)) && roots((x) => -2 * k * x - c).length === 1 }),
    };
  },
  "alg.inequalities/linear": (d) => {
    const [a, b, x, sign] = [d.int(2, 7), d.int(1, 9), d.signed(5), d.pick([r`\ge`, r`\le`, ">", "<"])];
    const c = b - a * x;
    const turned = ({ [r`\ge`]: r`\le`, [r`\le`]: r`\ge`, ">": "<", "<": ">" } as Record<string, string>)[sign];
    if (!c) return null;
    const holds = (s: string, u: number, v: number) => (s === ">" ? u > v : s === "<" ? u < v : s === r`\ge` ? u >= v : u <= v);
    return {
      question: r`פתור: $${b}-${a}x${sign}${sign.length > 1 ? " " : ""}${c}$.`,
      solution: [
        r`מעבירים את $${b}$: $-${a}x${sign} ${c - b}$.`,
        r`מחלקים במספר שלילי, ולכן סימן אי-השוויון מתהפך.`,
        r`**תשובה:** $x${turned} ${x}$.`,
      ],
      check: () => ({ [`$x${turned} ${x}$`]: same((t) => holds(sign, b - a * t, c), (t) => holds(turned, t, x)) }),
    };
  },
  "alg.inequalities/quadratic": (d) => {
    const [p, q, out] = [d.signed(6), d.signed(8), d.int(0, 1)];
    if (p >= q || p + q === 0) return null;
    const f = poly([1, -p - q, p * q]);
    const answer = out ? `$x<${p}$ או $x>${q}$` : `$${p}<x<${q}$`;
    return {
      question: r`פתור: $${f}${out ? ">" : "<"}0$.`,
      solution: [
        r`השורשים: $${f}=${minus(p)}${minus(q)}$, כלומר $x=${p}$ ו-$x=${q}$.`,
        out ? r`הפרבולה מחייכת, ולכן היא חיובית מחוץ לשורשים.` : r`הפרבולה מחייכת, ולכן היא שלילית בין השורשים.`,
        r`**תשובה:** ${answer}.`,
      ],
      check: () => ({ [answer]: same((x) => (x * x - (p + q) * x + p * q) * (out ? -1 : 1) < 0, (x) => (out ? x < p || x > q : p < x && x < q)) }),
    };
  },
  "alg.inequalities/rational": (d) => {
    const [a, b, up] = [d.signed(6), d.signed(6), d.int(0, 1)];
    if (a === b) return null;
    const [lo, hi] = [Math.min(a, b), Math.max(a, b)];
    // the zero of the numerator belongs to the answer, the zero of the denominator never does
    const [le, ge] = [(v: number) => (v === a ? r`\le` : "<"), (v: number) => (v === a ? r`\ge` : ">")];
    const gap = (s: string) => (s.length > 1 ? " " : "");
    const answer = up ? `$x${le(lo)}${gap(le(lo))}${lo}$ או $x${ge(hi)}${gap(ge(hi))}${hi}$` : `$${lo}${le(lo)}${gap(le(lo))}x${le(hi)}${gap(le(hi))}${hi}$`;
    return {
      question: r`פתור: $\frac{${poly([1, -a])}}{${poly([1, -b])}}${up ? r`\ge` : r`\le`}0$.`,
      solution: [
        r`תחום: $x\neq${b}$. למנה ולמכפלה של אותם ביטויים יש אותו סימן, ולכן פותרים $${minus(a)}${minus(b)}${up ? r`\ge` : r`\le`}0$ עם $x\neq${b}$.`,
        r`הפרבולה מחייכת ושורשיה $${lo}$ ו-$${hi}$, ולכן היא ${up ? "אי-שלילית מחוץ לשורשים" : "אי-חיובית בין השורשים"}.`,
        r`**תשובה:** ${answer}.`,
      ],
      check: () => ({
        [answer]: same((x) => x !== b && (up ? (x - a) / (x - b) >= 0 : (x - a) / (x - b) <= 0), (x) => (up ? x < lo || x > hi || x === a : (x > lo && x < hi) || x === a)),
      }),
    };
  },
  "alg.inequalities/both": (d) => {
    const [a, b] = [d.int(1, 5), d.int(2, 9)];
    if (a >= b) return null;
    const answer = `${a}<x\\le ${b}`;
    return {
      question: r`לאילו ערכי $x$ מתקיימים שני אי-השוויונות: $x^2-${a * a}>0$ וגם $x^2-${b}x\le0$?`,
      solution: [
        r`הראשון: $x<-${a}$ או $x>${a}$.`,
        r`השני: $x(x-${b})\le0$, כלומר $0\le x\le ${b}$.`,
        r`״וגם״ פירושו החיתוך של שני התחומים.`,
        r`**תשובה:** $${answer}$.`,
      ],
      check: () => ({ [answer]: same((x) => x * x - a * a > 0 && x * x - b * x <= 0, (x) => a < x && x <= b) }),
    };
  },
  "alg.inequalities/absolute": (d) => {
    const [p, q] = [d.int(1, 6), d.int(3, 8)];
    if (p >= q || (p + q) % 2) return null;
    const [m, k] = [(p * p + q * q) / 2, (q * q - p * p) / 2];
    const answer = `$-${q}<x<-${p}$ או $${p}<x<${q}$`;
    return {
      question: r`פתור: $|x^2-${m}|<${k}$.`,
      solution: [
        r`אי-השוויון שקול ל-$-${k}<x^2-${m}<${k}$, כלומר $${p * p}<x^2<${q * q}$.`,
        r`$x^2>${p * p}$ נותן $x<-${p}$ או $x>${p}$, ו-$x^2<${q * q}$ נותן $-${q}<x<${q}$.`,
        r`לוקחים את החיתוך.`,
        r`**תשובה:** ${answer}.`,
      ],
      check: () => ({ [answer]: same((x) => Math.abs(x * x - m) < k, (x) => (-q < x && x < -p) || (p < x && x < q)) }),
    };
  },
  "word.motion/toward": (d) => {
    const [u, v] = [d.int(5, 11) * 10, d.int(4, 9) * 10];
    const [t, said] = d.pick([[1.5, "שעה וחצי"], [2, "שעתיים"], [2.5, "שעתיים וחצי"], [3, "שלוש שעות"]] as const);
    if (u <= v) return null;
    const far = (u + v) * t;
    return {
      question: r`המרחק בין שתי ערים הוא $${far}$ ק״מ. מכונית יוצאת מעיר א׳ לעיר ב׳ במהירות $${u}$ קמ״ש, ובאותו רגע יוצאת משאית מעיר ב׳ לעיר א׳ במהירות $${v}$ קמ״ש. כעבור כמה זמן ייפגשו, ובאיזה מרחק מעיר א׳?`,
      solution: [
        r`נסמן ב-$t$ את הזמן עד הפגישה, בשעות. יחד הם עוברים את כל המרחק: $${u}t+${v}t=${far}$.`,
        r`$${u + v}t=${far}$, ולכן $t=${t}$.`,
        r`המכונית עברה $${u}\cdot${t}=${u * t}$ ק״מ.`,
        r`**תשובה:** כעבור ${said}, במרחק $${u * t}$ ק״מ מעיר א׳.`,
      ],
      check: () => { const at = root((x) => u * x - (far - v * x), 0, 50); return { [`t=${t}`]: at, [`${u}\\cdot${t}=${u * t}`]: far - v * at }; },
    };
  },
  "word.motion/catch-up": (d) => {
    const [v, h, w] = [d.int(6, 12) * 2, d.pick([2, 3]), d.int(16, 40) * 2];
    const t = (v * h) / (w - v);
    if (w <= v || !whole(t) || t > 3) return null;
    return {
      question: r`רוכב אופניים יצא לדרך במהירות $${v}$ קמ״ש. ${h === 2 ? "שעתיים" : "שלוש שעות"} אחריו יצא מאותו מקום רוכב אופנוע במהירות $${w}$ קמ״ש באותו כיוון. באיזה מרחק מנקודת המוצא ישיג אותו?`,
      solution: [
        r`נסמן ב-$t$ את זמן הנסיעה של האופנוע. רוכב האופניים נסע $t+${h}$ שעות.`,
        r`ברגע ההשגה הדרכים שוות: $${v}(t+${h})=${w}t$.`,
        r`$${v * h}=${w - v}t$, ולכן $t=${t}$.`,
        r`**תשובה:** במרחק $${w}\cdot${t}=${w * t}$ ק״מ.`,
      ],
      check: () => { const at = root((x) => v * (x + h) - w * x, 0, 50); return { [`t=${t}`]: at, [`${w}\\cdot${t}=${w * t}`]: v * (at + h) }; },
    };
  },
  "word.motion/river": (d) => {
    const [v, u, s] = [d.int(6, 20), d.int(2, 5), d.int(6, 40) * 4];
    const t = (2 * s * v) / (v * v - u * u);
    if (u * 2 >= v || !whole(t) || t < 3 || t > 12) return null;
    return {
      question: r`סירה שמהירותה במים עומדים $${v}$ קמ״ש שטה $${s}$ ק״מ במורד נהר וחזרה באותה דרך. ההפלגה כולה נמשכה $${t}$ שעות. מהי מהירות הזרם?`,
      solution: [
        r`נסמן ב-$u$ את מהירות הזרם, $0<u<${v}$. במורד המהירות היא $${v}+u$, ובמעלה $${v}-u$.`,
        r`$$\frac{${s}}{${v}+u}+\frac{${s}}{${v}-u}=${t}$$`,
        r`מכנה משותף: $\frac{${2 * s * v}}{${v * v}-u^2}=${t}$, ולכן $${v * v}-u^2=${v * v - u * u}$.`,
        r`$u^2=${u * u}$, ומכאן $u=${u}$.`,
        r`**תשובה:** $${u}$ קמ״ש.`,
      ],
      check: () => ({ [`u=${u}`]: root((x) => s / (v + x) + s / (v - x) - t, 0.01, v - 0.01) }),
    };
  },
  "word.work/pipes": (d) => {
    const [a, b] = d.pick([[12, 4], [10, 15], [20, 5], [6, 12], [20, 30], [12, 24], [8, 24], [30, 6], [9, 18], [15, 30]]);
    const t = (a * b) / (a + b);
    return {
      question: r`צינור אחד ממלא ברכה ב-$${a}$ שעות, וצינור שני ממלא אותה ב-$${b}$ שעות. כמה זמן יידרש לשני הצינורות יחד?`,
      solution: [
        r`ההספקים, בברכה לשעה: $\frac1{${a}}$ ו-$\frac1{${b}}$.`,
        r`ההספק המשותף: $\frac1{${a}}+\frac1{${b}}=\frac{1}{${t}}$.`,
        r`**תשובה:** $1:\frac{1}{${t}}=${t}$ שעות.`,
      ],
      check: () => ({ [`1:\\frac{1}{${t}}=${t}`]: root((x) => x / a + x / b - 1, 0, 100) }),
    };
  },
  "word.work/machines": (d) => {
    const [n, a, b, t] = [d.int(4, 12) * 30, d.int(3, 12), d.int(3, 12), d.int(4, 9)];
    if (a === b || n % a || n % b) return null;
    const [p, q] = [n / a, n / b];
    return {
      question: r`מכונה א׳ מייצרת $${n}$ חלקים ב-$${a}$ שעות, ומכונה ב׳ מייצרת $${n}$ חלקים ב-$${b}$ שעות. כמה חלקים ייצרו שתיהן יחד ב-$${t}$ שעות?`,
      solution: [
        r`ההספקים: $\frac{${n}}{${a}}=${p}$ ו-$\frac{${n}}{${b}}=${q}$ חלקים לשעה.`,
        r`יחד: $${p + q}$ חלקים לשעה.`,
        r`**תשובה:** $${p + q}\cdot${t}=${(p + q) * t}$ חלקים.`,
      ],
      check: () => ({ [`${p + q}\\cdot${t}=${(p + q) * t}`]: n * (t / a + t / b) }),
    };
  },
  "word.work/two-workers": (d) => {
    const [x, y, t] = d.pick([[6, 12, 4], [4, 12, 3], [20, 30, 12], [12, 24, 8], [15, 30, 10], [5, 20, 4], [6, 30, 5], [8, 24, 6], [9, 18, 6], [14, 35, 10], [21, 28, 12]]);
    const k = y - x;
    return {
      question: r`שני פועלים מסיימים יחד עבודה ב-$${t}$ ימים. הראשון לבדו מסיים אותה ב-$${k}$ ימים פחות מהשני לבדו. בכמה ימים מסיים כל אחד מהם לבדו?`,
      solution: [
        r`נסמן ב-$x$ את מספר הימים של הראשון. לשני דרושים $x+${k}$ ימים.`,
        r`$$\frac1x+\frac1{x+${k}}=\frac1{${t}}$$`,
        r`כופלים ב-$${t}x(x+${k})$: $${t}(2x+${k})=x^2+${k}x$, כלומר $${poly([1, k - 2 * t, -k * t])}=0$.`,
        r`$x=${x}$ או $x=${(-k * t) / x}$. מספר ימים הוא חיובי.`,
        r`**תשובה:** $${x}$ ימים ו-$${y}$ ימים.`,
      ],
      check: () => { const at = root((v) => 1 / v + 1 / (v + k) - 1 / t, 0.1, 500); return { [`x=${x}`]: at, [`$${x}$ ימים ו-$${y}$ ימים`]: near(at + k, y, 1e-6) }; },
    };
  },
} satisfies Makers as Makers;

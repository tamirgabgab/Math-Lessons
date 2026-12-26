import { all, near, root, sum } from "../checks/num";
import { frac, plus, poly, r, terms, whole, wrap, type Makers } from "./make";

/** 3,7,11,\dots */
const listed = (list: number[]) => `${list.join(",")},\\dots`;

export default {
  "seq.arithmetic/term-and-sum": (d) => {
    const [a, k, n] = [d.signed(9), d.signed(6, 2), d.int(12, 30)];
    const last = a + (n - 1) * k;
    if (a + last === 0) return null;
    return {
      question: r`בסדרה חשבונית $a_1=${a}$ ו-$d=${k}$. מצא את $a_{${n}}$ ואת סכום $${n}$ האיברים הראשונים.`,
      solution: [
        r`$a_{${n}}=${a}+${n - 1}\cdot${wrap(k)}=${last}$.`,
        r`$S_{${n}}=\frac{${n}(${a}${plus(last)})}{2}=${(n * (a + last)) / 2}$.`,
        r`**תשובה:** $a_{${n}}=${last}$, והסכום הוא $${(n * (a + last)) / 2}$.`,
      ],
      check: () => ({ [`a_{${n}}=${last}`]: sum(n - 1, () => k) + a, [`{2}=${(n * (a + last)) / 2}`]: sum(n, (i) => a + (i - 1) * k) }),
    };
  },
  "seq.arithmetic/two-terms": (d) => {
    const [a, k, p, gap] = [d.signed(9), d.signed(6, 2), d.int(3, 6), d.int(3, 8)];
    const q = p + gap;
    const [u, v] = [a + (p - 1) * k, a + (q - 1) * k];
    return {
      question: r`בסדרה חשבונית $a_{${p}}=${u}$ ו-$a_{${q}}=${v}$. מצא את $a_1$ ואת $d$.`,
      solution: [
        r`בין $a_{${p}}$ ל-$a_{${q}}$ יש $${gap}$ הפרשים: $${gap}d=${v}-${wrap(u)}=${v - u}$, ולכן $d=${k}$.`,
        r`$a_1=a_{${p}}-${p - 1}d=${u}-${wrap((p - 1) * k)}=${a}$.`,
        r`**תשובה:** $a_1=${a}$ ו-$d=${k}$.`,
      ],
      check: () => ({ [`d=${k}`]: (v - u) / (q - p), [`=${a}`]: u - ((p - 1) * (v - u)) / (q - p) }),
    };
  },
  "seq.arithmetic/how-many": (d) => {
    const [e, c, n] = [d.int(1, 4), d.int(1, 6), d.int(8, 16)];
    const [a, k, s, root1] = [c + e, 2 * e, n * (e * n + c), 2 * e * n + c];
    return {
      question: r`כמה איברים מהסדרה $${listed([a, a + k, a + 2 * k])}$ צריך לחבר כדי שהסכום יהיה $${s}$?`,
      solution: [
        r`$a_1=${a}$ ו-$d=${k}$, ולכן $S_n=\frac{n\left(${2 * a}+${k}(n-1)\right)}{2}=n(${poly([e, c], "n")})$.`,
        r`$n(${poly([e, c], "n")})=${s}$, כלומר $${poly([e, c, -s], "n")}=0$.`,
        r`$\Delta=${c * c}+${4 * e * s}=${root1}^2$, ולכן $n=${n}$ או $n=${frac(-c - root1, 2 * e)}$. מספר איברים הוא טבעי.`,
        r`**תשובה:** $${n}$ איברים.`,
      ],
      check: () => ({ [`n=${n}`]: Array.from({ length: 60 }, (_, i) => i + 1).find((i) => sum(i, (j) => a + (j - 1) * k) === s) ?? -1 }),
    };
  },
  "seq.arithmetic/greatest-sum": (d) => {
    const [a, k] = [d.int(25, 70), d.int(3, 8)];
    if (a % k === 0) return null;
    const n = Math.floor((a + k) / k);
    const [last, s] = [a - (n - 1) * k, (n * (2 * a - (n - 1) * k)) / 2];
    const edge = ((a + k) / k).toFixed(2);
    if (edge.endsWith(".00")) return null;
    return {
      question: r`בסדרה חשבונית $a_1=${a}$ ו-$d=-${k}$. כמה איברים צריך לחבר כדי לקבל את הסכום הגדול ביותר, ומהו?`,
      solution: [
        r`הסכום גדל כל עוד מוסיפים איבר חיובי. $a_n=${a}-${k}(n-1)=${a + k}-${k}n$.`,
        r`$${a + k}-${k}n>0$ נותן $n<\frac{${a + k}}{${k}}\approx${edge}$, ולכן האיבר החיובי האחרון הוא $a_{${n}}=${last}$.`,
        r`$S_{${n}}=\frac{${n}(${a}+${last})}{2}=${s}$.`,
        r`**תשובה:** $${n}$ איברים, והסכום $${s}$.`,
      ],
      check: () => {
        const sums = Array.from({ length: 60 }, (_, i) => sum(i + 1, (j) => a - (j - 1) * k));
        const best = Math.max(...sums);
        return { [`{2}=${s}`]: best, [`$${n}$ איברים`]: sums.indexOf(best) + 1 === n, [`\\approx${edge}`]: (a + k) / k };
      },
    };
  },
  "seq.geometric/term-and-sum": (d) => {
    const [a, q, n] = [d.int(2, 7), d.pick([2, 3, -2]), d.int(5, 9)];
    if (q === 3 && n > 7) return null;
    const [last, s] = [a * q ** (n - 1), (a * (q ** n - 1)) / (q - 1)];
    return {
      question: r`בסדרה הנדסית $a_1=${a}$ ו-$q=${q}$. מצא את $a_${n}$ ואת סכום $${n}$ האיברים הראשונים.`,
      solution: [
        r`$a_${n}=${a}\cdot${wrap(q)}^${n - 1}=${last}$.`,
        r`$S_${n}=\frac{${a}(${wrap(q)}^${n}-1)}{${q}-1}=${s}$.`,
        r`**תשובה:** $${last}$ ו-$${s}$.`,
      ],
      check: () => ({ [`^${n - 1}=${last}`]: Array.from({ length: n - 1 }).reduce<number>((v) => v * q, a), [`-1}=${s}`]: sum(n, (i) => a * q ** (i - 1)) }),
    };
  },
  "seq.geometric/two-terms": (d) => {
    const [a, q, p] = [d.signed(6), d.pick([2, 3, -2, -3, 4]), d.int(2, 4)];
    const [u, v] = [a * q ** (p - 1), a * q ** (p + 2)];
    if (Math.abs(v) > 5000) return null;
    const by = p === 2 ? "q" : `q^${p - 1}`;
    return {
      question: r`בסדרה הנדסית $a_${p}=${u}$ ו-$a_${p + 3}=${v}$. מצא את $q$ ואת $a_1$.`,
      solution: [
        r`$\frac{a_${p + 3}}{a_${p}}=q^3=${v / u}$, ולכן $q=${q}$.`,
        r`$a_1=\frac{a_${p}}{${by}}=${a}$.`,
        r`**תשובה:** $q=${q}$ ו-$a_1=${a}$.`,
      ],
      check: () => ({ [`q=${q}`]: Math.cbrt(v / u), [`}=${a}`]: u / Math.cbrt(v / u) ** (p - 1) }),
    };
  },
  "seq.geometric/infinite": (d) => {
    const [m, k] = [d.int(2, 6), d.int(1, 12)];
    const a = k * (m - 1) * (m > 3 ? 1 : 2);
    const [s, sq] = [(a * m) / (m - 1), (a * a * m * m) / (m * m - 1)];
    if (a < 2 || !whole(sq)) return null;
    return {
      question: r`סכום סדרה הנדסית אינסופית הוא $${s}$, והאיבר הראשון שלה הוא $${a}$. מצא את $q$, ואת סכום הסדרה האינסופית של ריבועי האיברים.`,
      solution: [
        r`$\frac{${a}}{1-q}=${s}$, ולכן $1-q=${frac(a, s)}$ ו-$q=${frac(1, m)}$.`,
        r`גם סדרת הריבועים הנדסית: האיבר הראשון $${a * a}$ והמנה $q^2=${frac(1, m * m)}$.`,
        r`$$S=\frac{${a * a}}{1-${frac(1, m * m)}}=${sq}$$`,
        r`**תשובה:** $q=${frac(1, m)}$, וסכום הריבועים $${sq}$.`,
      ],
      check: () => { const q = root((x) => a / (1 - x) - s, 0, 0.99); return { [`q=${frac(1, m)}`]: q, [`}=${sq}`]: sum(300, (i) => (a * q ** (i - 1)) ** 2) }; },
    };
  },
  "seq.geometric/two-sums": (d) => {
    const [a, q] = [d.int(1, 7), d.pick([2, 3, 4, 5])];
    const one = a * (1 + q + q * q);
    const two = one * q ** 3;
    return {
      question: r`בסדרה הנדסית סכום שלושת האיברים הראשונים הוא $${one}$, וסכום שלושת האיברים שאחריהם הוא $${two}$. מצא את $q$ ואת $a_1$.`,
      solution: [
        r`כל איבר בשלישייה השנייה גדול פי $q^3$ מהאיבר המתאים בראשונה, ולכן $q^3=\frac{${two}}{${one}}=${q ** 3}$ ו-$q=${q}$.`,
        r`$a_1(1+${q}+${q * q})=${one}$, ולכן $a_1=${a}$.`,
        r`**תשובה:** $q=${q}$ ו-$a_1=${a}$.`,
      ],
      check: () => ({ [`q=${q}`]: root((x) => one * x ** 3 - two, 0, 20), [`a_1=${a}`]: one / sum(3, (i) => q ** (i - 1)) }),
    };
  },
  "seq.general/recursion": (d) => {
    const [a, p, c] = [d.int(1, 6), d.pick([2, 3]), d.signed(5)];
    const t = [a, 0, 0, 0];
    for (let i = 1; i < 4; i++) t[i] = p * t[i - 1] + c;
    const gaps = [t[1] - t[0], t[2] - t[1], t[3] - t[2]];
    if (!gaps[0] || t.some((x) => !x)) return null;
    const rule = (v: number | string) => `${p}${typeof v === "number" ? `\\cdot${wrap(v)}` : v}${plus(c)}`;
    return {
      question: r`נתונה הסדרה $a_1=${a}$, $a_{n+1}=${rule("a_n")}$. מצא את ארבעת האיברים הראשונים, וקבע אם הסדרה חשבונית, הנדסית או לא זו ולא זו.`,
      solution: [
        r`$a_2=${rule(t[0])}=${t[1]}$, $a_3=${rule(t[1])}=${t[2]}$, $a_4=${rule(t[2])}=${t[3]}$.`,
        r`ההפרשים $${gaps.join(",")}$ לא קבועים, וגם המנות $${frac(t[1], t[0])}$ ו-$${frac(t[2], t[1])}$ שונות.`,
        r`**תשובה:** $${t.join(",")}$. לא חשבונית ולא הנדסית.`,
      ],
      check: () => ({ [`a_4=${rule(t[2])}=${t[3]}`]: p * (p * (p * a + c) + c) + c, "לא חשבונית ולא הנדסית": gaps[0] !== gaps[1] && !near(t[1] / t[0], t[2] / t[1]) }),
    };
  },
  "seq.general/from-sum": (d) => {
    const [a, b] = [d.int(1, 4), d.signed(7)];
    if (!(a + b)) return null;
    const S = (x: string) => terms([[a, `${x}^2`], [b, x]]);
    const term = poly([2 * a, b - a], "n");
    return {
      question: r`סכום $n$ האיברים הראשונים בסדרה הוא $S_n=${S("n")}$. מצא נוסחה ל-$a_n$, והוכח שהסדרה חשבונית.`,
      solution: [
        r`$a_1=S_1=${a + b}$.`,
        r`עבור $n\ge2$: $a_n=S_n-S_{n-1}=${S("n")}-\left(${S("(n-1)")}\right)=${term}$.`,
        r`גם $a_1=${a + b}$ מתאים לנוסחה.`,
        r`$a_{n+1}-a_n=${terms([[2 * a, "(n+1)"], [b - a, ""]])}-(${term})=${2 * a}$, מספר קבוע.`,
        r`**תשובה:** $a_n=${term}$, סדרה חשבונית עם $d=${2 * a}$.`,
      ],
      check: () => ({ [`a_n=${term}`]: (n) => a * n * n + b * n - a * (n - 1) ** 2 - b * (n - 1), [`d=${2 * a}`]: all(1, 20, (n) => near(2 * a * n + b - a, a * n * n + b * n - a * (n - 1) ** 2 - b * (n - 1))) }),
    };
  },
  "seq.general/geometric-sum": (d) => {
    const [m, k] = [d.int(2, 6), d.int(1, 5)];
    const c = k * (m - 1);
    const [S, term] = [k === 1 ? `${m}^n-1` : `${k}(${m}^n-1)`, `${c === 1 ? "" : `${c}\\cdot`}${m}^{n-1}`];
    return {
      question: r`סכום $n$ האיברים הראשונים בסדרה הוא $S_n=${S}$. מצא נוסחה ל-$a_n$, וקבע איזו סדרה זו.`,
      solution: [
        r`$a_1=S_1=${c}$.`,
        r`עבור $n\ge2$: $a_n=S_n-S_{n-1}=${k === 1 ? "" : `${k}\\cdot`}${m}^{n-1}(${m}-1)=${term}$. גם $a_1=${c}$ מתאים.`,
        r`$\frac{a_{n+1}}{a_n}=${m}$ לכל $n$.`,
        r`**תשובה:** $a_n=${term}$, סדרה הנדסית עם $q=${m}$.`,
      ],
      check: () => ({ [`a_n=${term}`]: (n) => k * (m ** n - 1) - k * (m ** (n - 1) - 1) }),
    };
  },
  "seq.general/mixed": (d) => {
    const [k, m, n] = [d.int(2, 7), d.pick([2, 3]), d.int(5, 12)];
    if (m === 3 && n > 8) return null;
    const [one, two] = [(k * n * (n + 1)) / 2, (m * (m ** n - 1)) / (m - 1)];
    return {
      question: r`נתונה הסדרה $c_n=${k}n+${m}^n$. מצא את סכום $${n}$ האיברים הראשונים.`,
      solution: [
        r`מפרידים לשתי סדרות: $${listed([k, 2 * k, 3 * k])}$ חשבונית, ו-$${listed([m, m * m, m ** 3])}$ הנדסית.`,
        r`החשבונית: $\frac{${n}(${k}+${k * n})}{2}=${one}$.`,
        r`ההנדסית: $\frac{${m}(${m}^{${n}}-1)}{${m}-1}=${two}$.`,
        r`**תשובה:** $${one}+${two}=${one + two}$.`,
      ],
      check: () => ({ [`${one}+${two}=${one + two}`]: sum(n, (i) => k * i + m ** i) }),
    };
  },
  "seq.induction/odd-numbers": (d) => {
    const [e, c] = [d.int(1, 5), d.int(-3, 6)];
    if (e + c < 1) return null;
    const term = (n: string) => terms([[2 * e, n], [c - e, ""]]);
    const total = (n: string) => (c ? `${n}(${terms([[e, n], [c, ""]])})` : `${e === 1 ? "" : e}${n}^2`);
    const next = poly([2 * e, e + c], "k");
    const end = c ? `(k+1)(${terms([[e, "(k+1)"], [c, ""]])})`.replace("((k+1)+", "(k+1+").replace("((k+1)-", "(k+1-") : `${e === 1 ? "" : e}(k+1)^2`;
    const first = [e + c, 3 * e + c, 5 * e + c];
    return {
      question: r`הוכח באינדוקציה שלכל $n$ טבעי: $$${first.join("+")}+\dots+(${term("n")})=${total("n")}$$`,
      solution: [
        r`**בסיס:** עבור $n=1$ אגף שמאל הוא $${e + c}$, וגם אגף ימין הוא $${e + c}$.`,
        r`**הנחה:** הטענה נכונה עבור $n=k$: $${first[0]}+${first[1]}+\dots+(${term("k")})=${total("k")}$.`,
        r`**צעד:** האיבר הבא הוא $${terms([[2 * e, "(k+1)"], [c - e, ""]])}=${next}$. צריך להוכיח ש-$${total("k")}+(${next})=${end}$.`,
        r`פותחים סוגריים, ושני האגפים שווים ל-$${poly([e, c + 2 * e, e + c], "k")}$.`,
        r`**מסקנה:** לפי עקרון האינדוקציה הטענה נכונה לכל $n$ טבעי.`,
      ],
      check: () => ({
        "הטענה נכונה לכל $n$ טבעי": all(1, 30, (n) => sum(n, (i) => 2 * e * i + c - e) === n * (e * n + c)),
        [poly([e, c + 2 * e, e + c], "k")]: (k) => k * (e * k + c) + 2 * e * (k + 1) + c - e,
        [end]: (k) => (k + 1) * (e * (k + 1) + c),
      }),
    };
  },
  "seq.induction/divisible-six": (d) => {
    const a = d.int(4, 14);
    const m = a - 1;
    return {
      question: r`הוכח באינדוקציה ש-$${a}^n-1$ מתחלק ב-$${m}$ לכל $n$ טבעי.`,
      solution: [
        r`**בסיס:** עבור $n=1$: $${a}-1=${m}$, ומתחלק ב-$${m}$.`,
        r`**הנחה:** $${a}^k-1=${m}m$ עבור $m$ שלם כלשהו.`,
        r`**צעד:** $${a}^{k+1}-1=${a}\cdot${a}^k-1=${a}(${m}m+1)-1=${a * m}m+${m}=${m}(${a}m+1)$.`,
        r`**מסקנה:** קיבלנו כפולה של $${m}$, ולכן הטענה נכונה לכל $n$ טבעי.`,
      ],
      check: () => ({ [`כפולה של $${m}$`]: all(1, 12, (n) => (a ** n - 1) % m === 0), [`${a * m}m+${m}=${m}(${a}m+1)`]: (x) => a * (m * x + 1) - 1 }),
    };
  },
} satisfies Makers as Makers;

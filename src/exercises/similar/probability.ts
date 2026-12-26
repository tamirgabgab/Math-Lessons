import { choose, phi } from "../checks/num";
import { dec, frac, r, type Makers } from "./make";

/** The printed table of the normal distribution, at the values that the exercises use. */
export const TABLE: Record<string, number> = { "0.25": 0.5987, "0.5": 0.6915, "0.75": 0.7734, "1": 0.8413, "1.25": 0.8944, "1.5": 0.9332, "1.75": 0.9599, "2": 0.9772, "2.5": 0.9938 };
/** What the table says is what the law gives, up to the last digit of the table. */
export const fromTable = (z: number, area: number) => Math.abs(phi(z) - area) < 1e-4;

export default {
  "prob.basics/two-dice": (d) => {
    const s = d.pick([3, 4, 5, 6, 7, 9, 10, 11]);
    const pairs: [number, number][] = [];
    for (let a = 1; a <= 6; a++) if (s - a >= 1 && s - a <= 6) pairs.push([a, s - a]);
    const [n, answer] = [pairs.length, frac(pairs.length, 36)];
    return {
      question: r`מטילים שתי קוביות הוגנות. מה ההסתברות שסכום התוצאות הוא $${s}$?`,
      solution: [
        r`יש $6\cdot6=36$ תוצאות שוות הסתברות.`,
        r`הזוגות שסכומם $${s}$: $${pairs.map((p) => `(${p.join(",")})`).join(",")}$. בסך הכול $${n}$ זוגות.`,
        r`**תשובה:** $${answer === `\\frac{${n}}{36}` ? answer : `\\frac{${n}}{36}=${answer}`}$.`,
      ],
      check: () => {
        let hits = 0;
        for (let i = 0; i < 36; i++) if (Math.floor(i / 6) + (i % 6) + 2 === s) hits++;
        return { [answer]: hits / 36 };
      },
    };
  },
  "prob.basics/union": (d) => {
    const [a, b, c] = [d.int(6, 14) * 5, d.int(5, 12) * 5, d.int(2, 7) * 5];
    const all = a + b - c;
    if (a === b || c >= Math.min(a, b) || all > 95) return null;
    const p = [a, b, c].map((x) => dec(x / 100));
    return {
      question: r`בכיתה $${a}\%$ מהתלמידים לומדים פיזיקה, $${b}\%$ לומדים מחשבים, ו-$${c}\%$ לומדים את שני המקצועות. בוחרים תלמיד באקראי. מה ההסתברות שהוא לומד לפחות מקצוע אחד מהשניים?`,
      solution: [
        r`$P(A\cup B)=P(A)+P(B)-P(A\cap B)$. את מי שלומד את שניהם ספרנו פעמיים, ולכן מחסרים אותו פעם אחת.`,
        r`**תשובה:** $${p[0]}+${p[1]}-${p[2]}=${dec(all / 100)}$.`,
      ],
      check: () => ({ [`-${p[2]}=${dec(all / 100)}`]: (a - c + (b - c) + c) / 100 }),
    };
  },
  "prob.basics/no-return": (d) => {
    const [a, b] = [d.int(3, 7), d.int(2, 6)];
    if (a === b) return null;
    const n = a + b;
    const [bottom, one, two] = [n * (n - 1), a * (a - 1), b * (b - 1)];
    const [raw, answer] = [`\\frac{${one + two}}{${bottom}}`, frac(one + two, bottom)];
    return {
      question: r`בקופסה $${a}$ כדורים אדומים ו-$${b}$ כחולים. מוציאים שני כדורים בזה אחר זה, בלי החזרה. מה ההסתברות ששני הכדורים באותו צבע?`,
      solution: [
        r`שניהם אדומים: $\frac{${a}}{${n}}\cdot\frac{${a - 1}}{${n - 1}}=\frac{${one}}{${bottom}}$.`,
        r`שניהם כחולים: $\frac{${b}}{${n}}\cdot\frac{${b - 1}}{${n - 1}}=\frac{${two}}{${bottom}}$.`,
        r`המאורעות זרים, ולכן מחברים.`,
        r`**תשובה:** $${raw === answer ? raw : `${raw}=${answer}`}$.`,
      ],
      check: () => ({ [raw === answer ? raw : `${raw}=${answer}`]: (choose(a, 2) + choose(b, 2)) / choose(n, 2) }),
    };
  },
  "prob.basics/at-least-one": (d) => {
    const [p, n] = [d.pick([0.4, 0.5, 0.6, 0.7, 0.8, 0.9]), d.pick([3, 4])];
    const [miss, all] = [dec(1 - p), dec((1 - p) ** n)];
    return {
      question: r`קלע פוגע במטרה בהסתברות $${p}$ בכל ירייה, והיריות בלתי תלויות. הוא יורה $${n}$ פעמים. מה ההסתברות שיפגע לפחות פעם אחת?`,
      solution: [
        r`המשלים של ״לפחות פעם אחת״ הוא ״אף פעם״.`,
        r`ההסתברות להחטיא ${n === 3 ? "שלוש" : "ארבע"} פעמים היא $${miss}^${n}=${all}$.`,
        r`**תשובה:** $1-${all}=${dec(1 - (1 - p) ** n)}$.`,
      ],
      check: () => ({ [`1-${all}=${dec(1 - (1 - p) ** n)}`]: Array.from({ length: n }, (_, i) => choose(n, i + 1) * p ** (i + 1) * (1 - p) ** (n - i - 1)).reduce((x, y) => x + y) }),
    };
  },
  "prob.conditional/card-table": (d) => {
    const [g, b] = [d.int(8, 18) * 2, d.int(7, 16) * 2];
    const [gp, bp] = [d.int(4, g - 3), d.int(4, b - 3)];
    if (g === b || gp === bp) return null;
    const all = gp + bp;
    const [raw, answer] = [`\\frac{${gp}}{${all}}`, frac(gp, all)];
    return {
      question: r`בחוג $${g + b}$ משתתפים: $${g}$ בנות ו-$${b}$ בנים. $${gp}$ מהבנות ו-$${bp}$ מהבנים מנגנים בכלי. בוחרים משתתף באקראי, ומתברר שהוא מנגן. מה ההסתברות שנבחרה בת?`,
      solution: [
        r`בסך הכול מנגנים $${gp}+${bp}=${all}$ משתתפים. ידוע שנבחר אחד מהם, ולכן הם המרחב החדש.`,
        r`מתוכם $${gp}$ בנות.`,
        r`**תשובה:** $${raw === answer ? raw : `${raw}=${answer}`}$.`,
      ],
      check: () => ({ [raw === answer ? raw : `${raw}=${answer}`]: gp / (g + b) / (gp / (g + b) + bp / (g + b)) }),
    };
  },
  "prob.conditional/definition": (d) => {
    const [a, b, c] = [d.int(4, 8) / 10, d.pick([2, 4, 5, 8]) / 10, d.int(1, 5) / 10];
    if (c >= Math.min(a, b) - 0.01 || a + b - c > 0.95 || a === b || ![c / a, c / b].every((x) => Math.abs(x * 1000 - Math.round(x * 1000)) < 1e-6)) return null;
    const [u, v, dep] = [dec(c / b), dec(c / a), Math.abs(a * b - c) > 1e-9];
    return {
      question: r`נתון $P(A)=${a}$, $P(B)=${b}$, $P(A\cap B)=${c}$. חשב את $P(A/B)$ ואת $P(B/A)$, וקבע אם המאורעות תלויים.`,
      solution: [
        r`$P(A/B)=\frac{P(A\cap B)}{P(B)}=\frac{${c}}{${b}}=${u}$.`,
        r`$P(B/A)=\frac{P(A\cap B)}{P(A)}=\frac{${c}}{${a}}=${v}$.`,
        dep ? r`$P(A/B)\neq P(A)$, ולכן הידיעה ש-$B$ קרה משנה את ההסתברות של $A$.` : r`$P(A/B)=P(A)$, ולכן הידיעה ש-$B$ קרה לא משנה את ההסתברות של $A$.`,
        r`**תשובה:** $${u}$ ו-$${v}$, והמאורעות ${dep ? "תלויים" : "בלתי תלויים"}.`,
      ],
      check: () => ({ [`\\frac{${c}}{${b}}=${u}`]: c / b, [`\\frac{${c}}{${a}}=${v}`]: c / a, [dep ? "והמאורעות תלויים" : "בלתי תלויים"]: Math.abs(c / b - a) > 1e-9 === dep }),
    };
  },
  "prob.conditional/two-machines": (d) => {
    const [s, p, q] = [d.int(5, 8) * 10, d.int(1, 5), d.int(2, 9)];
    if (p === q || s === 50) return null;
    const [u, v] = [s * p, (100 - s) * q];
    const [A, B] = [dec(u / 10000), dec(v / 10000)];
    const answer = frac(v, u + v);
    return {
      question: r`במפעל שתי מכונות. מכונה א׳ מייצרת $${s}\%$ מהמוצרים, ו-$${p}\%$ מהם פגומים. מכונה ב׳ מייצרת את השאר, ו-$${q}\%$ מהם פגומים. בחרו מוצר באקראי, והוא פגום. מה ההסתברות שמכונה ב׳ ייצרה אותו?`,
      solution: [
        r`פגום ממכונה א׳: $${s / 100}\cdot${p / 100}=${A}$. פגום ממכונה ב׳: $${(100 - s) / 100}\cdot${q / 100}=${B}$.`,
        r`סך הכול פגום: $${A}+${B}=${dec((u + v) / 10000)}$.`,
        r`$$P=\frac{${B}}{${dec((u + v) / 10000)}}=${answer}$$`,
        r`**תשובה:** $${answer}\approx${(v / (u + v)).toFixed(3)}$.`,
      ],
      check: () => { const at = 1 / (1 + ((s / 100) * p) / ((1 - s / 100) * q)); return { [`}=${answer}`]: at, [`\\approx${(v / (u + v)).toFixed(3)}`]: at }; },
    };
  },
  "prob.binomial/exactly": (d) => {
    const [n, k] = [d.int(5, 8), d.int(3, 6)];
    if (k >= n) return null;
    const c = choose(n, k);
    return {
      question: r`מטילים מטבע הוגן $${n}$ פעמים. מה ההסתברות לקבל ״עץ״ בדיוק $${k}$ פעמים?`,
      solution: [
        r`$n=${n}$, $p=\frac12$, $k=${k}$. מספר הסדרים: $\binom{${n}}{${k}}=${c}$.`,
        r`$P=${c}\cdot\left(\frac12\right)^${k}\cdot\left(\frac12\right)^${n - k}$.`,
        r`**תשובה:** $${frac(c, 2 ** n)}$.`,
      ],
      check: () => {
        let hits = 0;
        for (let i = 0; i < 2 ** n; i++) if (i.toString(2).replace(/0/g, "").length === k) hits++;
        return { [`${frac(c, 2 ** n)}`]: hits / 2 ** n };
      },
    };
  },
  "prob.binomial/at-least": (d) => {
    const [n, m] = [d.int(4, 6), d.pick([3, 4, 5])];
    const [k, top, all] = [n - 1, n * (m - 1), m ** n];
    const [raw, answer] = [`\\frac{${top + 1}}{${all}}`, frac(top + 1, all)];
    return {
      question: r`במבחן $${n}$ שאלות, ולכל שאלה $${m}$ תשובות שרק אחת מהן נכונה. תלמיד מנחש את כל התשובות. מה ההסתברות שיענה נכון על $${k}$ שאלות לפחות?`,
      solution: [
        r`$n=${n}$, $p=\frac1${m}$. ״$${k}$ לפחות״ הוא $${k}$ או $${n}$.`,
        r`$P(${k})=\binom${n}${k}\left(\frac1${m}\right)^${k}\cdot\frac${m - 1}${m}=\frac{${top}}{${all}}$.`,
        r`$P(${n})=\left(\frac1${m}\right)^${n}=\frac1{${all}}$.`,
        r`**תשובה:** $${raw === answer ? raw : `${raw}=${answer}`}$.`,
      ],
      check: () => ({ [raw === answer ? raw : `${raw}=${answer}`]: 1 - Array.from({ length: k }, (_, i) => choose(n, i) * (1 / m) ** i * (1 - 1 / m) ** (n - i)).reduce((x, y) => x + y) }),
    };
  },
  "prob.binomial/find-p": (d) => {
    const [p, k] = [d.pick([0.2, 0.3, 0.4, 0.5, 0.6, 0.7]), d.pick([2, 3])];
    const [q, c] = [dec(1 - p), choose(4, k)];
    const square = dec((1 - p) ** 2);
    const line = `${c}\\cdot${dec(p ** k)}\\cdot${dec((1 - p) ** (4 - k))}`;
    return {
      question: r`ההסתברות להצליח לפחות פעם אחת בשני ניסיונות בלתי תלויים היא $${dec(1 - (1 - p) ** 2)}$. מה ההסתברות להצליח בדיוק ${k === 2 ? "פעמיים" : "שלוש פעמים"} בארבעה ניסיונות?`,
      solution: [
        r`$1-(1-p)^2=${dec(1 - (1 - p) ** 2)}$, ולכן $(1-p)^2=${square}$, $1-p=${q}$ ו-$p=${p}$.`,
        r`$P=\binom4${k}\cdot${p}^${k}\cdot${q}${k === 3 ? "" : "^2"}=${line}$.`,
        r`**תשובה:** $${line}=${dec(c * p ** k * (1 - p) ** (4 - k))}$.`,
      ],
      check: () => ({ [`${line}=${dec(c * p ** k * (1 - p) ** (4 - k))}`]: c * p ** k * (1 - p) ** (4 - k), [`p=${p}`]: 1 - Math.sqrt(+square) }),
    };
  },
  "prob.normal/score": (d) => {
    const [m, s, z] = [d.int(60, 80), d.int(2, 5) * 2, d.pick([-1.5, -1, -0.5, 0.5, 1, 1.5, 2])];
    const x = m + z * s;
    const said = ({ 0.5: "בחצי סטיית תקן", 1: "בסטיית תקן אחת", 1.5: "באחת וחצי סטיות תקן", 2: "בשתי סטיות תקן" } as Record<string, string>)[Math.abs(z)];
    return {
      question: r`ציוני מבחן מתפלגים נורמלית עם ממוצע $${m}$ וסטיית תקן $${s}$. מהו ציון התקן של תלמיד שקיבל $${x}$, ומה הוא אומר?`,
      solution: [
        r`$z=\frac{${x}-${m}}{${s}}=${z}$.`,
        r`**תשובה:** $${z}$. הציון ${z > 0 ? "גבוה" : "נמוך"} מהממוצע ${said}.`,
      ],
      check: () => ({ [`{${s}}=${z}`]: (x - m) / s }),
    };
  },
  "prob.normal/below": (d) => {
    const [m, s, z] = [d.int(160, 180), d.int(2, 4) * 2, d.pick([0.5, 1, 1.5, 2])];
    const [x, area] = [m + z * s, TABLE[z]];
    return {
      question: r`גובה מתפלג נורמלית עם ממוצע $${m}$ ס״מ וסטיית תקן $${s}$ ס״מ. איזה חלק מהאוכלוסייה נמוך מ-$${x}$ ס״מ?`,
      solution: [
        r`$z=\frac{${x}-${m}}{${s}}=${z}$.`,
        r`מטבלת ההתפלגות הנורמלית: $\Phi(${z})\approx${area}$.`,
        r`**תשובה:** בערך $${Math.round(area * 100)}\%$.`,
      ],
      check: () => ({ [`{${s}}=${z}`]: (x - m) / s, [`\\Phi(${z})\\approx${area}`]: phi(z) }),
    };
  },
  "prob.normal/between": (d) => {
    const [m, s, a, b] = [d.int(4, 12) * 50, d.pick([2, 4, 6, 8]), d.pick([0.5, 1, 1.5]), d.pick([0.5, 1, 1.5, 2])];
    if (a === b) return null;
    const [x, y, low] = [m - a * s, m + b * s, dec(1 - TABLE[a], 4)];
    const answer = `${TABLE[b]}-${low}\\approx${dec(TABLE[b] - 1 + TABLE[a], 4)}`;
    return {
      question: r`משקל אריזה מתפלג נורמלית עם ממוצע $${m}$ גרם וסטיית תקן $${s}$ גרם. מה ההסתברות שאריזה שוקלת בין $${x}$ ל-$${y}$ גרם?`,
      solution: [
        r`ציוני התקן: $\frac{${x}-${m}}{${s}}=-${a}$ ו-$\frac{${y}-${m}}{${s}}=${b}$.`,
        r`$P=\Phi(${b})-\Phi(-${a})$, ו-$\Phi(-${a})=1-\Phi(${a})=${low}$.`,
        r`**תשובה:** $${answer}$.`,
      ],
      // the difference of two rounded numbers can be off by one in the last digit
      check: () => ({ [answer]: Math.abs(phi((y - m) / s) - phi((x - m) / s) - (TABLE[b] - 1 + TABLE[a])) < 2e-4, [`{${s}}=${b}`]: (y - m) / s }),
    };
  },
} satisfies Makers as Makers;

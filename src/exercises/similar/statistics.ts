import { integral, phi, root } from "../checks/num";
import { dec, plus, r, type Makers } from "./make";
import { fromTable, TABLE } from "./probability";

const mean = (v: number[]) => v.reduce((x, y) => x + y, 0) / v.length;
const sd = (v: number[]) => Math.sqrt(mean(v.map((x) => (x - mean(v)) ** 2)));

export default {
  "s4.data/mean-median": (d) => {
    const [m, gaps] = [d.int(7, 20), d.pick([[-3, -1, 0, 1, 3], [-2, -2, 0, 1, 3], [-4, -1, 0, 2, 3], [-2, -1, 0, 0, 3], [-5, -1, 1, 2, 3], [-3, -2, -1, 2, 4], [-4, -2, 1, 1, 4]])];
    const sorted = gaps.map((g) => m + g);
    const order = d.pick([[2, 4, 0, 3, 1], [3, 0, 4, 1, 2], [1, 3, 2, 4, 0], [4, 1, 3, 0, 2]]);
    const v = order.map((i) => sorted[i]);
    const s2 = gaps.reduce((x, g) => x + g * g, 0);
    const S = Math.sqrt(s2 / 5).toFixed(2);
    return {
      question: r`מספר הדקות שחיכו חמישה אנשים בתור: $${v.join(",\\ ")}$. מצא את הממוצע, את החציון ואת סטיית התקן.`,
      solution: [
        r`$\overline x=\frac{${v.join("+")}}{5}=${m}$.`,
        r`מסדרים: $${sorted.join(",")}$. החציון הוא הערך השלישי, $${sorted[2]}$.`,
        r`$S=\sqrt{\frac{${v.map((x) => (x - m) ** 2).join("+")}}{5}}=\sqrt{${dec(s2 / 5)}}$.`,
        r`**תשובה:** ממוצע $${m}$, חציון $${sorted[2]}$, וסטיית תקן $S\approx${S}$.`,
      ],
      check: () => ({ [`{5}=${m}`]: mean(v), [`S\\approx${S}`]: sd(v), [`חציון $${sorted[2]}$`]: v.filter((x) => x < sorted[2]).length <= 2 && v.filter((x) => x > sorted[2]).length <= 2 }),
    };
  },
  "s4.data/missing-value": (d) => {
    const [n, m, up] = [d.int(4, 12), d.int(8, 40), d.signed(3)];
    const x = (n + 1) * (m + up) - n * m;
    if (x < 1) return null;
    return {
      question: r`הממוצע של $${n}$ מספרים הוא $${m}$. הוסיפו עוד מספר, והממוצע ${up > 0 ? "עלה" : "ירד"} ל-$${m + up}$. מצא את המספר שנוסף.`,
      solution: [
        r`סכום המספרים בהתחלה: $${n}\cdot${m}=${n * m}$.`,
        r`הסכום אחרי ההוספה: $${n + 1}\cdot${m + up}=${(n + 1) * (m + up)}$.`,
        r`**תשובה:** $${(n + 1) * (m + up)}-${n * m}=${x}$.`,
      ],
      check: () => ({ [`-${n * m}=${x}`]: root((t) => mean([...Array<number>(n).fill(m), t]) - m - up, -500, 500) }),
    };
  },
  "s4.data/change": (d) => {
    const [m, s, p, b] = [d.int(12, 28) * 500, d.int(6, 20) * 100, d.pick([2, 4, 5, 10]), d.int(1, 6) * 100];
    const q = dec(1 + p / 100);
    const [m2, s2] = [dec((m * (100 + p)) / 100 + b), dec((s * (100 + p)) / 100)];
    return {
      question: r`ממוצע המשכורות במפעל הוא $${m}$ ש״ח, וסטיית התקן $${s}$ ש״ח. המשכורות עלו ב-$${p}\%$, ואחר כך קיבל כל עובד תוספת של $${b}$ ש״ח. מצא את הממוצע ואת סטיית התקן החדשים.`,
      solution: [
        r`עלייה של $${p}\%$ היא כפל ב-$${q}$. גם הממוצע וגם סטיית התקן נכפלים בו.`,
        r`תוספת קבועה מגדילה את הממוצע ולא משנה את סטיית התקן.`,
        r`$${m}\cdot${q}+${b}=${m2}$, ו-$${s}\cdot${q}=${s2}$.`,
        r`**תשובה:** ממוצע $${m2}$ ש״ח, סטיית תקן $${s2}$ ש״ח.`,
      ],
      check: () => { const w = [m - s, m + s].map((x) => x + (x * p) / 100 + b); return { [`+${b}=${m2}`]: mean(w), [`${s}\\cdot${q}=${s2}`]: sd(w) }; },
    };
  },
  "s4.data/two-groups": (d) => {
    const [n, k, a, b] = [d.int(3, 8) * 5, d.int(3, 8) * 5, d.int(62, 80), d.int(66, 90)];
    const all = (n * a + k * b) / (n + k);
    if (n === k || a === b || !Number.isInteger(all)) return null;
    return {
      question: r`בכיתה א׳ $${n}$ תלמידים, וממוצע הציונים בה $${a}$. בכיתה ב׳ $${k}$ תלמידים, וממוצע הציונים של שתי הכיתות יחד הוא $${all}$. מצא את ממוצע כיתה ב׳. האם אפשר לדעת מה החציון של שתי הכיתות יחד?`,
      solution: [
        r`סכום כל הציונים: $${n + k}\cdot${all}=${(n + k) * all}$. סכום הציונים בכיתה א׳: $${n}\cdot${a}=${n * a}$.`,
        r`סכום הציונים בכיתה ב׳: $${(n + k) * all}-${n * a}=${k * b}$.`,
        r`הממוצע: $\frac{${k * b}}{${k}}=${b}$.`,
        r`**תשובה:** $${b}$. את החציון אי אפשר לדעת, כי הוא תלוי בציונים עצמם ולא רק בממוצעים.`,
      ],
      check: () => ({ [`{${k}}=${b}`]: root((x) => mean([...Array<number>(n).fill(a), ...Array<number>(k).fill(x)]) - all, 0, 200) }),
    };
  },
  "s4.normal/score": (d) => {
    const [m1, s1, m2, s2, x, y] = [d.int(60, 80), d.pick([4, 5, 8, 10]), d.int(60, 80), d.pick([4, 5, 8, 10]), d.int(70, 95), d.int(70, 95)];
    const [u, v] = [(x - m1) / s1, (y - m2) / s2];
    if (s1 === s2 || m1 === m2 || u < 0.4 || v < 0.4 || u > 2.5 || v > 2.5 || Math.abs(u - v) < 0.1 || (x > y) === (u > v)) return null;
    return {
      question: r`במבחן בהיסטוריה הממוצע $${m1}$ וסטיית התקן $${s1}$. במבחן בספרות הממוצע $${m2}$ וסטיית התקן $${s2}$. נועה קיבלה $${x}$ בהיסטוריה ו-$${y}$ בספרות. באיזה מבחן הצליחה יותר ביחס לכיתה?`,
      solution: [
        r`היסטוריה: $z=\frac{${x}-${m1}}{${s1}}=${dec(u)}$.`,
        r`ספרות: $z=\frac{${y}-${m2}}{${s2}}=${dec(v)}$.`,
        r`**תשובה:** ${u > v ? "בהיסטוריה" : "בספרות"}, כי ציון התקן שם גדול יותר.`,
      ],
      check: () => ({ [`{${s1}}=${dec(u)}`]: (x - m1) / s1, [`{${s2}}=${dec(v)}`]: (y - m2) / s2, [`**תשובה:** ${u > v ? "בהיסטוריה" : "בספרות"}`]: phi(u) > phi(v) === u > v }),
    };
  },
  "s4.normal/above": (d) => {
    const [m, s, z] = [d.int(28, 36) * 100, d.pick([200, 400, 500, 600]), d.pick([0.5, 1, 1.5, 2])];
    const [x, area] = [m + z * s, TABLE[z]];
    const p = dec(1 - area, 4);
    return {
      question: r`משקל תינוקות בלידה מתפלג נורמלית עם ממוצע $${m}$ גרם וסטיית תקן $${s}$ גרם. איזה אחוז מהתינוקות שוקלים יותר מ-$${x}$ גרם?`,
      solution: [
        r`$z=\frac{${x}-${m}}{${s}}=${z}$.`,
        r`מהטבלה: השטח שמשמאל הוא $${area}$.`,
        r`**תשובה:** $1-${area}=${p}$, כלומר בערך $${dec(+p * 100, 2)}\%$.`,
      ],
      check: () => ({ [`{${s}}=${z}`]: (x - m) / s, [`1-${area}=${p}`]: 1 - area, [`הוא $${area}$`]: fromTable(z, area) }),
    };
  },
  "s4.normal/between": (d) => {
    const [m, s, a, b] = [d.int(6, 14) * 5, d.pick([2, 4, 6, 8]), d.pick([0.5, 1, 1.5, 2]), d.pick([0.5, 1, 1.5, 2])];
    if (a === b || (a === 1 && b === 1.5)) return null;
    const [x, y, low] = [m - a * s, m + b * s, dec(1 - TABLE[a], 4)];
    const p = dec(TABLE[b] - +low, 4);
    return {
      question: r`זמן הנסיעה לעבודה מתפלג נורמלית עם ממוצע $${m}$ דקות וסטיית תקן $${s}$ דקות. באיזה אחוז מהימים הנסיעה נמשכת בין $${x}$ ל-$${y}$ דקות?`,
      solution: [
        r`$z_1=\frac{${x}-${m}}{${s}}=-${a}$, $z_2=\frac{${y}-${m}}{${s}}=${b}$.`,
        r`מהטבלה: $P(z<${b})=${TABLE[b]}$, ו-$P(z<-${a})=1-${TABLE[a]}=${low}$.`,
        r`**תשובה:** $${TABLE[b]}-${low}=${p}$, כלומר בערך $${dec(+p * 100, 2)}\%$.`,
      ],
      check: () => ({ [`${TABLE[b]}-${low}=${p}`]: TABLE[b] + TABLE[a] - 1, [`כלומר בערך $${dec(+p * 100, 2)}\\%$`]: Math.abs(integral((t) => Math.exp((-t * t) / 2) / Math.sqrt(2 * Math.PI), (x - m) / s, (y - m) / s) - +p) < 2e-4 }),
    };
  },
  "s4.normal/top": (d) => {
    const [m, s, [p, z]] = [d.int(48, 64) * 10, d.pick([50, 60, 100, 120]), d.pick([[10, 1.28], [5, 1.645], [20, 0.84]] as const)];
    const x = dec(m + z * s);
    return {
      question: r`ציוני פסיכומטרי בקבוצה מתפלגים נורמלית עם ממוצע $${m}$ וסטיית תקן $${s}$. ל-$${p}\%$ העליונים מציעים מלגה. מהו הציון המינימלי למלגה?`,
      solution: [
        r`$${p}\%$ מימין הם $${dec(1 - p / 100)}$ משמאל. לפי הטבלה זה מתאים ל-$z=${z}$.`,
        r`$x=${m}+${z}\cdot${s}$.`,
        r`**תשובה:** $${m}+${z}\cdot${s}=${x}$, ולכן בערך $${Math.round(+x)}$.`,
      ],
      check: () => ({ [`${z}\\cdot${s}=${x}`]: m + z * s, [`z=${z}`]: Math.abs(phi(z) - (1 - p / 100)) < 1e-3 }),
    };
  },
  "s4.regression/predict": (d) => {
    const [a, b, x] = [d.int(2, 6), d.int(40, 60), d.int(3, 8)];
    const y = a * x + b;
    if (y > 100) return null;
    return {
      question: r`קו הרגרסיה לניבוי ציון ($y$) לפי שעות לימוד ($x$) הוא $y=${a}x+${b}$. מה הציון הצפוי למי שלמד $${x}$ שעות, ומה משמעות השיפוע?`,
      solution: [
        r`$y=${a}\cdot${x}+${b}=${y}$.`,
        r`**תשובה:** $${y}$. השיפוע אומר שעל כל שעת לימוד נוספת הציון הצפוי עולה ב-$${a}$ נקודות.`,
      ],
      check: () => { let v = b; for (let i = 0; i < x; i++) v += a; return { [`+${b}=${y}`]: v }; },
    };
  },
  "s4.regression/from-measures": (d) => {
    const [mx, my, sx, k, q] = [d.int(6, 20), d.int(30, 80), d.int(2, 5), d.int(2, 5), d.pick([0.5, 0.6, 0.75, 0.8, -0.5, -0.75, -0.8])];
    const [sy, m] = [k * sx, q * k];
    const [n, x] = [my - m * mx, mx + d.int(1, 4)];
    if (!Number.isInteger(m * 2) || n === 0) return null;
    const line = `${dec(m)}x${plus(+dec(n))}`.replace(/^(-?)1x/, "$1x");
    const y = dec(m * x + n);
    return {
      question: r`במדגם נתון $\overline x=${mx}$, $\overline y=${my}$, $S_x=${sx}$, $S_y=${sy}$, $r=${q}$. מצא את משוואת קו הרגרסיה, ונבא את $y$ עבור $x=${x}$.`,
      solution: [
        r`$m=r\cdot\frac{S_y}{S_x}=${q}\cdot\frac{${sy}}{${sx}}=${dec(m)}$.`,
        r`הקו עובר ב-$(\overline x,\overline y)$: $y-${my}=${dec(m)}(x-${mx})$.`,
        r`**תשובה:** $y=${line}$, ועבור $x=${x}$ מתקבל $y=${dec(m)}\cdot${x}${plus(+dec(n))}=${y}$.`,
      ],
      check: () => ({ [`${plus(+dec(n))}=${y}`]: my + ((q * sy) / sx) * (x - mx), [`y=${line}`]: (t) => my + ((q * sy) / sx) * (t - mx) }),
    };
  },
  "s4.regression/back": (d) => {
    const [m, n, mx, sx, q] = [d.pick([0.5, 1.5, 2, 2.5, 3, 4]), d.signed(9), d.int(3, 10) * 2, d.int(2, 6), d.pick([0.4, 0.5, 0.6, 0.75, 0.8, 0.9])];
    const [sy, my, k] = [(m * sx) / q, m * mx + n, d.pick([2, 3])];
    if (Math.abs(sy * 10 - Math.round(sy * 10)) > 1e-9 || my <= 0) return null;
    return {
      question: r`קו הרגרסיה לניבוי $y$ לפי $x$ הוא $y=${m}x${plus(n)}$. נתון $\overline x=${mx}$, $S_x=${sx}$ ו-$S_y=${dec(sy)}$. מצא את $\overline y$ ואת $r$. מה יקרה ל-$r$ ולשיפוע אם כל ערכי $y$ יוכפלו ב-$${k}$?`,
      solution: [
        r`הקו עובר בנקודת הממוצעים: $\overline y=${m}\cdot${mx}${plus(n)}=${my}$.`,
        r`$r=m\cdot\frac{S_x}{S_y}=${m}\cdot\frac{${sx}}{${dec(sy)}}=${q}$.`,
        r`כפל במספר חיובי לא משנה את $r$. $S_y$ מוכפלת ב-$${k}$, ולכן גם השיפוע: $m=${dec(k * m)}$.`,
        r`**תשובה:** $\overline y=${my}$, $r=${q}$. אחרי ההכפלה $r=${q}$ והשיפוע $${dec(k * m)}$.`,
      ],
      check: () => ({ [`${plus(n)}=${my}`]: m * mx + n, [`}=${q}`]: (m * sx) / +dec(sy), [`m=${dec(k * m)}`]: (q * k * sy) / sx }),
    };
  },
  "s4.testing/z-of-mean": (d) => {
    const [m, s, k, z] = [d.int(8, 40), d.int(2, 12), d.int(3, 8), d.pick([-2, -1.5, -1, 1, 1.5, 2, 2.5])];
    const se = s / k;
    const x = m + z * se;
    if (!Number.isInteger(se * 10) || !Number.isInteger(x * 100) || x <= 0) return null;
    return {
      question: r`זמן ההמתנה בסניף מתפלג נורמלית עם ממוצע $${m}$ דקות וסטיית תקן $${s}$ דקות. במדגם של $${k * k}$ לקוחות היה הממוצע $${dec(x)}$ דקות. מצא את סטיית התקן של ממוצע המדגם ואת ציון התקן שלו.`,
      solution: [
        r`$\frac{\sigma}{\sqrt n}=\frac{${s}}{\sqrt{${k * k}}}=${dec(se)}$.`,
        r`$z=\frac{${dec(x)}-${m}}{${dec(se)}}=${z}$.`,
        r`**תשובה:** סטיית התקן של הממוצע $${dec(se)}$, ו-$z=${z}$.`,
      ],
      check: () => ({ [`}}=${dec(se)}`]: Math.sqrt((s * s) / (k * k)), [`${dec(se)}}=${z}`]: ((+dec(x) - m) * k) / s }),
    };
  },
  "s4.testing/one-sided": (d) => {
    const [m, s, k, up] = [d.int(60, 78), d.pick([8, 10, 12, 15]), d.int(3, 8), d.int(1, 6)];
    const z = (up * k) / s;
    if (z < 0.8 || z > 3.2 || Math.abs(z - 1.645) < 0.1 || !Number.isInteger(Math.round(z * 1e6) / 1e4) || (m === 70 && k === 5)) return null;
    const [value, yes] = [dec(z), z > 1.645];
    return {
      question: r`הציון הממוצע במבחן ארצי הוא $${m}$, עם סטיית תקן $${s}$. בבית ספר שניסה שיטה חדשה נבדקו $${k * k}$ תלמידים, והממוצע שלהם $${m + up}$. האם אפשר לומר ברמת מובהקות $0.05$ שהשיטה מעלה את הציונים?`,
      solution: [
        r`$H_0:\mu=${m}$, $H_1:\mu>${m}$.`,
        r`$z=\frac{${m + up}-${m}}{${s}/\sqrt{${k * k}}}=\frac{${up}\cdot${k}}{${s}}=${value}$.`,
        r`מבחן חד־צדדי: אזור הדחייה הוא $z>1.645$. $${value}${yes ? ">" : "<"}1.645$.`,
        yes ? r`**תשובה:** דוחים את השערת האפס. ברמת מובהקות $0.05$ המדגם תומך בכך שהשיטה מעלה את הציונים.` : r`**תשובה:** לא דוחים את השערת האפס. אין מספיק ראיות לכך שהשיטה מעלה את הציונים, וזו לא הוכחה שהיא לא עוזרת.`,
      ],
      check: () => ({ [`{${s}}=${value}`]: up / Math.sqrt((s * s) / (k * k)), [yes ? "**תשובה:** דוחים" : "**תשובה:** לא דוחים"]: 1 - phi(z) < 0.05 === yes }),
    };
  },
  "s4.testing/critical-mean": (d) => {
    const [m, s, k, [level, z]] = [d.int(5, 20) * 50, d.pick([10, 15, 20, 30]), d.pick([5, 10]), d.pick([["0.05", 1.645], ["0.01", 2.33]] as const)];
    const se = s / k;
    const edge = m - z * se;
    const x = Math.round(edge) + d.signed(2);
    if (m === 750 || x === edge) return null;
    const no = x > edge;
    return {
      question: r`משקל לחם אמור להיות $${m}$ גרם בממוצע, עם סטיית תקן $${s}$ גרם. בודקים $${k * k}$ כיכרות ורוצים לגלות אם המשקל קטן מהנדרש, ברמת מובהקות $${level}$. עבור אילו ממוצעי מדגם נדחה את השערת האפס? מה המסקנה אם הממוצע $${x}$ גרם?`,
      solution: [
        r`$H_0:\mu=${m}$, $H_1:\mu<${m}$. אזור הדחייה: $z<-${z}$.`,
        r`סטיית התקן של הממוצע: $\frac{${s}}{\sqrt{${k * k}}}=${se}$.`,
        r`$\overline x<${m}-${z}\cdot${se}=${dec(edge)}$.`,
        r`$${x}${no ? ">" : "<"}${dec(edge)}$, ולכן הוא ${no ? "מחוץ לאזור הדחייה" : "באזור הדחייה"}.`,
        r`**תשובה:** דוחים כאשר $\overline x<${dec(edge)}$ גרם. עם ממוצע $${x}$ ${no ? "לא דוחים" : "דוחים"} ברמת מובהקות $${level}$.`,
      ],
      check: () => ({ [`${se}=${dec(edge)}`]: root((t) => (t - m) / se + z, m - 100, m + 100), [`$${x}$ ${no ? "לא דוחים" : "דוחים"}`]: phi((x - m) / se) < +level === !no }),
    };
  },
} satisfies Makers as Makers;

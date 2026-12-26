import { acos, atan, root } from "../checks/num";
import { frac, gcd, r, sqrt, triple, whole, type Makers } from "./make";

/** Boxes with a whole diagonal. */
const BOXES = [[1, 2, 2, 3], [2, 3, 6, 7], [4, 4, 7, 9], [1, 4, 8, 9], [2, 6, 9, 11], [6, 6, 7, 11], [4, 5, 20, 21], [8, 9, 12, 17], [2, 10, 11, 15], [4, 8, 19, 21]] as const;
const deg = (x: number) => x.toFixed(2);

export default {
  "space.angles/box-diagonal": (d) => {
    const [[a, b, c], h] = [triple(d, 17), d.int(3, 16)];
    if (h === c) return null;
    const x = deg(atan(h / c));
    return {
      question: r`בתיבה $ABCDA'B'C'D'$ ממדי הבסיס $AB=${a}$, $BC=${b}$, והגובה $AA'=${h}$. מצא את הזווית בין אלכסון התיבה $AC'$ לבסיס.`,
      solution: [
        r`ההיטל של $AC'$ על הבסיס הוא $AC=\sqrt{${a}^2+${b}^2}=${c}$.`,
        r`במשולש $ACC'$ הזווית ב-$C$ ישרה: $\tan\alpha=\frac{${h}}{${c}}$.`,
        r`**תשובה:** $\alpha\approx${x}^\circ$.`,
      ],
      check: () => ({ [`\\alpha\\approx${x}`]: 90 - acos(h / Math.hypot(a, b, h)) }),
    };
  },
  "space.angles/pyramid": (d) => {
    const [m, h] = [d.int(2, 8), d.int(3, 12)];
    if (m === 3 && h === 4) return null;
    const [u, v] = [deg(atan(h / (m * Math.SQRT2))), deg(atan(h / m))];
    return {
      question: r`בפירמידה ישרה $SABCD$ הבסיס ריבוע שצלעו $${2 * m}$, והגובה $SO=${h}$. מצא את הזווית בין מקצוע צדדי לבסיס, ואת הזווית בין פאה צדדית לבסיס.`,
      solution: [
        r`מקצוע צדדי: ההיטל הוא $AO=\frac{${2 * m}\sqrt2}{2}=${m}\sqrt2$, ולכן $\tan\alpha=\frac{${h}}{${m}\sqrt2}$ ו-$\alpha\approx${u}^\circ$.`,
        r`פאה צדדית: $M$ אמצע $BC$. $OM\perp BC$ ו-$SM\perp BC$, ולכן הזווית היא $\sphericalangle SMO$.`,
        r`$OM=${m}$, ולכן $\tan\beta=${frac(h, m)}$ ו-$\beta\approx${v}^\circ$.`,
        r`**תשובה:** $${u}^\circ$ ו-$${v}^\circ$.`,
      ],
      check: () => ({ [`\\alpha\\approx${u}`]: acos((m * Math.SQRT2) / Math.hypot(m, m, h)), [`\\beta\\approx${v}`]: acos(m / Math.hypot(m, h)) }),
    };
  },
  "space.angles/three-perpendiculars": (d) => {
    const [a, b, h] = [d.int(3, 9), d.int(4, 10), d.int(3, 12)];
    const q = a * a + h * h;
    if (a === h) return null;
    const [side, area] = [sqrt(q), (b / 2) * Math.sqrt(q)];
    const x = deg(atan(h / a));
    return {
      question: r`בפירמידה $SABC$ המקצוע $SA$ מאונך לבסיס, $\sphericalangle ABC=90^\circ$, $AB=${a}$, $BC=${b}$, $SA=${h}$. הוכח ש-$SB\perp BC$, ומצא את שטח הפאה $SBC$ ואת הזווית בינה לבסיס.`,
      solution: [
        r`$AB$ הוא ההיטל של $SB$ על הבסיס, ו-$AB\perp BC$. לפי משפט שלושת האנכים גם $SB\perp BC$. מ.ש.ל`,
        r`$SB=\sqrt{${a}^2+${h}^2}=${side}$, ולכן $S_{SBC}=\frac{${b}\cdot${side}}{2}\approx${area.toFixed(2)}$.`,
        r`הזווית בין המישורים היא $\sphericalangle SBA$, כי $SB$ ו-$AB$ מאונכים לישר החיתוך $BC$. $\tan\varphi=\frac{SA}{AB}=${frac(h, a)}$.`,
        r`**תשובה:** השטח בערך $${area.toFixed(2)}$, והזווית $\varphi\approx${x}^\circ$.`,
      ],
      check: () => ({ [`\\approx${area.toFixed(2)}`]: Math.hypot(b * h, b * a) / 2, [`\\varphi\\approx${x}`]: acos(a / Math.hypot(a, h)) }),
    };
  },
  "space.solids/box": (d) => {
    const [a, b, c, q] = d.pick(BOXES);
    return {
      question: r`ממדי תיבה הם $${a}$ ס״מ, $${b}$ ס״מ ו-$${c}$ ס״מ. מצא את נפחה, את שטח הפנים ואת אורך האלכסון.`,
      solution: [
        r`$V=${a}\cdot${b}\cdot${c}=${a * b * c}$.`,
        r`$P=2(${a}\cdot${b}+${b}\cdot${c}+${c}\cdot${a})=${2 * (a * b + b * c + c * a)}$.`,
        r`$d=\sqrt{${a}^2+${b}^2+${c}^2}=${q}$.`,
        r`**תשובה:** $${a * b * c}$ סמ״ק, $${2 * (a * b + b * c + c * a)}$ סמ״ר, $${q}$ ס״מ.`,
      ],
      // the surface from the diagonal: (a + b + c)² − d²
      check: () => ({ [`}=${q}`]: Math.hypot(a, b, c), [`)=${2 * (a * b + b * c + c * a)}`]: (a + b + c) ** 2 - q * q, [`\\cdot${c}=${a * b * c}`]: a * b * c }),
    };
  },
  "space.solids/cube": (d) => {
    const a = d.pick([2, 3, 4, 5, 7, 8, 9, 10, 12]);
    return {
      question: r`אלכסון של קובייה הוא $${a}\sqrt3$ ס״מ. מצא את נפח הקובייה.`,
      solution: [
        r`$d=a\sqrt3$, ולכן $a=${a}$.`,
        r`**תשובה:** $V=${a}^3=${a ** 3}$ סמ״ק.`,
      ],
      check: () => ({ [`V=${a}^3=${a ** 3}`]: root((x) => Math.hypot(x, x, x) - a * Math.sqrt(3), 0, 50) ** 3 }),
    };
  },
  "space.solids/prism": (d) => {
    const [[a, b, c], h] = [triple(d, 17), d.int(4, 15)];
    const [p, s] = [a + b + c, (a * b) / 2];
    return {
      question: r`בסיס מנסרה ישרה הוא משולש ישר זווית שניצביו $${a}$ ס״מ ו-$${b}$ ס״מ. שטח המעטפת הוא $${p * h}$ סמ״ר. מצא את גובה המנסרה ואת נפחה.`,
      solution: [
        r`יתר הבסיס: $\sqrt{${a * a}+${b * b}}=${c}$, והיקף הבסיס $${p}$.`,
        r`$${p}h=${p * h}$, ולכן $h=${h}$.`,
        r`שטח הבסיס: $\frac{${a}\cdot${b}}{2}=${s}$.`,
        r`**תשובה:** הגובה $${h}$ ס״מ, והנפח $V=${s}\cdot${h}=${s * h}$ סמ״ק.`,
      ],
      check: () => ({ [`h=${h}`]: root((x) => (a + b + Math.hypot(a, b)) * x - p * h, 0, 100), [`V=${s}\\cdot${h}=${s * h}`]: (a * b * h) / 2 }),
    };
  },
  "space.solids/pyramid": (d) => {
    const [m, h, t] = triple(d, 17);
    const [v, e2] = [(4 * m * m * h) / 3, h * h + 2 * m * m];
    if (!whole(v) || (m === 5 && h === 12)) return null;
    return {
      question: r`בפירמידה ישרה הבסיס ריבוע שצלעו $${2 * m}$ ס״מ, והמקצוע הצדדי $\sqrt{${e2}}$ ס״מ. מצא את הגובה, את הנפח ואת שטח המעטפת.`,
      solution: [
        r`מחצית אלכסון הבסיס: $${m}\sqrt2$. הגובה: $h=\sqrt{${e2}-${2 * m * m}}=${h}$.`,
        r`$V=\frac{${4 * m * m}\cdot${h}}{3}=${v}$.`,
        r`הגובה של פאה צדדית: $\sqrt{${h}^2+${m}^2}=${t}$. שטח המעטפת: $4\cdot\frac{${2 * m}\cdot${t}}{2}=${4 * m * t}$.`,
        r`**תשובה:** $${h}$ ס״מ, $${v}$ סמ״ק, $${4 * m * t}$ סמ״ר.`,
      ],
      // the height of a face from its own edge
      check: () => ({ [`{3}=${v}`]: ((2 * m) ** 2 * Math.sqrt(e2 - 2 * m * m)) / 3, [`{2}=${4 * m * t}`]: 4 * m * Math.sqrt(e2 - m * m) }),
    };
  },
  "space.round/cylinder": (d) => {
    const [R, h] = [d.int(2, 9), d.int(4, 15)];
    const [v, m] = [R * R * h, 2 * R * h];
    return {
      question: r`רדיוס בסיס של גליל הוא $${R}$ ס״מ וגובהו $${h}$ ס״מ. מצא את נפחו ואת שטח המעטפת.`,
      solution: [
        r`$V=\pi\cdot${R * R}\cdot${h}=${v}\pi$.`,
        r`$M=2\pi\cdot${R}\cdot${h}=${m}\pi$.`,
        r`**תשובה:** $${v}\pi\approx${(v * Math.PI).toFixed(2)}$ סמ״ק, $${m}\pi\approx${(m * Math.PI).toFixed(2)}$ סמ״ר.`,
      ],
      check: () => ({ [`${v}\\pi\\approx${(v * Math.PI).toFixed(2)}`]: Math.PI * R ** 2 * h, [`${m}\\pi\\approx${(m * Math.PI).toFixed(2)}`]: 2 * Math.PI * R * h }),
    };
  },
  "space.round/sphere": (d) => {
    const R = d.pick([1, 2, 4, 5, 6, 7, 9, 10]);
    const v = frac(4 * R ** 3, 3);
    return {
      question: r`שטח הפנים של כדור הוא $${4 * R * R}\pi$ סמ״ר. מצא את נפחו.`,
      solution: [
        r`$4\pi R^2=${4 * R * R}\pi$, ולכן $R=${R}$.`,
        r`**תשובה:** $V=\frac{4\pi\cdot${R ** 3}}{3}=${v}\pi$ סמ״ק.`,
      ],
      check: () => ({ [`{3}=${v}\\pi`]: (4 * R * R * Math.PI * Math.sqrt((4 * R * R) / 4)) / 3 }),
    };
  },
  "space.round/cone": (d) => {
    const [R, h, m] = triple(d, 17);
    if (R === 5) return null;
    const [v, x] = [frac(R * R * h, 3), deg(acos(R / m))];
    return {
      question: r`הקו היוצר של חרוט הוא $${m}$ ס״מ, ושטח המעטפת $${R * m}\pi$ סמ״ר. מצא את נפח החרוט ואת הזווית בין הקו היוצר לבסיס.`,
      solution: [
        r`$\pi R\cdot${m}=${R * m}\pi$, ולכן $R=${R}$, ו-$h=\sqrt{${m}^2-${R}^2}=${h}$.`,
        r`$V=\frac{\pi\cdot${R * R}\cdot${h}}{3}=${v}\pi$.`,
        r`$\cos\alpha=${frac(R, m)}$.`,
        r`**תשובה:** $${v}\pi$ סמ״ק, ו-$\alpha\approx${x}^\circ$.`,
      ],
      check: () => ({ [`{3}=${v}\\pi`]: (Math.PI * R * R * Math.sqrt(m * m - R * R)) / 3, [`\\alpha\\approx${x}`]: atan(h / R) }),
    };
  },
  "space.round/water": (d) => {
    const [a, b] = [d.int(2, 9), d.int(3, 18)];
    const x = (4 * a ** 3) / (3 * b * b);
    if (a >= b || x > 10 || (3 * b * b) / gcd(4 * a ** 3, 3 * b * b) > 10 || (a === 3 && b === 6)) return null;
    const answer = frac(4 * a ** 3, 3 * b * b);
    const v = frac(4 * a ** 3, 3);
    return {
      question: r`כדור ברזל שרדיוסו $${a}$ ס״מ נכנס כולו למים שבכלי גלילי שרדיוסו $${b}$ ס״מ. בכמה עלו פני המים?`,
      solution: [
        r`נפח הכדור: $\frac{4\pi\cdot${a ** 3}}{3}=${v}\pi$.`,
        r`המים עלו ב-$x$: $\pi\cdot${b * b}\cdot x=${v}\pi$.`,
        r`**תשובה:** $x=${answer}$ ס״מ.`,
      ],
      check: () => ({ [`x=${answer}`]: root((t) => b * b * t - (4 / 3) * a ** 3, 0, 100), [`{3}=${v}\\pi`]: (4 * Math.PI * a ** 3) / 3 }),
    };
  },
} satisfies Makers as Makers;

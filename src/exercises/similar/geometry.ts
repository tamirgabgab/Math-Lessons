import { cos, near, root } from "../checks/num";
import { dec, frac, gcd, r, sqrt, triple, whole, type Makers } from "./make";

export default {
  "geo.triangles/isosceles-angles": (d) => {
    const a = d.int(4, 27) * 4;
    const b = (180 - a) / 2;
    return {
      question: r`במשולש שווה שוקיים $ABC$ ($AB=AC$) זווית הראש היא $\sphericalangle A=${a}^\circ$. $BD$ חוצה את זווית $B$, והנקודה $D$ על $AC$. מצא את $\sphericalangle BDC$.`,
      solution: [
        r`זוויות הבסיס שוות: $\sphericalangle B=\sphericalangle C=\frac{180^\circ-${a}^\circ}{2}=${b}^\circ$.`,
        r`$BD$ חוצה זווית, ולכן $\sphericalangle DBC=${b / 2}^\circ$.`,
        r`סכום הזוויות במשולש $BDC$: $\sphericalangle BDC=180^\circ-${b / 2}^\circ-${b}^\circ$.`,
        r`**תשובה:** $\sphericalangle BDC=${180 - b / 2 - b}^\circ$.`,
      ],
      // an angle outside the triangle ABD
      check: () => ({ [`\\sphericalangle BDC=${180 - b / 2 - b}^\\circ$`]: 180 - (3 * b) / 2 === a + b / 2 }),
    };
  },
  "geo.triangles/pythagoras": (d) => {
    const [a, h, c] = triple(d, 26);
    return {
      question: r`במשולש שווה שוקיים אורך השוק $${c}$ ס״מ ואורך הבסיס $${2 * a}$ ס״מ. מצא את הגובה לבסיס ואת שטח המשולש.`,
      solution: [
        r`הגובה לבסיס הוא גם תיכון, ולכן הוא מחלק את הבסיס לקטעים של $${a}$ ס״מ.`,
        r`לפי פיתגורס: $h=\sqrt{${c}^2-${a}^2}=${h}$.`,
        r`$S=\frac{${2 * a}\cdot${h}}{2}=${a * h}$.`,
        r`**תשובה:** הגובה $${h}$ ס״מ, והשטח $${a * h}$ סמ״ר.`,
      ],
      // Heron's formula
      check: () => ({ [`}=${h}`]: Math.sqrt((c - a) * (c + a)), [`{2}=${a * h}`]: Math.sqrt((c + a) * a * a * (c - a)) }),
    };
  },
  "geo.triangles/bisector": (d) => {
    const [p, q, k, t] = [d.int(2, 6), d.int(2, 5), d.int(2, 4), d.int(1, 5)];
    if (p === q || gcd(p, q) > 1) return null;
    const [ab, ac, bc] = [p * k, q * k, (p + q) * t];
    if (bc >= ab + ac || bc <= Math.abs(ab - ac)) return null;
    return {
      question: r`במשולש $ABC$ נתון $AB=${ab}$, $AC=${ac}$, $BC=${bc}$. חוצה הזווית של $\sphericalangle A$ חותך את $BC$ בנקודה $D$. מצא את $BD$ ואת $DC$, ואת היחס בין שטחי המשולשים $ABD$ ו-$ACD$.`,
      solution: [
        r`לפי משפט חוצה הזווית: $\frac{BD}{DC}=\frac{AB}{AC}=\frac{${ab}}{${ac}}=${frac(p, q)}$.`,
        r`נסמן $BD=${p}t$ ו-$DC=${q}t$. אז $${p + q}t=${bc}$, ולכן $t=${t}$.`,
        r`למשולשים $ABD$ ו-$ACD$ גובה משותף מ-$A$, ולכן יחס השטחים שווה ליחס הבסיסים.`,
        r`**תשובה:** $BD=${p * t}$, $DC=${q * t}$, ויחס השטחים $${frac(p, q)}$.`,
      ],
      check: () => {
        // the point of the bisector, in coordinates: B at the origin and C on the axis
        const x = (ab * ab + bc * bc - ac * ac) / (2 * bc);
        const y = Math.sqrt(ab * ab - x * x);
        const [u, v] = [-x / ab + (bc - x) / ac, -y / ab - y / ac];
        const at = x - (u * y) / v;
        return { [`BD=${p * t}`]: at, [`DC=${q * t}`]: bc - at };
      },
    };
  },
  "geo.triangles/median-right": (d) => {
    const [a, b, c] = triple(d, 26);
    return {
      question: r`במשולש ישר זווית $ABC$ ($\sphericalangle C=90^\circ$) הקטע $CM$ הוא תיכון ליתר, ואורכו $${c / 2}$ ס״מ. אורך הניצב $AC$ הוא $${a}$ ס״מ. מצא את $BC$ ואת שטח המשולש $AMC$.`,
      solution: [
        r`תיכון ליתר שווה למחצית היתר, ולכן $AB=${c}$ ס״מ.`,
        r`לפי פיתגורס: $BC=\sqrt{${c}^2-${a}^2}=${b}$.`,
        r`שטח המשולש כולו: $\frac{${a}\cdot${b}}{2}=${(a * b) / 2}$.`,
        r`תיכון מחלק משולש לשני משולשים שווי שטח, ולכן שטח $AMC$ הוא $${(a * b) / 4}$.`,
        r`**תשובה:** $BC=${b}$ ס״מ, והשטח $${(a * b) / 4}$ סמ״ר.`,
      ],
      check: () => { const m = [a / 2, b / 2]; return { [`BC=${b}`]: Math.sqrt(c * c - a * a), [`והשטח $${(a * b) / 4}$`]: near((a * m[1]) / 2, (a * b) / 4) && near(Math.hypot(...m), c / 2) }; },
    };
  },
  "geo.quads/rhombus": (d) => {
    const [a, b, c] = triple(d, 26);
    return {
      question: r`אלכסוני מעוין הם $${2 * a}$ ס״מ ו-$${2 * b}$ ס״מ. מצא את צלע המעוין ואת שטחו.`,
      solution: [
        r`האלכסונים במעוין מאונכים וחוצים זה את זה, ולכן נוצר משולש ישר זווית שניצביו $${a}$ ו-$${b}$.`,
        r`הצלע היא היתר: $a=\sqrt{${a}^2+${b}^2}=${c}$.`,
        r`שטח מעוין הוא מחצית מכפלת האלכסונים: $S=\frac{${2 * a}\cdot${2 * b}}{2}=${2 * a * b}$.`,
        r`**תשובה:** הצלע $${c}$ ס״מ, והשטח $${2 * a * b}$ סמ״ר.`,
      ],
      check: () => ({ [`}=${c}`]: Math.hypot(a, b), [`{2}=${2 * a * b}`]: 4 * ((a * b) / 2) }),
    };
  },
  "geo.quads/trapezoid-midline": (d) => {
    const [x, k] = [d.int(4, 15), d.int(2, 7) * 2];
    const m = x + k / 2;
    return {
      question: r`קטע האמצעים בטרפז הוא $${m}$ ס״מ, ואחד הבסיסים גדול מהשני ב-$${k}$ ס״מ. מצא את הבסיסים.`,
      solution: [
        r`קטע האמצעים שווה למחצית סכום הבסיסים. נסמן את הקטן ב-$x$: $\frac{x+(x+${k})}{2}=${m}$.`,
        r`$2x+${k}=${2 * m}$, ולכן $x=${x}$.`,
        r`**תשובה:** $${x}$ ס״מ ו-$${x + k}$ ס״מ.`,
      ],
      check: () => ({ [`x=${x}`]: root((v) => (v + v + k) / 2 - m, 0, 100) }),
    };
  },
  "geo.quads/isosceles-trapezoid": (d) => {
    const [k, h, c] = triple(d, 17);
    const small = d.int(4, 14);
    const large = small + 2 * k;
    const e = h * h + (small + k) ** 2;
    const root2 = sqrt(e);
    if (root2 !== `\\sqrt{${e}}`) return null;
    return {
      question: r`בטרפז שווה שוקיים הבסיסים הם $${large}$ ס״מ ו-$${small}$ ס״מ, והשוק $${c}$ ס״מ. מצא את גובה הטרפז, את שטחו ואת אורך האלכסון.`,
      solution: [
        r`מורידים גבהים מקצות הבסיס הקטן. הם חותכים מהבסיס הגדול שני קטעים שווים: $\frac{${large}-${small}}{2}=${k}$.`,
        r`$h=\sqrt{${c}^2-${k}^2}=${h}$.`,
        r`$S=\frac{(${large}+${small})\cdot${h}}{2}=${((large + small) * h) / 2}$.`,
        r`האלכסון הוא יתר במשולש שניצביו $h$ ו-$${small}+${k}=${small + k}$: $\sqrt{${h}^2+${small + k}^2}=${root2}$.`,
        r`**תשובה:** הגובה $${h}$ ס״מ, השטח $${((large + small) * h) / 2}$ סמ״ר, והאלכסון $${root2}\approx${Math.sqrt(e).toFixed(2)}$ ס״מ.`,
      ],
      // Ptolemy: the square of the diagonal is the leg squared and the product of the bases
      check: () => ({ [`{2}=${((large + small) * h) / 2}`]: small * h + k * h, [`${root2}\\approx${Math.sqrt(e).toFixed(2)}`]: Math.sqrt(c * c + large * small) }),
    };
  },
  "geo.similarity/thales": (d) => {
    const [a, b, e] = [d.int(2, 9), d.int(2, 9), d.int(3, 12)];
    const x = (e * b) / a;
    if (a === b || !whole(x * 2)) return null;
    return {
      question: r`במשולש $ABC$ הקטע $DE$ מקביל ל-$BC$, כאשר $D$ על $AB$ ו-$E$ על $AC$. נתון $AD=${a}$, $DB=${b}$, $AE=${e}$. מצא את $EC$.`,
      solution: [
        r`לפי משפט תאלס: $\frac{AD}{DB}=\frac{AE}{EC}$.`,
        r`$\frac{${a}}{${b}}=\frac{${e}}{EC}$.`,
        r`**תשובה:** $EC=\frac{${e}\cdot${b}}{${a}}=${x}$.`,
      ],
      // the whole side AC is to AE as AB is to AD
      check: () => ({ [`{${a}}=${x}`]: (e * (a + b)) / a - e }),
    };
  },
  "geo.similarity/area-ratio": (d) => {
    const [p, q, k] = [d.int(1, 5), d.int(1, 5), d.int(1, 6)];
    if (gcd(p, q) > 1 || p + q < 3) return null;
    const [s, n] = [k * p * p, p + q];
    const all = k * n * n;
    return {
      question: r`במשולש $ABC$ הקטע $DE$ מקביל ל-$BC$, כאשר $D$ על $AB$ ו-$E$ על $AC$, ו-$AD:DB=${p}:${q}$. שטח המשולש $ADE$ הוא $${s}$. מצא את שטח הטרפז $DBCE$.`,
      solution: [
        r`המשולשים $ADE$ ו-$ABC$ דומים. יחס הדמיון: $\frac{AD}{AB}=${frac(p, n)}$.`,
        r`יחס השטחים: $\left(${frac(p, n)}\right)^2=${frac(p * p, n * n)}$, ולכן שטח $ABC$ הוא $${s}\cdot${frac(n * n, p * p)}=${all}$.`,
        r`**תשובה:** $${all}-${s}=${all - s}$.`,
      ],
      // the trapezoid by its bases and its height, when BC = 1 and the height of ABC is h
      check: () => { const h = (2 * s * n * n) / (p * p); return { [`${all}-${s}=${all - s}`]: ((1 + p / n) / 2) * h * (q / n) }; },
    };
  },
  "geo.similarity/trapezoid-diagonals": (d) => {
    const [p, q, m, k] = [d.int(1, 5), d.int(2, 7), d.int(2, 4), d.int(1, 4)];
    if (p >= q || gcd(p, q) > 1) return null;
    const [s, t, side] = [k * p * p, k * q * q, k * p * q];
    if (s < 2) return null;
    return {
      question: r`בטרפז $ABCD$ ($AB\parallel CD$) האלכסונים נחתכים בנקודה $O$. נתון $AB=${p * m}$, $CD=${q * m}$, ושטח המשולש $ABO$ הוא $${s}$. מצא את שטח הטרפז.`,
      solution: [
        r`$\triangle ABO\sim\triangle CDO$ לפי שתי זוויות מתחלפות. יחס הדמיון: $\frac{${p * m}}{${q * m}}=${frac(p, q)}$.`,
        r`יחס השטחים הוא $${frac(p * p, q * q)}$, ולכן שטח $CDO$ הוא $${s}\cdot${frac(q * q, p * p)}=${t}$.`,
        r`$BO:OD=${p}:${q}$. למשולשים $ABO$ ו-$ADO$ גובה משותף מ-$A$, ולכן שטח $ADO$ הוא $${s}\cdot${frac(q, p)}=${side}$.`,
        r`באותה דרך שטח $BCO$ הוא $${side}$.`,
        r`**תשובה:** $${s}+${t}+${side}+${side}=${s + t + 2 * side}$.`,
      ],
      check: () => {
        // heights of the two triangles from their areas and bases
        const [h1, h2] = [(2 * s) / (p * m), ((2 * s) / (p * m)) * (q / p)];
        return { [`+${side}=${s + t + 2 * side}`]: ((p * m + q * m) * (h1 + h2)) / 2 };
      },
    };
  },
  "geo.circle/central": (d) => {
    const a = d.int(25, 85) * 2;
    return {
      question: r`במעגל שמרכזו $O$, הזווית המרכזית $\sphericalangle AOB$ היא $${a}^\circ$. הנקודה $C$ על הקשת הגדולה $AB$. מצא את $\sphericalangle ACB$ ואת $\sphericalangle OAB$.`,
      solution: [
        r`זווית היקפית שווה למחצית הזווית המרכזית שנשענת על אותה קשת: $\sphericalangle ACB=${a / 2}^\circ$.`,
        r`$OA=OB$, רדיוסים. לכן המשולש $OAB$ שווה שוקיים: $\sphericalangle OAB=\frac{180^\circ-${a}^\circ}{2}=${90 - a / 2}^\circ$.`,
        r`**תשובה:** $${a / 2}^\circ$ ו-$${90 - a / 2}^\circ$.`,
      ],
      check: () => {
        // C at the far end: the cosine of the angle between CA and CB
        const [x, y] = [Math.sin(((a / 2) * Math.PI) / 180), 1 + cos(a / 2)];
        return { [`$${a / 2}^\\circ$ ו-$${90 - a / 2}^\\circ$`]: near((y * y - x * x) / (x * x + y * y), cos(a / 2), 1e-9) };
      },
    };
  },
  "geo.circle/chord-distance": (d) => {
    const [a, b, c] = triple(d, 26);
    return {
      question: r`במעגל שרדיוסו $${c}$ ס״מ, מיתר נמצא במרחק $${a}$ ס״מ מהמרכז. מצא את אורך המיתר.`,
      solution: [
        r`האנך מהמרכז למיתר חוצה אותו.`,
        r`מחצית המיתר: $\sqrt{${c}^2-${a}^2}=${b}$.`,
        r`**תשובה:** $${2 * b}$ ס״מ.`,
      ],
      check: () => ({ [`}=${b}`]: root((x) => x * x + a * a - c * c, 0, 100) }),
    };
  },
  "geo.circle/cyclic": (d) => {
    const a = d.int(12, 75);
    if (a === 45) return null;
    return {
      question: r`המרובע $ABCD$ חסום במעגל, ו-$AB$ הוא קוטר. נתון $\sphericalangle BAC=${a}^\circ$. מצא את $\sphericalangle ABC$ ואת $\sphericalangle ADC$.`,
      solution: [
        r`זווית היקפית שנשענת על קוטר היא ישרה: $\sphericalangle ACB=90^\circ$.`,
        r`$\sphericalangle ABC=180^\circ-90^\circ-${a}^\circ=${90 - a}^\circ$.`,
        r`במרובע חסום זוויות נגדיות משלימות ל-$180^\circ$: $\sphericalangle ADC=180^\circ-${90 - a}^\circ=${90 + a}^\circ$.`,
        r`**תשובה:** $${90 - a}^\circ$ ו-$${90 + a}^\circ$.`,
      ],
      // the arc BC is 2a, so the arc ABC that D looks at is 180 + 2a
      check: () => ({ [`=${90 + a}^\\circ`]: (180 + 2 * a) / 2, [`=${90 - a}^\\circ`]: (180 - 2 * a) / 2 }),
    };
  },
  "geo.circle/inscribed-circle": (d) => {
    const [a, b, c] = triple(d);
    const s = (a * b) / 2;
    const q = (a + b - c) / 2;
    const [x, y] = [a / 2 - q, b / 2 - q];
    const e = x * x + y * y;
    return {
      question: r`במשולש ישר זווית הניצבים הם $${a}$ ו-$${b}$. מצא את רדיוס המעגל החוסם, את רדיוס המעגל החסום, ואת המרחק בין מרכזיהם.`,
      solution: [
        r`היתר: $\sqrt{${a}^2+${b}^2}=${c}$. היתר הוא קוטר של המעגל החוסם, ולכן $R=${c / 2}$.`,
        r`שטח המשולש: $\frac{${a}\cdot${b}}{2}=${s}$. הוא שווה גם ל-$\frac{r\cdot(${a}+${b}+${c})}{2}=${(a + b + c) / 2}r$, ולכן $r=${q}$.`,
        r`נשים את הזווית הישרה בראשית. מרכז החוסם הוא אמצע היתר, $(${a / 2},${b / 2})$. מרכז החסום במרחק $${q}$ מכל ניצב, כלומר $(${q},${q})$.`,
        r`המרחק: $\sqrt{(${a / 2}-${q})^2+(${b / 2}-${q})^2}=\sqrt{${dec(e)}}$.`,
        r`**תשובה:** $R=${c / 2}$, $r=${q}$, והמרחק $\sqrt{${dec(e)}}\approx${Math.sqrt(e).toFixed(2)}$.`,
      ],
      // Euler: the square of the distance is R(R − 2r)
      check: () => ({ [`r=${q}`]: (a * b) / (a + b + c), [`\\approx${Math.sqrt(e).toFixed(2)}`]: Math.sqrt((c / 2) * (c / 2 - 2 * q)) }),
    };
  },
} satisfies Makers as Makers;

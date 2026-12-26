import { acos, near, root } from "../checks/num";
import { dec, frac, plus, r, sqrt, terms, type Dice, type Makers } from "./make";

type V = [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V) => Math.sqrt(dot(a, a));
const add = (a: V, b: V, k = 1): V => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
const tex = (a: readonly (number | string)[]) => `(${a.join(",")})`;
/** Vectors with a whole length, in any order and with any signs. */
const WHOLE = [[1, 2, 2], [2, 3, 6], [0, 3, 4], [1, 4, 8], [4, 4, 7], [2, 6, 9], [2, 4, 4], [0, 6, 8]] as const;
function whole(d: Dice, list: readonly (readonly number[])[] = WHOLE): V {
  const v = [...d.pick(list)];
  v.sort(() => d.int(0, 1) - 0.5);
  return v.map((x) => (x ? x * d.pick([1, 1, -1]) : 0)) as V;
}
const point = (d: Dice, n = 5): V => [d.int(-n, n), d.int(-n, n), d.int(-n, n)];
/** 1+4+4 */
const squares = (v: V) => v.map((x) => x * x).join("+");
/** The plane ax+by+cz+d. */
const plane = (n: V, c: number) => terms([[n[0], "x"], [n[1], "y"], [n[2], "z"], [c, ""]]);

export default {
  "vec.basics/length-angle": (d) => {
    const [a, b] = [whole(d), whole(d)];
    const [p, q, s] = [len(a), len(b), dot(a, b)];
    if (!s || Math.abs(s) === p * q) return null;
    const x = acos(s / p / q).toFixed(2);
    return {
      question: r`נתונים הווקטורים $\underline a=${tex(a)}$ ו-$\underline b=${tex(b)}$. מצא את אורכיהם, את המכפלה הסקלרית ואת הזווית ביניהם.`,
      solution: [
        r`$|\underline a|=\sqrt{${squares(a)}}=${p}$, $|\underline b|=\sqrt{${squares(b)}}=${q}$.`,
        r`$\underline a\cdot\underline b=${a[0] * b[0]}${plus(a[1] * b[1])}${plus(a[2] * b[2])}=${s}$.`,
        r`$\cos\alpha=\frac{${s}}{${p}\cdot${q}}=${frac(s, p * q)}$.`,
        r`**תשובה:** אורכים $${p}$ ו-$${q}$, מכפלה $${s}$, וזווית $\alpha\approx${x}^\circ$.`,
      ],
      // by the law of cosines
      check: () => ({ [`\\alpha\\approx${x}`]: acos((p * p + q * q - len(add(a, b, -1)) ** 2) / (2 * p * q)), [`}=${p}`]: Math.hypot(...a) }),
    };
  },
  "vec.basics/perpendicular": (d) => {
    const [a, b, k, c] = [d.signed(6), d.signed(6), d.signed(5), d.signed(4)];
    const e = -((a + b) * k) / c;
    if (a + b === 0 || !Number.isInteger(e) || Math.abs(e) > 15) return null;
    return {
      question: r`מצא את $k$ שעבורו הווקטורים $(k,${b},${c})$ ו-$(${a},k,${e})$ מאונכים.`,
      solution: [
        r`וקטורים מאונכים כשהמכפלה הסקלרית היא אפס: $${terms([[a, "k"], [b, "k"], [c * e, ""]])}=0$.`,
        r`**תשובה:** $k=${k}$.`,
      ],
      check: () => ({ [`k=${k}`]: root((x) => (a + b > 0 ? 1 : -1) * dot([x, b, c], [a, x, e]), -50, 50) }),
    };
  },
  "vec.basics/parallelogram": (d) => {
    const [A, B, C] = [point(d), point(d, 6), point(d, 7)];
    const u = add(C, B, -1);
    const D = add(A, u);
    const w = add(B, A, -1);
    if (u.some((x) => !x) || w.every((x, i) => near(x * u[0], w[0] * u[i]))) return null;
    const M = [0, 1, 2].map((i) => dec((A[i] + C[i]) / 2));
    return {
      question: r`שלושה קדקודים של מקבילית $ABCD$ הם $A${tex(A)}$, $B${tex(B)}$, $C${tex(C)}$. מצא את $D$ ואת נקודת החיתוך של האלכסונים.`,
      solution: [
        r`במקבילית $\overrightarrow{AD}=\overrightarrow{BC}=${tex(u)}$.`,
        r`$D=A+${tex(u)}=${tex(D)}$.`,
        r`האלכסונים חוצים זה את זה, ולכן הנקודה היא אמצע $AC$.`,
        r`**תשובה:** $D${tex(D)}$, והחיתוך $\left(${M.join(",\\ ")}\right)$.`,
      ],
      check: () => ({ [`D${tex(D)}`]: [0, 1, 2].every((i) => near(B[i] + D[i], A[i] + C[i]) && near((B[i] + D[i]) / 2, +M[i])) }),
    };
  },
  "vec.basics/right-triangle": (d) => {
    const [A, u, v] = [point(d, 4), whole(d), [d.int(-5, 5), d.int(-5, 5), d.int(-6, 6)] as V];
    if (dot(u, v) || v.some((x) => !x) || u.some((x) => !x)) return null;
    const [B, C, q] = [add(A, u), add(A, v), dot(v, v)];
    const [p, side] = [len(u), sqrt(q)];
    const area = (p * Math.sqrt(q)) / 2;
    return {
      question: r`קדקודי משולש הם $A${tex(A)}$, $B${tex(B)}$, $C${tex(C)}$. הוכח שהמשולש ישר זווית, ומצא את שטחו.`,
      solution: [
        r`$\overrightarrow{AB}=${tex(u)}$, $\overrightarrow{AC}=${tex(v)}$.`,
        r`$\overrightarrow{AB}\cdot\overrightarrow{AC}=${u[0] * v[0]}${plus(u[1] * v[1])}${plus(u[2] * v[2])}=0$, ולכן הזווית ב-$A$ ישרה. מ.ש.ל`,
        r`$|\overrightarrow{AB}|=${p}$, $|\overrightarrow{AC}|=${side}$.`,
        r`**תשובה:** $S=\frac{${p}\cdot${side}}{2}\approx${area.toFixed(2)}$.`,
      ],
      check: () => { const w = add(C, B, -1); return { "הזווית ב-$A$ ישרה": near(dot(w, w), dot(u, u) + dot(v, v)), [`\\approx${area.toFixed(2)}`]: Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2 }; },
    };
  },
  "vec.lines/two-points": (d) => {
    const [A, u, k, on] = [point(d, 5), [d.signed(4), d.signed(4), d.signed(5)] as V, d.pick([2, 3, -1, -2]), d.int(0, 2) > 0];
    const [B, C] = [add(A, u), add(A, u, k)];
    if (!on) C[2] += d.signed(3);
    const at = (i: number) => `${A[i]}${plus(k * u[i])}=${A[i] + k * u[i]}`;
    return {
      question: r`כתוב הצגה פרמטרית של הישר שעובר בנקודות $A${tex(A)}$ ו-$B${tex(B)}$, ובדוק אם $C${tex(C)}$ עליו.`,
      solution: [
        r`וקטור כיוון: $\overrightarrow{AB}=${tex(u)}$.`,
        r`$\underline x=${tex(A)}+t${tex(u)}$.`,
        r`$${terms([[A[0], ""], [u[0], "t"]])}=${C[0]}$ נותן $t=${k}$. בודקים: $${at(1)}$ ו-$${at(2)}${on ? "" : r`\neq${C[2]}`}$. ${on ? "מתאים" : "לא מתאים"}.`,
        r`**תשובה:** $\underline x=${tex(A)}+t${tex(u)}$, והנקודה $C$ ${on ? "על הישר" : "לא על הישר"}.`,
      ],
      check: () => {
        const w = add(C, A, -1);
        const flat = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]].every((x) => !x);
        return { [`t=${k}`]: (C[0] - A[0]) / u[0], [on ? "$C$ על הישר" : "$C$ לא על הישר"]: flat === on };
      },
    };
  },
  "vec.lines/mutual": (d) => {
    const [A, u, m, t, off] = [point(d, 5), [d.signed(3), d.signed(4), d.signed(3)] as V, d.pick([2, 3, -1, -2]), d.pick([1, 2, 3, -1, -2]), d.int(0, 2) > 0];
    const [w, B] = [u.map((x) => x * m) as V, add(A, u, t)];
    if (off) B[2] += d.signed(4);
    const third = A[2] + t * u[2];
    return {
      question: r`קבע את המצב ההדדי של הישרים $\underline x=${tex(A)}+t${tex(u)}$ ו-$\underline x=${tex(B)}+s${tex(w)}$.`,
      solution: [
        r`$${tex(w)}=${m === -1 ? "-" : m}${tex(u)}$, ולכן הכיוונים מקבילים.`,
        r`בודקים אם $${tex(B)}$ על הישר הראשון: $${terms([[A[0], ""], [u[0], "t"]])}=${B[0]}$ נותן $t=${t}$. גם $${A[1]}${plus(t * u[1])}=${B[1]}$, ${off ? "אבל" : "וגם"} $${A[2]}${plus(t * u[2])}=${third}${off ? r`\neq${B[2]}` : ""}$.`,
        off ? r`**תשובה:** הישרים מקבילים ולא מתלכדים.` : r`**תשובה:** הנקודה משותפת, ולכן הישרים מתלכדים.`,
      ],
      check: () => {
        const v = add(B, A, -1);
        const flat = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]].every((x) => !x);
        return { [`t=${t}`]: (B[0] - A[0]) / u[0], [off ? "מקבילים ולא מתלכדים" : "ולכן הישרים מתלכדים"]: flat === !off };
      },
    };
  },
  "vec.planes/normal": (d) => {
    const [P, n] = [[d.signed(5), d.signed(5), d.signed(5)] as V, [d.int(1, 5), d.signed(5), d.signed(5)] as V];
    const c = -dot(P, n);
    const free = `${plane(n, 0)}+d`;
    return {
      question: r`מצא את משוואת המישור שעובר בנקודה $${tex(P)}$ ומאונך לווקטור $${tex(n)}$.`,
      solution: [
        r`הווקטור הוא הנורמל, ולכן המישור הוא $${free}=0$.`,
        r`מציבים את הנקודה: $${n[0] * P[0]}${plus(n[1] * P[1])}${plus(n[2] * P[2])}+d=0$, ולכן $d=${c}$.`,
        r`**תשובה:** $${plane(n, c)}=0$.`,
      ],
      check: () => {
        // two directions in the plane
        const [u, v]: V[] = [[n[1], -n[0], 0], [0, n[2], -n[1]]];
        return { [`$${plane(n, c)}=0$`]: [P, add(P, u), add(P, v), add(add(P, u, 2), v, -3)].every((Q) => dot(Q, n) + c === 0) };
      },
    };
  },
  "vec.planes/distance": (d) => {
    const [n, P, k] = [whole(d, [[1, 2, 2], [2, 3, 6], [1, 4, 8], [4, 4, 7], [2, 4, 4]]), [d.signed(5), d.signed(5), d.signed(5)] as V, d.signed(9)];
    const [L, top] = [len(n), dot(n, P) + k];
    if (!top) return null;
    return {
      question: r`מצא את המרחק של הנקודה $${tex(P)}$ מהמישור $${plane(n, k)}=0$.`,
      solution: [
        r`$$d=\frac{|${n[0] * P[0]}${plus(n[1] * P[1])}${plus(n[2] * P[2])}${plus(k)}|}{\sqrt{${squares(n)}}}=\frac{${Math.abs(top)}}{${L}}$$`,
        r`**תשובה:** $d=${frac(Math.abs(top), L)}$.`,
      ],
      // the foot of the perpendicular
      check: () => { const t = -top / (L * L); return { [`d=${frac(Math.abs(top), L)}`]: Math.hypot(...n.map((x) => x * t)) }; },
    };
  },
  "vec.planes/three-points": (d) => {
    const [a, b, c] = [d.int(1, 6), d.int(1, 6), d.int(1, 6)];
    if (new Set([a, b, c]).size < 3) return null;
    const lcm = (x: number, y: number) => { let z = x; while (z % y) z += x; return z; };
    const m = lcm(lcm(a, b), c);
    const n: V = [m / a, m / b, m / c];
    return {
      question: r`מצא את משוואת המישור שעובר בנקודות $A(${a},0,0)$, $B(0,${b},0)$, $C(0,0,${c})$, ואת נפח הפירמידה $OABC$.`,
      solution: [
        r`המישור $ax+by+cz=1$, והנקודות על הצירים נותנות $a=${frac(1, a)}$, $b=${frac(1, b)}$, $c=${frac(1, c)}$.`,
        r`כופלים ב-$${m}$: $${plane(n, 0)}=${m}$.`,
        r`$OA,OB,OC$ מאונכים זה לזה, ולכן $V=\frac13\cdot\frac{${a}\cdot${b}}{2}\cdot${c}=${frac(a * b * c, 6)}$.`,
        r`**תשובה:** $${plane(n, -m)}=0$, והנפח $${frac(a * b * c, 6)}$.`,
      ],
      check: () => {
        // the volume by the area of ABC and its distance from the origin
        const area = Math.hypot(b * c, a * c, a * b) / 2;
        return { [`\\cdot${c}=${frac(a * b * c, 6)}`]: (area * (m / len(n))) / 3, [`$${plane(n, -m)}=0$`]: n[0] * a === m && n[1] * b === m && n[2] * c === m };
      },
    };
  },
} satisfies Makers as Makers;

import { evaluate, parseExpr } from "../investigate/expr";
import { recognize, recognizeSquare } from "../investigate/numeric";

/** Reads what a teacher types in a small field: 1/2, √3, 2π, 30.5, 3sqrt(2). null = not a number. */
export function readNumber(raw: string): number | null {
  const s = raw.trim().replace(/°/g, "").replace(/√\s*(\d+(?:\.\d+)?|\([^)]*\))/g, (_, x: string) => `sqrt(${x.replace(/^\(|\)$/g, "")})`).replace(/√/g, "sqrt").replace(/\bpi\b/g, "π").replace(/\be\b/g, "ℯ");
  if (!s) return null;
  try {
    const v = evaluate(parseExpr(s), {});
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

/** The number typed in a field, or an error in Hebrew that names the field. */
export const need = (raw: string, name: string): number => {
  const v = readNumber(raw);
  if (v === null) throw new Error(raw.trim() ? `לא הצלחתי לקרוא את "${raw}" בשדה ${name}. אפשר לכתוב למשל 1/2 או √3` : `חסר ערך בשדה ${name}`);
  return v;
};

/** Largest square dividing n. */
function splitSquare(n: number): [number, number] {
  let out = 1;
  for (let k = 2; k * k <= n; k++) while (n % (k * k) === 0) {
    n /= k * k;
    out *= k;
  }
  return [out, n];
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** Like need, but ∞ is a legal answer. */
export const bound = (raw: string, name: string): number => {
  const m = /^\s*([+-]?)\s*(∞|inf|infinity|oo|אינסוף)\s*([+-]?)\s*$/i.exec(raw);
  return m ? (m[1] === "-" || m[3] === "-" ? -Infinity : Infinity) : need(raw, name);
};

export interface Nice {
  latex: string;
  text: string;
  exact: boolean;
}

/** 0.75 → 3/4, 3.4641… → 2√3, 2.0943… → 2π/3, otherwise rounded. */
export function nice(v: number, digits = 3): Nice {
  if (Number.isNaN(v)) return { latex: "?", text: "?", exact: false };
  if (Math.abs(v) < 1e-12) return { latex: "0", text: "0", exact: true };
  const r = recognize(v);
  if (r) {
    const m = /^(-?)(\d*) ?(π?)(?: \/ (\d+))?$/.exec(r)!;
    const top = `${m[2]}${m[3]}`;
    const latexTop = `${m[2]}${m[3] ? " \\pi" : ""}`.trim();
    return m[4]
      ? { latex: `${m[1]}\\frac{${latexTop}}{${m[4]}}`, text: `${m[1]}${top}/${m[4]}`, exact: true }
      : { latex: `${m[1]}${latexTop}`, text: `${m[1]}${top}`, exact: true };
  }
  const square = recognizeSquare(v);
  const q = square && !square.includes("π") ? /^(\d+)(?: \/ (\d+))?$/.exec(square) : null;
  if (q && Number(q[1]) < 1e5 && Number(q[2] ?? 1) < 5000) {
    const den = Number(q[2] ?? 1);
    const [out, inner] = splitSquare(Number(q[1]) * den);
    const g = gcd(out, den);
    const [a, b] = [out / g, den / g];
    const sign = v < 0 ? "-" : "";
    const latex = `${a === 1 ? "" : a}\\sqrt{${inner}}`;
    const text = `${a === 1 ? "" : a}√${inner}`;
    return b === 1 ? { latex: sign + latex, text: sign + text, exact: true } : { latex: `${sign}\\frac{${latex}}{${b}}`, text: `${sign}${text}/${b}`, exact: true };
  }
  const rounded = String(Number(v.toFixed(digits)));
  return { latex: rounded, text: rounded, exact: false };
}

/** Like nice(), but keeps short decimals: 1.05 stays 1.05. For exercises written with decimals. */
export function decimal(v: number, digits = 4): Nice {
  const rounded = Number(v.toFixed(digits));
  return Math.abs(v - rounded) < 1e-12 * Math.max(1, Math.abs(v)) ? { latex: String(rounded), text: String(rounded), exact: true } : nice(v, digits);
}

/** "x = 2√3" or "x ≈ 1.234". */
export const equals = (name: string, v: number, unit = "") => {
  const n = nice(v);
  return `${name} ${n.exact ? "=" : "\\approx"} ${n.latex}${unit}`;
};

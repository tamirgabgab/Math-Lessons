import { readNumber } from "../draw/nice";
import type { Step } from "../linalg/answers";
import type { Skeleton } from "../probability/shapes";
import type { SimId, SimState } from "../sim/types";

/**
 * The tools of physics are lists of questions. A question is a list of fields and a function that writes the solution,
 * so mechanics and electricity share one panel. Every number is in SI units.
 */
export type Values = Record<string, string>;
export interface FieldDef {
  key: string;
  label: string;
  start: string;
  /** A choice and not a number. */
  options?: readonly (readonly [string, string])[];
  /** May be left empty. */
  optional?: boolean;
  /** A long text, over the whole width. */
  wide?: boolean;
  hint?: string;
}
export interface Answer {
  question: string;
  steps: Step[];
  verified: boolean;
  note?: string;
  figure?: Skeleton[];
  /** A drawing of what is given, so there is nothing to cover. */
  open?: boolean;
  sim?: { id: SimId; state: SimState };
}
export interface Task {
  id: string;
  title: string;
  /** Said under the title: what may be left empty, what "?" means. */
  hint?: string;
  /** Beyond the Bagrut. */
  uni?: boolean;
  fields: FieldDef[];
  examples: [string, Values][];
  solve: (g: Given) => Answer;
}
export interface Subject { id: string; title: string; tasks: Task[] }

/** A number, with a letter for thousands or millionths if there is one: 2.2k, 100u. */
export function readSi(raw: string): number | null {
  const s = raw.trim().replace(/−/g, "-").replace(/[×x*·]\s*10\s*\^\s*\(?(-?\d+)\)?/, "e$1");
  if (!s) return null;
  if (Number.isFinite(Number(s))) return Number(s);
  const m = /^(.*\d)\s*([kKMmuμµnp])$/.exec(s);
  const scale: Record<string, number> = { k: 1e3, K: 1e3, M: 1e6, m: 1e-3, u: 1e-6, μ: 1e-6, µ: 1e-6, n: 1e-9, p: 1e-12 };
  if (m && Number.isFinite(Number(m[1]))) return Number((Number(m[1]) * scale[m[2]]).toPrecision(12));
  return readNumber(s);
}

/** What was typed in the fields. */
export class Given {
  constructor(private fields: readonly FieldDef[], private values: Values) {}
  text(key: string): string {
    return this.values[key] ?? this.fields.find((f) => f.key === key)?.start ?? "";
  }
  private label(key: string) {
    return this.fields.find((f) => f.key === key)?.label ?? key;
  }
  /** null when the field is empty. */
  maybe(key: string): number | null {
    const raw = this.text(key);
    if (!raw.trim()) return null;
    const v = readSi(raw);
    if (v === null) throw new Error(`לא הצלחתי לקרוא את "${raw}" בשדה ${this.label(key)}. אפשר לכתוב למשל 2.5, 1/2 או 3e-6`);
    return v;
  }
  num(key: string): number {
    const v = this.maybe(key);
    if (v === null) throw new Error(`חסר ערך בשדה ${this.label(key)}`);
    return v;
  }
  positive(key: string): number {
    const v = this.num(key);
    if (v <= 0) throw new Error(`הערך בשדה ${this.label(key)} צריך להיות חיובי`);
    return v;
  }
  /** Zero or more. An empty field is `empty`. */
  least(key: string, empty = 0): number {
    const v = this.maybe(key) ?? empty;
    if (v < 0) throw new Error(`הערך בשדה ${this.label(key)} לא יכול להיות שלילי`);
    return v;
  }
}

/** Four digits are enough in physics; very large and very small numbers are written with a power of ten. */
export function amount(v: number): string {
  if (Math.abs(v) < 1e-300) return "0";
  const r = Number(v.toPrecision(4));
  const size = Math.abs(r);
  if (size >= 1e5 || size < 1e-3) {
    let e = Math.floor(Math.log10(size) + 1e-12);
    let m = Number((r / 10 ** e).toPrecision(4));
    if (Math.abs(m) >= 10) [m, e] = [m / 10, e + 1];
    return `${m === 1 ? "" : m === -1 ? "-" : `${m}\\cdot `}10^{${e}}`;
  }
  return String(r);
}
/** A round-off such as 1e-16 is zero next to numbers of ordinary size. */
export const tidy = (v: number, size = 1) => (Math.abs(v) < 1e-9 * Math.max(size, 1e-300) ? 0 : v);
export const isExact = (v: number) => Math.abs(Number(v.toPrecision(4)) - v) <= 1e-9 * Math.abs(v);
/** In a product or after a minus, a negative number needs brackets, and a power of ten too when it is raised. */
export const br = (v: number) => (v < 0 ? `(${amount(v)})` : amount(v));
export const sq = (v: number) => (v < 0 || amount(v).includes("cdot") || amount(v).startsWith("10^") ? `(${amount(v)})^2` : `${amount(v)}^2`);
/** The unit as it's printed: upright, after a small space. */
export const unit = (u: string) => (!u ? "" : u === "°" ? "^{\\circ}" : `\\,\\mathrm{${u.replace(/Ω/g, "\\Omega ").replace(/μ/g, "\\mu ").replace(/·/g, "\\cdot ").trim()}}`);
export const of = (v: number, u: string) => `${amount(v)}${unit(u)}`;
/** "=5 m/s", or "≈5.477 m/s" when digits were dropped. */
export const is = (v: number, u = "") => `${isExact(v) ? "=" : "\\approx "}${of(v, u)}`;

const PREFIX: [number, string][] = [[1e9, "G"], [1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "μ"], [1e-9, "n"], [1e-12, "p"]];
/** The number and the unit with the prefix that makes it easy to read: 2.2 kΩ, 47 μF. */
export function scaled(v: number, u: string): [number, string] {
  if (!v) return [0, u];
  const size = Math.abs(Number(v.toPrecision(4)));
  const [scale, name] = PREFIX.find(([s]) => size >= s) ?? PREFIX[PREFIX.length - 1];
  // 0.2 A stays as it is
  return size >= 0.1 && size < 1 ? [v, u] : [Number((v / scale).toPrecision(12)), name + u];
}
export const pre = (v: number, u: string) => of(...scaled(v, u));
export const isPre = (v: number, u: string) => is(...scaled(v, u));
/** The same, inside a Hebrew sentence. */
export const say = (v: number, u: string) => `$${of(v, u)}$`;
export const sayPre = (v: number, u: string) => `$${pre(v, u)}$`;

export const rad = (deg: number) => (deg * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;
export const same = (a: number, b: number, size = 0) => Math.abs(a - b) <= 1e-7 * (Math.abs(a) + Math.abs(b) + size) + 1e-300;
/** sin 30° without the round-off. */
export const sin = (d: number) => tidy(Math.sin(rad(d)));
export const cos = (d: number) => tidy(Math.cos(rad(d)));

/** The field of g, the same in all the questions. */
export const G_FIELD: FieldDef = { key: "g", label: "g (מ׳/ש²)", start: "10" };

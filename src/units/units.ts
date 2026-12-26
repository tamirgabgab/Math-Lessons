/** Units as powers of the basic ones: m, kg, s, A, K, mol. A radian is a number without a unit. Pure. */
export type Dim = readonly number[];
const BASIC = ["m", "kg", "s", "A", "K", "mol"] as const;

export const NONE: Dim = [0, 0, 0, 0, 0, 0];
export const times = (a: Dim, b: Dim, k = 1): Dim => a.map((x, i) => x + k * b[i]);
export const power = (a: Dim, n: number): Dim => a.map((x) => x * n);
export const same = (a: Dim, b: Dim) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);
export const isNone = (a: Dim) => same(a, NONE);

const basic = (i: number): Dim => BASIC.map((_, k) => (k === i ? 1 : 0));
const UNITS: Record<string, Dim> = Object.fromEntries(BASIC.map((u, i) => [u, basic(i)]));
const define = (name: string, from: string) => { UNITS[name] = parseUnit(from)!; };

/** m/s^2, kg*m^2/s, N·m²/kg², \frac{N\cdot m^2}{kg^2}. Null when it can't be read. */
export function parseUnit(raw: string): Dim | null {
  let s = raw
    .replace(/\\(?:mathrm|text)\s*\{([^{}]*)\}/g, "$1")
    .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "($1)/($2)")
    .replace(/\\cdot|·|\\times|×/g, "*")
    .replace(/\\Omega|Ω|Ω/g, "ohm")
    .replace(/\\,|\\ |\s+/g, " ")
    .replace(/[²³]/g, (c) => (c === "²" ? "^2" : "^3"))
    .replace(/\^\s*\{([^{}]*)\}/g, "^$1")
    .trim();
  if (!s) return null;
  const product = (): Dim | null => {
    let out = factor();
    while (out) {
      const [, sign] = /^\s*([*/ ])/.exec(s) ?? [];
      if (!sign || /^\s*(\)|$)/.test(s)) break;
      const by = /^\s*\//.test(s) ? -1 : 1;
      s = s.replace(/^\s*[*/]?\s*/, "");
      const next = factor();
      out = next && times(out, next, by);
    }
    return out;
  };
  const factor = (): Dim | null => {
    s = s.trimStart();
    let base: Dim | null;
    if (s[0] === "(") {
      s = s.slice(1);
      base = product();
      if (!s.trimStart().startsWith(")")) return null;
      s = s.trimStart().slice(1);
    } else {
      const [name] = /^(?:1(?![\d.])|[A-Za-z]+)/.exec(s) ?? [];
      if (!name) return null;
      base = name === "1" ? NONE : (UNITS[name] ?? null);
      s = s.slice(name.length);
    }
    const p = /^\s*\^\s*(-?\d+(?:\.\d+)?)/.exec(s);
    if (p) s = s.slice(p[0].length);
    return base && (p ? power(base, Number(p[1])) : base);
  };
  const out = product();
  return out && !s.trim() ? out : null;
}

UNITS.rad = NONE;
define("Hz", "1/s"); define("N", "kg*m/s^2"); define("J", "N*m"); define("W", "J/s"); define("Pa", "N/m^2");
define("C", "A*s"); define("V", "J/C"); define("ohm", "V/A"); define("S", "A/V"); define("F", "C/V");
define("T", "N/(A*m)"); define("Wb", "T*m^2"); define("H", "Wb/A"); define("VA", "W"); define("eV", "J");
// only what they measure counts here, and not how big they are
define("km", "m"); define("cm", "m"); define("mm", "m"); define("g", "kg"); define("h", "s"); define("min", "s"); define("kWh", "J"); define("kJ", "J"); define("mA", "A"); define("L", "m^3");

/** The unit as it's written on a page. */
export const unitText = (unit: string) => (unit === "1" ? "בלי יחידה" : unit.replace(/\^2/g, "²").replace(/\^3/g, "³").replace(/\*/g, "·").replace(/ohm/g, "Ω"));
export const unitLatex = (unit: string) => {
  const [, above, below] = /^([^/]+)\/\(?([^/()]+)\)?$/.exec(unit) ?? [];
  const tex = (s: string) => s.replace(/\*/g, "\\cdot ").replace(/ohm/g, "\\Omega ").replace(/\^(\d+)/g, "^{$1}").trim();
  return `\\mathrm{${above ? `\\frac{${tex(above)}}{${tex(below)}}` : tex(unit)}}`;
};

/** Names that are better than a product of basic units, by how common they are. */
const KNOWN = ["m", "s", "kg", "A", "K", "mol", "m/s", "m/s^2", "N", "J", "W", "Pa", "C", "V", "ohm", "F", "T", "Wb", "H", "Hz", "kg*m/s", "N/m", "N/C", "m^2", "m^3", "m^2/s^2", "kg*m^2", "kg*m^2/s", "C/m", "C/m^2", "C/m^3", "N*m^2/C^2", "N*m^2/kg^2", "J/K", "kg/m^3", "kg/s", "ohm*m", "A/m^2", "F/m", "J/m^3"];
/** The simplest way to write what a formula measures. */
export function unitOf(d: Dim): string {
  if (isNone(d)) return "1";
  const known = KNOWN.find((u) => same(parseUnit(u)!, d));
  if (known) return known;
  const part = (sign: 1 | -1) => BASIC.flatMap((u, i) => {
    const p = Number((sign * d[i]).toFixed(3));
    return p > 0 ? [p === 1 ? u : `${u}^${p}`] : [];
  });
  const [above, below] = [part(1), part(-1)];
  return `${above.join("*") || "1"}${below.length ? `/${below.length > 1 ? `(${below.join("*")})` : below[0]}` : ""}`;
}

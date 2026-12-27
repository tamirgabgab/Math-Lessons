import { valuesOf } from "../calc/decimals";
import { lettersIn } from "../calc/read";
import { evaluate } from "../investigate/expr";
import { isBreak, readParts, withoutColors, write } from "../math/parts";
import { NoWay } from "../steps/common";
import { dimOf, readUnit, same, sizeOf, type Factors } from "./units";

/** 72 km/h is 20 m/s, with the fractions that lead there and a line through every unit that cancels. Pure. */

export interface Quantity {
  /** v=, or nothing. */
  head: string;
  /** The number as it's written, and its value. */
  tex: string;
  value: number;
  unit: Factors;
}

/** The number and the unit at the end of a line. `loose`: also a unit of one letter that isn't upright, 5m. */
export function quantityIn(latex: string, loose = true): Quantity | null {
  try {
    const all = readParts(withoutColors(latex));
    if (all.some(isBreak)) return null;
    const row = all.filter((p) => p.kind !== "space");
    const signs = row.flatMap((p, i) => (p.kind === "relation" ? [i] : []));
    const last = signs[signs.length - 1] ?? -1;
    if (signs.some((i) => !/^(?:=|\\approx)$/.test(row[i].pieces[0]))) return null;
    const side = row.slice(last + 1);
    for (let i = 1; i < side.length; i++) {
      const written = write(side.slice(i));
      const unit = readUnit(written);
      if (!unit?.length) continue;
      if (!loose && !/\\(?:mathrm|text|operatorname)/.test(written) && unit.every(([name]) => name.length < 2)) return null;
      const tex = write(side.slice(0, i));
      if (/\\circ|°/.test(tex)) return null; // 25°C isn't 25 coulombs
      const [e, other] = valuesOf(tex);
      const value = evaluate(e, {});
      if (other || lettersIn(e).length || !Number.isFinite(value)) return null;
      return { head: signs.length ? write(row.slice(0, signs[0])) + write([row[last]]) : "", tex, value, unit };
    }
  } catch { /* not a number with a unit */ }
  return null;
}

// ---------- writing ----------

const digitsOf = (v: number) => v.toExponential().split("e")[0].replace(/\D/g, "").length;
const tidy = (v: number) => Number(v.toPrecision(12));
/** 3600, and 3.6·10⁶ when it's long. */
function numberTex(v: number): string {
  const size = Math.abs(v);
  if (!v || (size >= 1e-4 && size < 1e6)) return String(v);
  const [m, p] = v.toExponential().split("e");
  return `${m === "1" ? "" : `${m}\\cdot `}10^{${Number(p)}}`;
}
const SHORT = 6;
const isShort = (v: number) => digitsOf(tidy(v)) <= SHORT;

type Struck = (name: string) => boolean;
const nothing: Struck = () => false;
/** The unit as a fraction. What cancels is struck out. */
function unitTex(unit: Factors, struck: Struck = nothing): string {
  const side = (sign: 1 | -1) => unit.filter(([, p]) => p * sign > 0).map(([name, p]) => {
    const tex = `\\mathrm{${name.replace(/^u(?=.)/, "\\mu ").replace("ohm", "\\Omega ").trim()}}${p * sign === 1 ? "" : `^{${p * sign}}`}`;
    return struck(name) ? `\\cancel{${tex}}` : tex;
  }).join("\\cdot ");
  const [above, below] = [side(1), side(-1)];
  return below ? `\\frac{${above || "1"}}{${below}}` : above;
}
/** The unit as it's typed: kg*m/s^2 */
export function typedUnit(unit: Factors): string {
  const side = (sign: 1 | -1) => unit.filter(([, p]) => p * sign > 0).map(([name, p]) => (p * sign === 1 ? name : `${name}^${p * sign}`));
  const [above, below] = [side(1), side(-1)];
  return `${above.join("*") || "1"}${below.length ? `/${below.length > 1 ? `(${below.join("*")})` : below[0]}` : ""}`;
}

// ---------- converting ----------

/** Both measure the same. A radian has no dimension, but 10 rad/s isn't 10 Hz. */
const alike = (a: Factors, b: Factors) => same(dimOf(a), dimOf(b)) && a.some(([name]) => name === "rad") === b.some(([name]) => name === "rad");

/** How many of the basic units there are in one. A litre isn't a cubic metre. */
const whole = (unit: Factors) => unit.reduce((k, [name, p]) => { const { of, size } = sizeOf(name)!; return k * (size * (of === "L" ? 1e-3 : 1)) ** p; }, 1);

/** The units one by one: km with m, and h with s. null: they don't stand one against the other. */
function pairs(from: Factors, to: Factors): { from: string; to: string; power: number }[] | null {
  if (from.length !== to.length) return null;
  const kinds = (unit: Factors) => unit.map(([name]) => sizeOf(name)!.of);
  if (new Set(kinds(from)).size !== from.length || new Set(kinds(to)).size !== to.length) return null;
  const out = from.map(([name, power], i) => ({ from: name, power, to: to.find(([other, p]) => p === power && sizeOf(other)!.of === kinds(from)[i])?.[0] }));
  return out.every((x): x is { from: string; to: string; power: number } => x.to !== undefined) ? out : null;
}

/** 1000 m / 1 km: there are k of the new unit in one of the old. */
function fraction(k: number, to: string, from: string, power = 1): string {
  const up = k >= 1 ? isShort(k) || !isShort(1 / k) : !isShort(1 / k);
  const [a, b] = up ? [`${numberTex(tidy(k))}\\,${to}`, `1\\,${from}`] : [`1\\,${to}`, `${numberTex(tidy(1 / k))}\\,${from}`];
  const tex = power > 0 ? `\\frac{${a}}{${b}}` : `\\frac{${b}}{${a}}`;
  return Math.abs(power) === 1 ? tex : `\\left(${tex}\\right)^{${Math.abs(power)}}`;
}

/** The line under the quantity, in the unit that was typed. */
export function convert({ head, tex, value, unit }: Quantity, typed: string): string {
  const to = readUnit(typed);
  if (!to?.length) throw new NoWay("לא מכיר את היחידה הזאת. כותבים למשל m/s, או kg*m^2");
  if (!alike(unit, to)) throw new NoWay(`$${unitTex(unit)}$ ו-$${unitTex(to)}$ לא מודדים אותו דבר`);
  if (typedUnit(unit) === typedUnit(to)) throw new NoWay("זו היחידה שכבר כתובה");
  const steps = pairs(unit, to)?.filter((x) => x.from !== x.to);
  const struck: Struck = steps ? (name) => steps.some((x) => x.from === name) : () => true;
  const fractions = steps
    ? steps.map((x) => fraction(sizeOf(x.from)!.size / sizeOf(x.to)!.size, unitTex([[x.to, 1]]), unitTex([[x.from, 1]], struck), x.power))
    : [fraction(whole(unit) / whole(to), unitTex(to), unitTex(unit, struck))];
  const result = tidy((value * whole(unit)) / whole(to));
  const exact = isShort(result);
  return `${head}${tex}\\,${unitTex(unit, struck)}${fractions.map((f) => `\\cdot ${f}`).join("")}${exact ? "=" : "\\approx "}${numberTex(exact ? result : Number(result.toPrecision(4)))}\\,${unitTex(to)}`;
}

/** Units that are offered, by how common they are. */
const COMMON = ["m/s", "km/h", "m", "cm", "mm", "km", "s", "min", "h", "kg", "g", "ton", "J", "kJ", "kWh", "eV", "W", "kW", "N", "Pa", "kPa", "atm", "m^2", "cm^2", "km^2", "m^3", "cm^3", "L", "mL", "kg/m^3", "g/cm^3", "m/s^2", "A", "mA", "V", "mV", "kV", "ohm", "kohm", "C", "uC", "nC", "F", "uF", "nF", "H", "mH", "T", "mT", "Hz", "kHz", "MHz"];
const MOST = 5;
/** What the quantity can be converted to, the basic unit first. */
export function unitsFor({ unit }: Quantity): string[] {
  const own = typedUnit(unit);
  const basic = typedUnit(unit.map(([name, p]): Factors[number] => { const { of } = sizeOf(name)!; return of === "L" ? ["m", 3 * p] : [of, p]; }));
  const others = COMMON.filter((u) => alike(readUnit(u)!, unit));
  return [...new Set([basic, ...others])].filter((u) => u !== own).slice(0, MOST);
}

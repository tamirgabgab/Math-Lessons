import { nice, readNumber } from "../draw/nice";
import { angleTo, arcPoints, arcThrough, at, turn, written as short, type Arc, type Point } from "../instruments/geometry";
import { latexName, plainName } from "../math/names";
import { texOfText } from "./collect";
import { joinTerms } from "../linalg/field";
import { gcd, isSumTex } from "../steps/common";
import { isRight, type Drawing, type LabelSpot } from "./labels";

/** A sector of a circle, or the segment that its chord cuts. Pure. Angles of an `Arc` are in degrees on the screen, and here its sweep is always positive. */

export interface SectorText {
  segment: boolean;
  radians: boolean;
  /** A letter. "" is the size that it really has. */
  angle: string;
  /** What is written on the radius: a number or a letter. */
  r: string;
}

const RAD = Math.PI / 180;

/** The line around it, which also keeps where it is: moving or resizing it on the board never makes that wrong. */
export function outlineOf(arc: Arc, segment: boolean): Point[] {
  const line = arcPoints(arc);
  return segment ? [...line, line[0]] : [arc.c, ...line, arc.c];
}
export function arcOf(outline: readonly Point[], segment: boolean): Arc | null {
  const line = segment ? outline.slice(0, -1) : outline.slice(1, -1);
  if (line.length < 3) return null;
  const arc = arcThrough(line);
  // after a reflection it goes the other way
  return arc && arc.sweep < 0 ? { ...arc, from: angleTo(arc.c, line[line.length - 1]), sweep: -arc.sweep } : arc;
}
/** From one place on the circle to another, the short way. null when they are the same. */
export function between(circle: Pick<Arc, "c" | "r">, from: number, to: number): Arc | null {
  const sweep = turn(to - from);
  return Math.abs(sweep) < 0.5 ? null : { ...circle, from: sweep < 0 ? to : from, sweep: Math.abs(sweep) };
}
/** The rest of the circle. */
export const rest = (arc: Arc): Arc => ({ ...arc, from: arc.from + arc.sweep, sweep: 360 - arc.sweep });

const sizeOf = (sweep: number) => Number(sweep.toFixed(4));
/** The angle as it's drawn: 60°, or π/3. */
export const angleText = (sweep: number, radians: boolean) => (radians ? nice(sizeOf(sweep) * RAD, 2).text : `${short(sweep, 1)}°`);

/** What is written in the angle: the letter, or the size. */
export const shownAngle = (sweep: number, { angle, radians }: SectorText) => angle || angleText(sweep, radians);

/** What was typed for the angle: a new size in degrees, or a letter. A π or a ° says what it is, whatever is chosen. Throws a message for the teacher. */
export function readAngle(typed: string, radians: boolean): { sweep?: number; angle: string } {
  const text = typed.trim();
  if (!text) return { angle: "" };
  const value = readNumber(text.replace(",", "."));
  if (value === null) return { angle: plainName(text) };
  const inRadians = /π|pi/.test(text) || (radians && !text.includes("°"));
  const sweep = inRadians ? value / RAD : value;
  if (!(sweep > 0 && sweep < 360)) throw new Error(inRadians ? "זווית ברדיאנים היא בין 0 ל-2π, למשל π/3" : "הזווית היא בין 0 ל-360 מעלות");
  return { sweep, angle: "" };
}

/** What is drawn over the colour: the radii, the chord, the mark of the angle, and the two texts. */
export function drawingsOf(arc: Arc, sector: SectorText): { lines: Drawing[]; marks: Drawing[] } {
  const { segment, r } = sector;
  const ends = [arc.from, arc.from + arc.sweep].map((d) => at(arc.c, arc.r, d));
  const radii: Drawing["lines"] = ends.map((p) => ({ points: [arc.c, p], ...(segment ? { dashed: true as const } : {}) }));
  const size = Math.min(28, arc.r * 0.35);
  const text = shownAngle(arc.sweep, sector);
  const right = isRight(text) || text === "π/2";
  const corner = [arc.from, arc.from + 90].map((d) => at(arc.c, size * 0.6, d));
  const mark = right ? [corner[0], { x: corner[0].x + corner[1].x - arc.c.x, y: corner[0].y + corner[1].y - arc.c.y }, corner[1]] : arcPoints({ ...arc, r: size });
  const beside = (from: Point, degrees: number, off: number): LabelSpot => ({ key: "", kind: "side", from, way: at({ x: 0, y: 0 }, 1, degrees), off, dot: from });
  const middle = arc.from + arc.sweep / 2;
  return {
    lines: [{ lines: [...radii, ...(segment ? [{ points: ends }] : [])] }],
    marks: [
      { lines: [{ points: mark }], ...(right ? {} : { text: { spot: beside(at(arc.c, size, middle), middle, 5), value: text } }) },
      // on the side of the radius that isn't coloured
      ...(r ? [{ lines: [], text: { spot: beside(at(arc.c, arc.r / 2, arc.from), arc.from - 90, 5), value: plainName(r) } }] : []),
    ],
  };
}

const inBrackets = (tex: string) => `\\left(${tex}\\right)`;
/** x + 1 in a product, or after sin. */
const factor = (tex: string) => (isSumTex(tex) || tex.startsWith("-") ? inBrackets(tex) : tex);
/** 37° is 37π/180, and an angle that isn't whole has enough digits for what is calculated from it. */
function radiansTex(sweep: number): string {
  const { latex, exact } = nice(sweep * RAD, 4);
  if (exact || !Number.isInteger(sweep)) return latex;
  const d = gcd(sweep, 180);
  return `\\frac{${sweep / d}\\pi}{${180 / d}}`;
}
/** The length of the arc and the area, with the numbers in them. */
export function equationsOf(sweep: number, { segment, radians, angle, r }: SectorText): string[] {
  const turned = sizeOf(sweep) * RAD;
  const typed = r.replace(",", ".");
  const R = readNumber(typed);
  const written = R === null ? latexName(r.trim() || "r") : texOfText(typed)!;
  const radius = factor(written);
  const squared = `${/^([\d.]+|(\\[a-z]+|[a-zA-Z])\s*(_\{[^}]*\})?)$/.test(written) ? written : inBrackets(written)}^{2}`;
  const a = angle ? latexName(angle) : radians ? radiansTex(sizeOf(sweep)) : short(sweep, 2);
  // a number after anything needs a sign
  const times = R === null && !/^\d/.test(written) ? " " : "\\cdot ";
  const part = `\\frac{${a}}{360}\\cdot `;
  const length = radians ? `${factor(a)}${times}${radius}` : `${part}2\\pi${times}${radius}`;
  const sector = radians ? `\\frac{1}{2}${angle && R === null && !/^\d/.test(a) ? "" : "\\cdot "}${factor(a)}${times}${squared}` : `${part}\\pi${times}${squared}`;
  const sine = `\\sin ${factor(a)}${radians || angle ? "" : "^{\\circ}"}`;
  const area = segment ? `${sector}-\\frac{1}{2}${times}${squared}${times}${sine}` : sector;
  /** = the exact value, and about how much it is. `tail` is the power of a radius that is a letter. */
  const value = (terms: readonly number[], tail: string): string => {
    if (angle) return "";
    const parts = terms.map((t) => nice(t)).filter((n) => n.latex !== "0");
    const total = short(terms.reduce((s, t) => s + t, 0), 3);
    const exact = parts.every((n) => n.exact) ? joinTerms(parts.map((n) => n.latex)) : null;
    const about = exact === total ? "" : `\\approx ${total}${tail}`;
    return `${exact === null ? "" : `=${tail && parts.length > 1 ? `\\left(${exact}\\right)` : exact}${tail}`}${about}`;
  };
  const size = R ?? 1;
  const tail = (power: string) => (R === null ? `${times}${power}` : "");
  const lengthValue = radians && R === null ? "" : value([turned * size], tail(radius));
  return [`\\ell=${length}${lengthValue}`, `S=${area}${value([turned, ...(segment ? [-Math.sin(turned)] : [])].map((x) => (x * size ** 2) / 2), tail(squared))}`];
}

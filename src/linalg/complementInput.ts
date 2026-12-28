import type { El } from "./cases";
import { equationTex, type Setup } from "./complement";
import { Q, sub, type Rat } from "./field";
import { systemTex, readVectors } from "./input";
import { spanTex, VARIABLES, vectorTex } from "./matrix";
import { integral, polynomialTex, standard } from "./orthogonal";
import { equationsIn, linearForm, readValue } from "./read";

/** What is typed in the panel of the orthogonal complement. */
export interface Given {
  space: "tuple" | "poly";
  by: "vectors" | "equations";
  text: string;
  v: string;
  /** Of polynomials: the space is all of those up to this degree. */
  degree: string;
  from: string;
  to: string;
}

export function setupFrom({ space, by, text, v, degree, from, to }: Given): { told: string; setup: Setup } {
  const poly = space === "poly";
  const top = Number(degree);
  if (poly && (!Number.isInteger(top) || top < 1 || top > 5)) throw new Error("המעלה היא מספר שלם מ-1 עד 5");
  if (poly && by === "equations" && top > 3) throw new Error("כש-U נתון לפי משוואות, המעלה היא עד 3");
  const { s, sets } = readVectors("R", space, by === "vectors" ? [v, text] : [v], ["v", "הווקטורים שפורשים את U"]);
  if (s.letter) throw new Error("כאן אפשר להכניס רק מספרים, בלי פרמטר");
  if (sets[0].length !== 1) throw new Error("ב-v צריך להיות וקטור אחד");
  const n = poly ? top + 1 : sets[0][0].length;
  const pad = (x: El[]): El[] => {
    if (x.slice(n).some((c) => !Q.isZero(c))) throw new Error(`יש פולינום שהמעלה שלו גדולה מ-${top}. מגדילים את "מעלה עד"`);
    return Array.from({ length: n }, (_, i) => x[i] ?? Q.zero);
  };
  const vector = pad(sets[0][0]);
  let given: Setup["given"];
  if (by === "vectors") given = { vectors: sets[1].map(pad) };
  else {
    const lines = equationsIn(text).map((l) => l.split("="));
    if (!lines.length || lines.some((l) => l.length !== 2 || !l[0].trim() || !l[1].trim())) throw new Error(`כותבים משוואה בכל שורה, למשל ${poly ? "a+b+c=0" : "x+y-z=0"}`);
    const letters = poly ? ["a", "b", "c", "d"].slice(0, n) : VARIABLES(n, n > 4 || /x_?\{?\d/.test(text));
    const typed = letters.map((x) => x.replace(/[{}]/g, "")); // x_1, as the reader writes it
    const rows = lines.map(([l, r]) => {
      let row: Rat[];
      try {
        row = linearForm(Q, `${l}-(${r})`, typed);
      } catch (e) {
        const message = (e as Error).message;
        throw new Error(message.includes("לינארי") ? message : `במשוואה ${l.trim()}=${r.trim()} מותרים רק ${typed.join(", ")}, ${poly ? "המקדמים של הפולינום" : `כי ב-v יש ${n} רכיבים`}`);
      }
      if (row[n].n) throw new Error("כדי ש-U יהיה תת-מרחב, האיבר החופשי בכל משוואה צריך להיות 0");
      return row.slice(0, n);
    });
    given = { equations: rows, names: letters };
  }
  const [a, b] = poly ? [from, to].map((t) => readValue(Q, t)) : [Q.zero, Q.one];
  if (sub(Q, b, a).n <= 0n) throw new Error("הקצה השמאלי של הקטע צריך להיות קטן מהימני");
  const write = poly ? polynomialTex : (x: readonly El[]) => vectorTex(Q, x);
  const inner = poly ? integral(a, b, polynomialTex) : standard(Q);
  const where = poly ? `במרחב הפולינומים עד מעלה $${top}$, עם המכפלה הפנימית $\\langle p,q\\rangle = \\int_{${Q.tex(a)}}^{${Q.tex(b)}} p(x)q(x)\\,dx$, נתון` : "נתון";
  const U = "vectors" in given ? `U = ${spanTex(given.vectors, write)}` : `U:\\ ${given.equations.length > 1 ? systemTex(Q, given.equations, given.names) : equationTex(given.equations[0], given.names)}`;
  return { told: `${where} $${U}$${poly && "equations" in given ? `, כאשר $p(x) = ${given.names.map((l, i) => (i ? `${l}x${i > 1 ? `^${i}` : ""}` : l)).join("+")}$` : ""}, ו-$v = ${write(vector)}$.`, setup: { given, v: vector, inner, write, plain: !poly } };
}

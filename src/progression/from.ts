import { constant, scaled, total, type Poly } from "../analysis/poly";
import { bin, variable, type Expr } from "../investigate/expr";
import { close, Notes, NoWay, tex, whole } from "../steps/common";
import { ALL, solvePoly } from "../steps/equation";
import { base, eq, namesOf, paren, readForm, show, valueOf, W, type Kind } from "./givens";

/** S_n > 100, a_n < 0: from which n. q > 0: which of the sequences. */
export type Rel = "<" | ">" | "\\le " | "\\ge ";
export interface Bound { L: Expr; rel: Rel; R: Expr; latex: string }
const FLIP: Record<Rel, Rel> = { "<": ">", ">": "<", "\\le ": "\\ge ", "\\ge ": "\\le " };
const RELS: Record<string, Rel> = { "<": "<", ">": ">", "≤": "\\le ", "≥": "\\ge ", "<=": "\\le ", ">=": "\\ge " };
const n = variable("n");
const isN = (e: Expr) => [...namesOf(e)].some((v) => v === "n" || v.endsWith("_{n}"));

/** Takes the inequalities out of a list of data or of questions. */
export function splitBounds(text: string, kind: Kind): { rest: string; bounds: Bound[] } {
  const parts = text.split(/[;\n]|,(?!\d)/).map((s) => s.trim()).filter(Boolean);
  const bounds: Bound[] = [];
  const rest = parts.filter((p) => {
    const m = /^([^<>≤≥]+?)\s*(<=|>=|≤|≥|<|>)\s*([^<>≤≥=]+)$/.exec(p);
    if (!m) {
      if (/[<>≤≥]/.test(p)) throw new NoWay(`לא הצלחתי לקרוא את "${p}". אי־שוויון כותבים כמו S_n>100`);
      return true;
    }
    // a_n of an infinite sequence is allowed here: from which place are the terms smaller than 0.01
    const read = (s: string) => readForm(s, kind === "inf" && /_\{?n/.test(s) ? "geo" : kind);
    const [a, b] = [read(m[1]), read(m[3])];
    const rel = RELS[m[2]];
    const swap = isN(b) && !isN(a);
    const [L, R, r] = swap ? [b, a, FLIP[rel]] : [a, b, rel];
    if (isN(R) || (isN(L) && !(L.t === "var" && /^[aS]_\{n\}$/.test(L.name)))) throw new NoWay("אי־שוויון עם n כותבים כמו S_n>100 או a_n<0, עם מספר בצד השני");
    bounds.push({ L, rel: r, R, latex: `${show(L)}${r}${show(R)}` });
    return false;
  });
  return { rest: rest.join("; "), bounds };
}
export const hasPlace = (b: Bound) => isN(b.L);
/** 1/10000 and not a decimal that is too small to be written. */
const T = (v: number) => (v > 0 && v < 1 && Math.abs(1 / v - Math.round(1 / v)) < 1e-6 / v ? `\\frac{1}{${Math.round(1 / v)}}` : W(v));
const holds = (a: number, rel: Rel, b: number) => (close(a, b) ? rel.endsWith("e ") : rel === ">" || rel === "\\ge " ? a > b : a < b);
export const fitsBound = (b: Bound, kind: Kind, a1: number, step: number) => holds(valueOf(b.L, kind, a1, step), b.rel, valueOf(b.R, kind, a1, step));

/** Every natural n for which a_n or S_n is on the right side of the number. */
export function fromWhich(b: Bound, kind: Kind, a: number, s: number, notes: Notes): { answer: string; verified: boolean } {
  const c = valueOf(b.R, kind, a, s);
  const term = b.L.t === "var" && b.L.name.startsWith("a");
  const name = show(b.L);
  const { rel } = b;
  const isNumber = b.R.t === "num" || !namesOf(b.R).size;
  if (!isNumber) notes.aside("המספר שמשווים אליו", `${show(b.R)}${eq(c)}`);
  const formula = (k: number) => (kind === "arith" ? (term ? a + (k - 1) * s : (k * (2 * a + (k - 1) * s)) / 2) : term ? a * s ** (k - 1) : Math.abs(s - 1) < 1e-12 ? a * k : (a * (s ** k - 1)) / (s - 1));
  let edges: number[] = [];
  let real = "";

  if (kind === "arith" || Math.abs(s - 1) < 1e-12) {
    const d = kind === "arith" ? s : 0;
    const right = term ? `${W(a)}+(n-1)\\cdot ${paren(d)}` : `\\frac{n\\left(2\\cdot ${paren(a)}+(n-1)\\cdot ${paren(d)}\\right)}{2}`;
    notes.say(`מציבים בנוסחה של $${name}$`, `${kind === "arith" ? right : term ? W(a) : `${W(a)}n`}${rel}${W(c)}`);
    let p: Poly = term ? [a - d - c, d] : [-2 * c, 2 * a - d, d];
    while (p.length && Math.abs(p[p.length - 1]) < 1e-12) p = p.slice(0, -1);
    if (p.length > 1) {
      const up = p[p.length - 1] < 0;
      const q = whole(p.map((x) => (up ? -x : x) + 0));
      const r = up ? FLIP[rel] : rel;
      notes.say(`${p.length > 2 ? "כופלים ב-2, פותחים סוגריים ומסדרים" : "מסדרים"}${up ? ". כשכופלים במספר שלילי הסימן מתהפך" : ""}`, `${tex(total(q.map((k, i) => scaled(k, i ? (i === 1 ? n : bin("^", n, constant(i))) : constant(1))).reverse()))}${r}0`);
      if (q.length === 2) {
        edges = [-q[0] / q[1]];
        real = `n${r}${W(edges[0])}`;
        notes.say("מבודדים את $n$", real);
      } else {
        const inner = new Notes();
        const x = solvePoly(q, "n", inner);
        notes.steps.push(...inner.steps.map((t) => ({ ...t, why: t.why && `השוויון: ${t.why}` })));
        edges = x === ALL ? [] : x.map((v) => v.value).sort((u, v) => u - v);
        const outside = r === ">" || r === "\\ge ";
        const [lo, hi] = x === ALL ? [] : [...x].sort((u, v) => u.value - v.value).map((v) => tex(v.expr));
        if (edges.length === 2) {
          real = outside ? `n${FLIP[r]}${lo}\\quad\\lor\\quad n${r}${hi}` : `${lo}${r}n${r}${hi}`;
          notes.aside(outside ? "הפרבולה מחייכת, ולכן הביטוי חיובי מחוץ לשורשים" : "הפרבולה מחייכת, ולכן הביטוי שלילי בין השורשים", real);
        } else if (!edges.length) notes.tell(`לפרבולה אין נקודות חיתוך עם הציר והיא מחייכת, ולכן הביטוי תמיד חיובי ואי־השוויון ${outside ? "נכון תמיד" : "לא מתקיים אף פעם"}.`);
      }
    }
  } else {
    if (s < 0) {
      const values = Array.from({ length: 6 }, (_, i) => `${name.replace("n", String(i + 1))}${eq(formula(i + 1))}`);
      notes.aside(`המנה שלילית, ולכן ${term ? "הסימנים של האיברים מתחלפים" : "הסכומים עולים ויורדים לסירוגין"}. אין כאן "החל מאיזה $n$" אחד, אלא תשובה נפרדת למקומות הזוגיים ולאי־זוגיים`, values.join(",\\ "));
      return { answer: "", verified: true };
    }
    const power = term ? "n-1" : "n";
    // a·q^{n−1} against c, or a(qⁿ − 1)/(q − 1) against c
    const k = term ? a : a / (s - 1);
    const t = term ? c / a : 1 + c / k;
    const r = k < 0 ? FLIP[rel] : rel;
    notes.say(`מציבים בנוסחה של $${name}$`, `${term ? `${paren(a)}\\cdot ${base(s)}^{n-1}` : `\\frac{${W(a)}\\left(${base(s)}^{n}-1\\right)}{${W(s)}-1}`}${rel}${W(c)}`);
    notes.say(`מבודדים את החזקה${k < 0 ? `. מחלקים במספר שלילי ($${term ? W(a) : `\\frac{${W(a)}}{${W(s)}-1}`}$), ולכן הסימן מתהפך` : ""}`, `${base(s)}^{${power}}${r}${T(t)}`);
    if (t <= 1e-13) notes.tell(`חזקה של מספר חיובי תמיד חיובית, ולכן אי־השוויון ${r === ">" || r === "\\ge " ? "נכון לכל $n$" : "לא מתקיים אף פעם"}.`);
    else {
      const x = Math.log(t) / Math.log(s);
      const down = s < 1;
      const f = down ? FLIP[r] : r;
      const ln = `\\frac{\\ln ${T(t)}}{\\ln ${paren(s)}}`;
      notes.say(`מוציאים $\\ln$ משני האגפים ומחלקים ב-$\\ln ${paren(s)}$${down ? ". הוא שלילי, ולכן הסימן מתהפך" : ""}`, `${power}${f}${ln}${Math.abs(x - Math.round(x)) < 1e-9 ? `=${Math.round(x)}` : `\\approx ${Number(x.toPrecision(6))}`}`);
      edges = [term ? x + 1 : x];
      real = `n${f}${Number(edges[0].toPrecision(6))}`;
      if (term) notes.say("ולכן", real);
    }
  }

  // between two edges the answer doesn't change, so a few numbers near each of them are enough
  const spots = [...new Set([1, ...edges.flatMap((e) => [-1, 0, 1, 2].map((i) => Math.floor(e + 1e-9) + i))])].filter((k) => k >= 1).sort((x, y) => x - y);
  const good = (k: number) => holds(formula(k), rel, c);
  const runs: [number, number][] = [];
  spots.forEach((k, i) => {
    if (!good(k)) return;
    const last = runs[runs.length - 1];
    if (last && i && last[1] === spots[i - 1] && good(spots[i - 1])) last[1] = k;
    else runs.push([k, k]);
  });
  const end = spots[spots.length - 1];
  const direct = (k: number) => k > 3000 || holds(valueOf(b.L, kind === "inf" ? "geo" : kind, a, s, k), rel, c) === good(k);
  const verified = spots.every(direct) && [3, 10, 40].every(direct);
  if (!runs.length) {
    notes.tell("אין $n$ טבעי שמתאים.");
    return { answer: `${b.latex}:\\ n\\in\\varnothing`, verified };
  }
  const line = (x: number, y: number) => (y === end ? (x === 1 ? "n\\ge 1" : `n\\ge ${x}`) : x === y ? `n=${x}` : `${x}\\le n\\le ${y}`);
  const answer = runs.map(([x, y]) => line(x, y)).join("\\ \\lor\\ ");
  const all = runs.length === 1 && runs[0][0] === 1 && runs[0][1] === end;
  notes.aside("$n$ הוא מספר טבעי, ולכן", answer);
  if (all) notes.tell("אי־השוויון מתקיים **לכל** $n$ טבעי.");
  else {
    const [x, y] = runs[0];
    const near = x > 1 ? [x - 1, x] : [y, y + 1];
    notes.aside("בודקים את שני הערכים הסמוכים", near.map((k) => `${name.replace("n", String(k)).replace(/_\{?(\d+)\}?/, "_{$1}")}${eq(formula(k))}${holds(formula(k), rel, c) ? "\\ \\checkmark" : "\\ \\times"}`).join(",\\quad "));
    if (runs.length === 1) notes.tell(x > 1 && y === end ? (term ? `האיבר הראשון שמתאים הוא במקום **${x}**.` : `צריך לחבר לפחות **${x}** איברים.`) : x === 1 ? `אי־השוויון מתקיים עד $n=${y}$, כולל.` : `אי־השוויון מתקיים רק בין $n=${x}$ ל-$n=${y}$.`);
  }
  return { answer: `${b.latex}:\\ ${answer}`, verified };
}

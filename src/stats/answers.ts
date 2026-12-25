import type { Answer } from "../draw/answers";
import { decimal, equals, nice } from "../draw/nice";
import { conditionalProbability, eventProbability, eventRange, show4, type Distribution, type Event, type EventKind } from "./distributions";
import { normalCdf } from "./special";

const num = (v: number) => decimal(v).latex;

/** "≥" is typed as "at least", so every event has a formula and words. */
export function eventText(e: Event, noun = ""): { latex: string; words: string } {
  const a = num(e.a);
  const latex = e.kind === "eq" ? `X=${a}` : e.kind === "le" ? `X\\le ${a}` : e.kind === "ge" ? `X\\ge ${a}` : `${a}\\le X\\le ${num(e.b!)}`;
  const words = e.kind === "eq" ? `בדיוק $${a}$${noun}` : e.kind === "le" ? `לכל היותר $${a}$${noun}` : e.kind === "ge" ? `לפחות $${a}$${noun}` : `בין $${a}$ ל-$${num(e.b!)}$${noun}`;
  return { latex, words };
}

const wrapSum = (terms: string[]) => (terms.length === 1 ? terms[0] : `\\left(${terms.join("+")}\\right)`);

/** How the probability is worked out by hand, up to the final number. "" when there is no short way. */
export function way(d: Distribution, e: Event): string {
  const [from, to] = eventRange(e);
  const [lo, hi] = d.support;
  if (d.id === "normal") {
    const s = Math.sqrt(d.variance);
    const z = (x: number) => `\\frac{${num(x)}-${d.mean < 0 ? `(${num(d.mean)})` : num(d.mean)}}{${num(s)}}`;
    const phi = (x: number) => `\\Phi\\left(${show4((x - d.mean) / s)}\\right)`;
    if (e.kind === "le") return `=P\\left(Z\\le ${z(to)}\\right)=${phi(to)}`;
    if (e.kind === "ge") return `=1-P\\left(Z\\le ${z(from)}\\right)=1-${phi(from)}`;
    return `=${phi(to)}-${phi(from)}`;
  }
  if (d.kind === "continuous") {
    const F = d.latex.cdf;
    // outside the support the probability is seen without a calculation
    const a = Math.max(from, lo);
    const b = Math.min(to, hi);
    if (b <= a) return "";
    if (d.id === "uniform") return `=\\frac{${num(b)}-${a < 0 ? `(${num(a)})` : num(a)}}{${num(hi - lo)}}`;
    if (!F) return `=\\int_{${num(a)}}^{${b === Infinity ? "\\infty" : num(b)}}f(x)\\,dx`;
    if (d.id === "exponential") {
      const tail = (x: number) => F(num(x)).replace(/^1-/, "");
      if (b === Infinity) return a > 0 ? `=${tail(a)}` : "";
      return a > 0 ? `=F(${num(b)})-F(${num(a)})=${tail(a)}-${tail(b)}` : `=${F(num(b))}`;
    }
    return `=F(${num(b)})-F(${num(a)})`;
  }
  const at = d.latex.at!;
  const first = Math.max(Math.ceil(from), lo);
  const last = Math.min(Math.floor(to), hi);
  if (last < first) return "";
  // P(X ≥ k) of a geometric: the first k − 1 trials failed
  if (d.id === "geometric" && last === Infinity && first > 1) return `=${d.latex.cdf!(String(first - 1)).replace(/^1-/, "")}`;
  const size = last - first + 1;
  if (size === 1) return `=${at(first)}`;
  const list = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => `P(X=${a + i})`);
  if (size <= 3) return `=${list(first, last).join("+")}`;
  const missing = [...(first > lo ? list(lo, Math.min(first - 1, lo + 4)) : []), ...(last < hi && Number.isFinite(hi) ? list(Math.max(last + 1, hi - 4), hi) : [])];
  const outside = first - lo + (last < hi ? (Number.isFinite(hi) ? hi - last : Infinity) : 0);
  if (outside > 0 && outside <= 3) return `=1-${wrapSum(missing)}`;
  return `=\\sum_{k=${first}}^{${last === Infinity ? "\\infty" : last}}P(X=k)`;
}

const approx = (v: number) => {
  const n = nice(v);
  return n.exact && n.latex.length < 24 ? `=${n.latex}${/frac/.test(n.latex) ? `\\approx ${show4(v)}` : ""}` : `\\approx ${show4(v)}`;
};

/** All the hidden results of the calculator, in the order a solution is written. */
export function distributionAnswers(d: Distribution, e: Event, given: Event | null, p: number | null): Answer[] {
  const A = eventText(e);
  const value = eventProbability(d, e);
  const intro = `$X\\sim ${d.latex.name}$. `;
  const out: Answer[] = [
    { id: "law", title: "ההתפלגות", answer: `$X\\sim ${d.latex.name}$\n$$${d.latex.law}$$` },
    { id: "p", title: "ההסתברות", question: `${intro}חשב את $P(${A.latex})$.`, answer: `$P(${A.latex})${way(d, e)}${approx(value)}$` },
  ];
  if (given) {
    const B = eventText(given);
    const c = conditionalProbability(d, e, given);
    const memory =
      c && e.kind === "ge" && given.kind === "ge" && e.a > given.a && given.a > d.support[0] && (d.id === "exponential" || d.id === "geometric")
        ? d.id === "exponential"
          ? `\nחוסר זיכרון: זה שווה ל-$P(X\\ge ${num(e.a - given.a)})$.`
          : `\nחוסר זיכרון: זה שווה ל-$P(X>${num(e.a - given.a)})$.`
        : "";
    out.push({
      id: "cond",
      title: "הסתברות מותנית",
      question: `${intro}ידוע ש-$${B.latex}$. חשב את $P(${A.latex}\\mid ${B.latex})$.`,
      answer: c === null ? "ההסתברות של התנאי היא 0, ולכן ההסתברות המותנית לא מוגדרת." : `$P(${A.latex}\\mid ${B.latex})=\\frac{P(${A.latex}\\,\\cap\\,${B.latex})}{P(${B.latex})}\\approx\\frac{${show4(c.both)}}{${show4(c.given)}}\\approx ${show4(c.value)}$${memory}`,
    });
  }
  out.push({
    id: "e",
    title: "תוחלת ושונות",
    question: `${intro}חשב את $E(X)$ ואת $V(X)$.`,
    answer: `$${d.latex.mean === num(d.mean) ? "E(X)" : `E(X)=${d.latex.mean}`}${approx(d.mean)}$\n$V(X)=${d.latex.variance}${approx(d.variance)}$\n$${equals("\\sigma", Math.sqrt(d.variance))}$`,
  });
  if (p !== null) out.push(inverse(d, p, intro));
  out.push(...approximations(d, e));
  if (d.latex.mgf) out.push({ id: "mgf", title: "פונקציה יוצרת מומנטים", answer: `$$M_X(t)=${d.latex.mgf}$$` });
  return out;
}

function inverse(d: Distribution, p: number, intro: string): Answer {
  const x = d.quantile(p);
  const base = { id: "inv", title: "מהסתברות לערך", question: `${intro}מצא את הערך הקטן ביותר $x$ שעבורו $P(X\\le x)\\ge ${num(p)}$.` };
  if (d.kind === "discrete") return { ...base, answer: `$x=${x}$\nבדיקה: $P(X\\le ${x})${approx(d.cdf(x))}$${x > d.support[0] ? `, ו-$P(X\\le ${x - 1})${approx(d.cdf(x - 1))}$` : ""}` };
  const question = `${intro}מצא את $x$ שעבורו $P(X\\le x)=${num(p)}$.`;
  if (d.id === "normal") {
    const s = Math.sqrt(d.variance);
    return { ...base, question, answer: `$z_{${num(p)}}\\approx ${show4((x - d.mean) / s)}$\n$x=\\mu+z\\sigma\\approx ${show4(x)}$` };
  }
  return { ...base, question, answer: `${d.latex.cdf ? `$${d.latex.cdf("x")}=${num(p)}$\n` : ""}$x${approx(x)}$` };
}

/** The two approximations of the binomial, shown only when the rule of thumb allows them. */
function approximations(d: Distribution, e: Event): Answer[] {
  if (d.id !== "binomial") return [];
  const n = d.support[1];
  const p = d.mean / n;
  const s = Math.sqrt(d.variance);
  const [from, to] = eventRange(e);
  const exact = show4(eventProbability(d, e));
  const A = eventText(e).latex;
  const out: Answer[] = [];
  if (d.mean >= 5 && n - d.mean >= 5) {
    const z1 = from <= 0 ? -Infinity : (from - 0.5 - d.mean) / s;
    const z2 = to >= n ? Infinity : (to + 0.5 - d.mean) / s;
    const parts = z1 === -Infinity ? `\\Phi\\left(${show4(z2)}\\right)` : z2 === Infinity ? `1-\\Phi\\left(${show4(z1)}\\right)` : `\\Phi\\left(${show4(z2)}\\right)-\\Phi\\left(${show4(z1)}\\right)`;
    const value = (z2 === Infinity ? 1 : normalCdf(z2)) - (z1 === -Infinity ? 0 : normalCdf(z1));
    if (Number.isFinite(z1) || Number.isFinite(z2)) out.push({ id: "normal", title: "קירוב נורמלי עם תיקון רציפות", answer: `$np=${num(d.mean)}$, $\\sqrt{np(1-p)}\\approx ${show4(s)}$\n$P(${A})\\approx ${parts}\\approx ${show4(value)}$\nהערך המדויק: $${exact}$` });
  }
  if (n >= 50 && p <= 0.1 && p > 0) {
    const l = d.mean;
    const pois = { ...d, support: [0, Infinity] as [number, number], pdf: (k: number) => { let v = Math.exp(-l); for (let i = 1; i <= k; i++) v *= l / i; return v; } };
    let below = 0;
    for (let k = 0; k < Math.max(0, from); k++) below += pois.pdf(k);
    let upto = 0;
    for (let k = 0; k <= Math.min(to, n); k++) upto += pois.pdf(k);
    const value = to >= n || to === Infinity ? 1 - below : upto - below;
    out.push({ id: "poisson", title: "קירוב פואסון", answer: `$\\lambda=np=${num(l)}$\n$P(${A})\\approx ${show4(value)}$\nהערך המדויק: $${exact}$` });
  }
  return out;
}

/** Reads an event from the fields of the panel. */
export function readEvent(kind: EventKind, a: number, b: number, d: Distribution): Event {
  if (d.kind === "discrete" && ![a, ...(kind === "between" ? [b] : [])].every(Number.isInteger)) throw new Error("במשתנה בדיד הערכים צריכים להיות מספרים שלמים");
  if (kind === "between" && b < a) throw new Error("בטווח, המספר השני צריך להיות גדול מהראשון");
  return kind === "between" ? { kind, a, b } : { kind, a };
}



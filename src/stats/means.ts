import type { Answer } from "../draw/answers";
import type { Sample } from "./descriptive";
import { student, Z, type Law } from "./laws";
import { eq, num, par } from "./write";

/** An estimate that is (estimate − parameter) / se ∼ Z or t. Intervals and tests of means share it. */
export interface Model {
  /** The parameter, in LaTeX. */
  symbol: string;
  /** What it is, in words. */
  meaning: string;
  estimate: number;
  se: number;
  law: Law;
  /** The estimator, and the same with numbers. */
  tex: string;
  numbers: string;
  seTex: string;
  seNumbers: string;
  why: string;
  assumptions: string;
  /** Things that have to be calculated first, such as the pooled variance. */
  before: Answer[];
}

export type Means =
  | { kind: "one" | "paired"; sample: Sample; sigma?: number }
  | { kind: "two"; a: Sample; b: Sample; sigmas?: [number, number]; welch?: boolean };

function checkSample({ n, mean, sd }: Sample, name: string, known: boolean) {
  if (!Number.isInteger(n) || n < (known ? 1 : 2)) throw new Error(`גודל המדגם ${name} צריך להיות מספר שלם, לפחות ${known ? 1 : 2}`);
  if (!Number.isFinite(mean)) throw new Error(`חסר ממוצע ${name}`);
  if (!known && !(sd > 0)) throw new Error(`סטיית התקן ${name} צריכה להיות חיובית`);
}
const positive = (v: number) => {
  if (!(v > 0)) throw new Error("סטיית התקן σ צריכה להיות חיובית");
};

const NORMAL = "התצפיות בלתי תלויות, והאוכלוסייה נורמלית או ש-$n$ גדול (מקובל $n\\ge30$).";

export function meanModel(m: Means): Model {
  if (m.kind !== "two") {
    const { sample: { n, mean, sd }, sigma } = m;
    const known = sigma !== undefined;
    checkSample(m.sample, "", known);
    if (known) positive(sigma);
    const paired = m.kind === "paired";
    const x = paired ? "\\overline d" : "\\overline x";
    const s = known ? "\\sigma" : paired ? "S_d" : "S";
    const spread = known ? sigma : sd;
    return {
      symbol: paired ? "\\mu_d" : "\\mu",
      meaning: paired ? "תוחלת ההפרשים" : "תוחלת האוכלוסייה",
      estimate: mean, se: spread / Math.sqrt(n), law: known ? Z : student(n - 1),
      tex: x, numbers: num(mean),
      seTex: `${s}/\\sqrt{n}`, seNumbers: `${num(spread)}/\\sqrt{${n}}`,
      why: `${paired ? "התצפיות באות בזוגות, ולכן עובדים על **ההפרשים** כמדגם אחד. " : ""}${known ? "$\\sigma$ ידועה, ולכן משתמשים ב-$Z$." : `$\\sigma$ לא ידועה ואומדים אותה בעזרת $S$. לכן משתמשים ב-$t$ עם $n-1=${n - 1}$ דרגות חופש.`}`,
      assumptions: paired ? "הזוגות בלתי תלויים זה בזה, וההפרשים נורמליים או ש-$n$ גדול." : NORMAL,
      before: [],
    };
  }
  const { a, b, sigmas, welch } = m;
  checkSample(a, "הראשון", !!sigmas);
  checkSample(b, "השני", !!sigmas);
  const common = {
    symbol: "\\mu_1-\\mu_2", meaning: "הפרש התוחלות", estimate: a.mean - b.mean,
    tex: "\\left(\\overline x_1-\\overline x_2\\right)", numbers: `\\left(${num(a.mean)}-${par(b.mean)}\\right)`,
    assumptions: "שני המדגמים בלתי תלויים זה בזה, ושתי האוכלוסיות נורמליות או שהמדגמים גדולים.",
  };
  if (sigmas || welch) {
    const [s, t] = sigmas ?? [a.sd, b.sd];
    if (sigmas) sigmas.forEach(positive);
    const letter = sigmas ? "\\sigma" : "S";
    const [u, v] = [(s * s) / a.n, (t * t) / b.n];
    const df = (u + v) ** 2 / (u * u / (a.n - 1) + (v * v) / (b.n - 1));
    return {
      ...common, se: Math.sqrt(u + v), law: sigmas ? Z : student(df),
      seTex: `\\sqrt{\\frac{${letter}_1^2}{n_1}+\\frac{${letter}_2^2}{n_2}}`, seNumbers: `\\sqrt{\\frac{${num(s * s)}}{${a.n}}+\\frac{${num(t * t)}}{${b.n}}}`,
      why: sigmas ? "שתי השונויות ידועות, ולכן משתמשים ב-$Z$." : "השונויות לא ידועות, ולא מניחים שהן שוות. לכן משתמשים במבחן **Welch**, עם $t$ ודרגות חופש מקורבות.",
      before: sigmas ? [] : [{ id: "df", title: "דרגות החופש של Welch", answer: `$$df=\\frac{\\left(\\frac{S_1^2}{n_1}+\\frac{S_2^2}{n_2}\\right)^2}{\\frac{(S_1^2/n_1)^2}{n_1-1}+\\frac{(S_2^2/n_2)^2}{n_2-1}}=\\frac{${num(u + v)}^2}{\\frac{${num(u)}^2}{${a.n - 1}}+\\frac{${num(v)}^2}{${b.n - 1}}}${eq(df)}$$` }],
    };
  }
  const df = a.n + b.n - 2;
  const pooled = ((a.n - 1) * a.sd ** 2 + (b.n - 1) * b.sd ** 2) / df;
  return {
    ...common, se: Math.sqrt(pooled * (1 / a.n + 1 / b.n)), law: student(df),
    seTex: "S_p\\sqrt{\\frac{1}{n_1}+\\frac{1}{n_2}}", seNumbers: `${num(Math.sqrt(pooled))}\\sqrt{\\frac{1}{${a.n}}+\\frac{1}{${b.n}}}`,
    why: `השונויות לא ידועות, ומניחים שהן **שוות**. לכן אומדים שונות משותפת $S_p^2$ ומשתמשים ב-$t$ עם $n_1+n_2-2=${df}$ דרגות חופש.`,
    assumptions: `${common.assumptions} שתי השונויות שוות.`,
    before: [{ id: "pooled", title: "השונות המשוקללת", answer: `ממוצע של שתי השונויות, לפי דרגות החופש:\n$$S_p^2=\\frac{(n_1-1)S_1^2+(n_2-1)S_2^2}{n_1+n_2-2}=\\frac{${a.n - 1}\\cdot ${num(a.sd ** 2)}+${b.n - 1}\\cdot ${num(b.sd ** 2)}}{${df}}${eq(pooled)}$$\n$S_p${eq(Math.sqrt(pooled))}$` }],
  };
}

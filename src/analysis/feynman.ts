import type { Answer } from "../draw/answers";
import { decimal } from "../draw/nice";
import { exact } from "./exact";
import { quad } from "./quadrature";

/** Differentiating under the integral sign ("Feynman's method"): worked examples with a parameter. */

const r = String.raw;

export interface FeynmanExample {
  id: string;
  /** LaTeX for the button. */
  name: string;
  group: string;
  /** The value that gives the classic integral. */
  start: string;
  /** Which values are allowed, in words, and the test itself. */
  range: string;
  allowed: (a: number) => boolean;
  /** The integral with the value in place of the parameter. */
  integral: (a: string, value: number) => string;
  steps: { title: string; text: string }[];
  /** I(a) in LaTeX with the value in place, and as a number. */
  formula: (a: string) => string;
  value: (a: number) => number;
  /** The integrand, for the numeric check. */
  f: (x: number, a: number) => number;
  to: number;
  /** Where the check is made when the integral itself converges too slowly. */
  checkAt?: (a: number) => number;
  note?: (a: number) => string;
}

const times = (a: string) => (a === "1" ? "" : `${a} `);
const wrap = (a: string) => (/^[\w.]+$|^\\(sqrt|frac)\{[^+-]*\}$/.test(a) ? a : `\\left(${a}\\right)`);

const DEFINE = "מגדירים פונקציה עם פרמטר";
const UNDER = "גוזרים לפי הפרמטר, מתחת לסימן האינטגרל";
const NEW = "מחשבים את האינטגרל החדש";
const BACK = "אינטגרל חזרה, לפי הפרמטר";
const CONSTANT = "מוצאים את הקבוע";
const ALLOWED = (bound: string) => `\n**למה מותר?** ${bound}, ולכן אפשר להחליף בין הגזירה לאינטגרל.`;

export const FEYNMAN: FeynmanExample[] = [
  {
    id: "power", group: "הפרמטר במעריך", name: r`\int_0^1\frac{x^a-1}{\ln x}\,dx`, start: "2", range: "a > -1", allowed: (a) => a > -1,
    integral: (a) => r`\int_0^1\frac{x^{${a}}-1}{\ln x}\,dx`,
    formula: (a) => r`\ln\left(${a}+1\right)`, value: (a) => Math.log(a + 1),
    f: (x, a) => (x ** a - 1) / Math.log(x), to: 1,
    steps: [
      { title: DEFINE, text: r`הקושי הוא ה-$\ln x$ במכנה. שמים פרמטר במעריך, כי הנגזרת של $x^a$ לפי $a$ היא $x^a\ln x$ והיא תצמצם אותו:
$$I(a)=\int_0^1\frac{x^a-1}{\ln x}\,dx\qquad(a>-1)$$` },
      { title: UNDER, text: r`$$I'(a)=\int_0^1\frac{\partial}{\partial a}\left(\frac{x^a-1}{\ln x}\right)dx=\int_0^1\frac{x^a\ln x}{\ln x}\,dx=\int_0^1x^a\,dx$$` + ALLOWED(r`לכל $a\ge a_0>-1$ מתקיים $0\le x^a\le x^{a_0}$, ו-$\int_0^1x^{a_0}dx$ מתכנס`) },
      { title: NEW, text: r`$$I'(a)=\left[\frac{x^{a+1}}{a+1}\right]_0^1=\frac1{a+1}$$` },
      { title: BACK, text: r`$$I(a)=\int\frac{da}{a+1}=\ln(a+1)+C$$` },
      { title: CONSTANT, text: r`בוחרים ערך שבו האינטגרל ידוע. ב-$a=0$ המונה הוא $x^0-1=0$, ולכן $I(0)=0$. מצד שני $I(0)=\ln1+C=C$, ולכן $C=0$:
$$I(a)=\ln(a+1)$$` },
    ],
  },
  {
    id: "power-ln", group: "הפרמטר במעריך", name: r`\int_0^1x^a\ln x\,dx`, start: "1", range: "a > -1", allowed: (a) => a > -1,
    integral: (a, v) => r`\int_0^1${v === 0 ? "" : v === 1 ? "x" : `x^{${a}}`}\ln x\,dx`,
    formula: (a) => r`-\frac1{\left(${a}+1\right)^2}`, value: (a) => -1 / (a + 1) ** 2,
    f: (x, a) => x ** a * Math.log(x), to: 1,
    steps: [
      { title: "מתחילים מאינטגרל ידוע", text: r`כאן הולכים בכיוון ההפוך: לוקחים אינטגרל פשוט עם פרמטר, וגוזרים את **שני** האגפים.
$$I(a)=\int_0^1x^a\,dx=\frac1{a+1}\qquad(a>-1)$$` },
      { title: UNDER, text: r`אגף שמאל: $\frac{\partial}{\partial a}x^a=x^a\ln x$. אגף ימין: נגזרת רגילה.
$$I'(a)=\int_0^1x^a\ln x\,dx=-\frac1{(a+1)^2}$$` + ALLOWED(r`לכל $a\ge a_0>-1$ מתקיים $|x^a\ln x|\le x^{a_0}|\ln x|$, והאינטגרל של אגף ימין מתכנס`) },
      { title: "ואפשר להמשיך", text: r`כל גזירה נוספת מוסיפה עוד $\ln x$, בלי אף אינטגרציה בחלקים:
$$\int_0^1x^a\ln^2x\,dx=\frac2{(a+1)^3},\qquad\int_0^1x^a\ln^nx\,dx=\frac{(-1)^n\,n!}{(a+1)^{n+1}}$$` },
    ],
  },
  {
    id: "sinc", group: "סינוס חלקי x", name: r`\int_0^{\infty}\frac{\sin x}{x}\,dx`, start: "0", range: "a ≥ 0", allowed: (a) => a >= 0,
    integral: (a, v) => r`\int_0^{\infty}${v === 0 ? "" : `e^{-${times(a)}x}`}\frac{\sin x}{x}\,dx`,
    formula: (a) => r`\frac{\pi}2-\arctan ${wrap(a)}`, value: (a) => Math.PI / 2 - Math.atan(a),
    f: (x, a) => (Math.exp(-a * x) * Math.sin(x)) / x, to: Infinity, checkAt: (a) => Math.max(a, 1),
    note: (a) => (a === 0 ? r`המעבר ל-$a=0$ הוא גבול: האינטגרל של $\frac{\sin x}x$ מתכנס (בתנאי), ו-$I$ רציפה ב-$0$ מימין.` : ""),
    steps: [
      { title: DEFINE, text: r`הקושי הוא ה-$x$ במכנה. מוסיפים גורם $e^{-ax}$: הנגזרת שלו לפי $a$ מוציאה $-x$ שמצטמצם, והוא גם גורם לאינטגרל להתכנס היטב. האינטגרל המבוקש מתקבל ב-$a=0$.
$$I(a)=\int_0^{\infty}e^{-ax}\,\frac{\sin x}x\,dx\qquad(a\ge0)$$` },
      { title: UNDER, text: r`$$I'(a)=\int_0^{\infty}(-x)e^{-ax}\,\frac{\sin x}x\,dx=-\int_0^{\infty}e^{-ax}\sin x\,dx$$` + ALLOWED(r`לכל $a\ge a_0>0$ מתקיים $|e^{-ax}\sin x|\le e^{-a_0x}$, ו-$\int_0^{\infty}e^{-a_0x}dx$ מתכנס`) },
      { title: NEW, text: r`זה האינטגרל שחוזר לעצמו אחרי **פעמיים בחלקים**:
$$\int e^{-ax}\sin x\,dx=-\frac{e^{-ax}\left(a\sin x+\cos x\right)}{a^2+1}$$
מציבים את הגבולות. באינסוף מקבלים $0$, ובאפס $-\frac1{a^2+1}$. לכן
$$I'(a)=-\frac1{1+a^2}$$` },
      { title: BACK, text: r`$$I(a)=-\int\frac{da}{1+a^2}=-\arctan a+C$$` },
      { title: CONSTANT, text: r`כאן נוח להסתכל על $a\to\infty$: $|I(a)|\le\int_0^{\infty}e^{-ax}dx=\frac1a\to0$, כי $\left|\frac{\sin x}x\right|\le1$. מצד שני $-\arctan a+C\to-\frac{\pi}2+C$. לכן $C=\frac{\pi}2$:
$$I(a)=\frac{\pi}2-\arctan a$$` },
    ],
  },
  {
    id: "sinc-exp", group: "סינוס חלקי x", name: r`\int_0^{\infty}e^{-x}\frac{\sin(ax)}{x}\,dx`, start: "1", range: "כל a", allowed: () => true,
    integral: (a, v) => r`\int_0^{\infty}e^{-x}\,\frac{\sin${v === 1 ? " x" : r`\left(${a} x\right)`}}{x}\,dx`,
    formula: (a) => r`\arctan ${wrap(a)}`, value: (a) => Math.atan(a),
    f: (x, a) => (Math.exp(-x) * Math.sin(a * x)) / x, to: Infinity, checkAt: (a) => Math.max(-3, Math.min(3, a)),
    steps: [
      { title: DEFINE, text: r`הפעם הפרמטר בתוך הסינוס: הנגזרת של $\sin(ax)$ לפי $a$ היא $x\cos(ax)$, וה-$x$ מצטמצם.
$$I(a)=\int_0^{\infty}e^{-x}\,\frac{\sin(ax)}x\,dx$$` },
      { title: UNDER, text: r`$$I'(a)=\int_0^{\infty}e^{-x}\,\frac{x\cos(ax)}x\,dx=\int_0^{\infty}e^{-x}\cos(ax)\,dx$$` + ALLOWED(r`$|e^{-x}\cos(ax)|\le e^{-x}$ לכל $a$, ו-$\int_0^{\infty}e^{-x}dx=1$`) },
      { title: NEW, text: r`פעמיים בחלקים, והאינטגרל חוזר לעצמו:
$$\int_0^{\infty}e^{-x}\cos(ax)\,dx=\left[\frac{e^{-x}\left(a\sin(ax)-\cos(ax)\right)}{1+a^2}\right]_0^{\infty}=\frac1{1+a^2}$$` },
      { title: BACK, text: r`$$I(a)=\int\frac{da}{1+a^2}=\arctan a+C$$` },
      { title: CONSTANT, text: r`ב-$a=0$ הסינוס מתאפס, ולכן $I(0)=0$ ו-$C=0$:
$$I(a)=\arctan a$$` },
    ],
  },
  {
    id: "arctan", group: "arctan, ln ושברים", name: r`\int_0^{\infty}\frac{\arctan(ax)}{x(1+x^2)}\,dx`, start: "1", range: "a ≥ 0", allowed: (a) => a >= 0,
    integral: (a, v) => r`\int_0^{\infty}\frac{\arctan${v === 1 ? " x" : r`\left(${a} x\right)`}}{x\left(1+x^2\right)}\,dx`,
    formula: (a) => r`\frac{\pi}2\ln\left(1+${a}\right)`, value: (a) => (Math.PI / 2) * Math.log(1 + a),
    f: (x, a) => Math.atan(a * x) / (x * (1 + x * x)), to: Infinity,
    steps: [
      { title: DEFINE, text: r`הפרמטר בתוך ה-$\arctan$: הנגזרת לפי $a$ היא $\frac x{1+a^2x^2}$, וה-$x$ מצטמצם. נשארת פונקציה רציונלית.
$$I(a)=\int_0^{\infty}\frac{\arctan(ax)}{x(1+x^2)}\,dx\qquad(a\ge0)$$` },
      { title: UNDER, text: r`$$I'(a)=\int_0^{\infty}\frac1{x(1+x^2)}\cdot\frac x{1+a^2x^2}\,dx=\int_0^{\infty}\frac{dx}{(1+x^2)(1+a^2x^2)}$$` + ALLOWED(r`הנגזרת קטנה מ-$\frac1{1+x^2}$ לכל $a$, ו-$\int_0^{\infty}\frac{dx}{1+x^2}=\frac{\pi}2$`) },
      { title: NEW, text: r`שברים חלקיים (עבור $a>0$, $a\ne1$):
$$\frac1{(1+x^2)(1+a^2x^2)}=\frac1{1-a^2}\left(\frac1{1+x^2}-\frac{a^2}{1+a^2x^2}\right)$$
$$I'(a)=\frac1{1-a^2}\left(\frac{\pi}2-a\cdot\frac{\pi}2\right)=\frac{\pi}2\cdot\frac{1-a}{1-a^2}=\frac{\pi}2\cdot\frac1{1+a}$$
מרציפות זה נכון גם ב-$a=0$ וב-$a=1$.` },
      { title: BACK, text: r`$$I(a)=\frac{\pi}2\int\frac{da}{1+a}=\frac{\pi}2\ln(1+a)+C$$` },
      { title: CONSTANT, text: r`$\arctan0=0$, ולכן $I(0)=0$ ו-$C=0$:
$$I(a)=\frac{\pi}2\ln(1+a)$$` },
    ],
  },
  {
    id: "ln", group: "arctan, ln ושברים", name: r`\int_0^{\infty}\frac{\ln(1+a^2x^2)}{1+x^2}\,dx`, start: "1", range: "a ≥ 0", allowed: (a) => a >= 0,
    integral: (a, v) => r`\int_0^{\infty}\frac{\ln\left(1+${v === 1 ? "" : `${wrap(a)}^2`}x^2\right)}{1+x^2}\,dx`,
    formula: (a) => r`\pi\ln\left(1+${a}\right)`, value: (a) => Math.PI * Math.log(1 + a),
    f: (x, a) => Math.log(1 + a * a * x * x) / (1 + x * x), to: Infinity,
    steps: [
      { title: DEFINE, text: r`שמים פרמטר בתוך ה-$\ln$, כי הנגזרת שלו היא שבר:
$$I(a)=\int_0^{\infty}\frac{\ln(1+a^2x^2)}{1+x^2}\,dx\qquad(a\ge0)$$` },
      { title: UNDER, text: r`$$I'(a)=\int_0^{\infty}\frac{2ax^2}{(1+x^2)(1+a^2x^2)}\,dx$$` + ALLOWED(r`כאשר $0<a_0\le a\le a_1$ הנגזרת קטנה מ-$\frac{2a_1x^2}{(1+x^2)(1+a_0^2x^2)}$, שהאינטגרל שלה מתכנס`) },
      { title: NEW, text: r`שברים חלקיים (עבור $a>0$, $a\ne1$):
$$\frac{x^2}{(1+x^2)(1+a^2x^2)}=\frac1{a^2-1}\left(\frac1{1+x^2}-\frac1{1+a^2x^2}\right)$$
$$I'(a)=\frac{2a}{a^2-1}\left(\frac{\pi}2-\frac1a\cdot\frac{\pi}2\right)=\frac{\pi(a-1)}{a^2-1}=\frac{\pi}{a+1}$$
מרציפות זה נכון גם ב-$a=1$.` },
      { title: BACK, text: r`$$I(a)=\int\frac{\pi}{a+1}\,da=\pi\ln(a+1)+C$$` },
      { title: CONSTANT, text: r`$\ln1=0$, ולכן $I(0)=0$ ו-$C=0$:
$$I(a)=\pi\ln(1+a)$$` },
    ],
  },
  {
    id: "square", group: "arctan, ln ושברים", name: r`\int_0^{\infty}\frac{dx}{(x^2+a)^2}`, start: "1", range: "a > 0", allowed: (a) => a > 0,
    integral: (a) => r`\int_0^{\infty}\frac{dx}{\left(x^2+${a}\right)^2}`,
    formula: (a) => r`\frac{\pi}{4\cdot ${wrap(a)}\sqrt{${a}}}`, value: (a) => Math.PI / (4 * a * Math.sqrt(a)),
    f: (x, a) => 1 / (x * x + a) ** 2, to: Infinity,
    steps: [
      { title: "מתחילים מאינטגרל ידוע", text: r`כאן הולכים בכיוון ההפוך: לוקחים אינטגרל פשוט עם פרמטר, וגוזרים את **שני** האגפים.
$$I(a)=\int_0^{\infty}\frac{dx}{x^2+a}=\left[\frac1{\sqrt a}\arctan\frac x{\sqrt a}\right]_0^{\infty}=\frac{\pi}{2\sqrt a}\qquad(a>0)$$` },
      { title: UNDER, text: r`אגף שמאל: $\frac{\partial}{\partial a}\frac1{x^2+a}=-\frac1{(x^2+a)^2}$. אגף ימין: $\left(\frac{\pi}2a^{-1/2}\right)'=-\frac{\pi}4a^{-3/2}$.
$$-\int_0^{\infty}\frac{dx}{(x^2+a)^2}=-\frac{\pi}{4a\sqrt a}$$` + ALLOWED(r`לכל $a\ge a_0>0$ הנגזרת קטנה בערך מוחלט מ-$\frac1{(x^2+a_0)^2}$, שהאינטגרל שלה מתכנס`) },
      { title: "ואפשר להמשיך", text: r`גזירה נוספת נותנת את החזקה הבאה, במקום נוסחת נסיגה:
$$\int_0^{\infty}\frac{dx}{(x^2+a)^3}=\frac{3\pi}{16a^2\sqrt a}$$` },
    ],
  },
];

/** The whole solution, for one value of the parameter. */
export function feynmanAnswers(example: FeynmanExample, a: number): Answer[] {
  if (!Number.isFinite(a) || !example.allowed(a)) throw new Error(`בדוגמה הזאת צריך ${example.range}`);
  const A = exact(a).latex;
  const integral = example.integral(A, a);
  const value = example.value(a);
  const at = example.checkAt?.(a) ?? a;
  const numeric = quad((x) => example.f(x, at), 0, example.to);
  const verified = Math.abs(numeric - example.value(at)) < 1e-6 * (1 + Math.abs(numeric));
  const v = exact(value);
  const approx = decimal(value);
  // I(0) is trivial for most of the examples, and then ln(0 + 1) isn't worth writing
  const written = v.exact && v.latex === example.formula(A) ? "" : `${example.formula(A)}${v.exact ? `=${v.latex}` : ""}`;
  const note = example.note?.(a);
  return [
    ...example.steps.map((s, i): Answer => ({ id: `f${i}`, title: `${i + 1}. ${s.title}`, answer: s.text, ...(i === 0 ? { question: `חשב את $${integral}$.` } : {}) })),
    {
      id: "result",
      title: `${example.steps.length + 1}. מציבים את הערך`,
      question: `חשב את $${integral}$.`,
      answer: `האינטגרל המבוקש מתקבל ב-$a=${A}$:\n$$${integral}=${written || v.latex}${approx.exact ? "" : `\\approx ${approx.latex}`}$$${note ? `\n${note}` : ""}${verified ? "\nהנוסחה נבדקה גם בחישוב מספרי." : ""}`,
      ...(verified ? {} : { verified: false }),
    },
  ];
}

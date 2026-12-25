import type { Answer } from "../draw/answers";
import { max, mean, squares, sum } from "./descriptive";
import { eq, num } from "./write";

/** Ready worked examples of maximum likelihood. With a sample, every one ends with its number. */
export interface MleExample {
  id: string;
  title: string;
  /** A sample that fits, for the field. */
  sample: string;
  /** Throws, in Hebrew, when a value can't come from this law. */
  check(xs: number[]): void;
  steps(xs: number[]): Answer[];
}

const r = String.raw;
const every = (ok: (x: number) => boolean, message: string) => (xs: number[]) => { if (!xs.every(ok)) throw new Error(message); };
const whole = (x: number) => Number.isInteger(x) && x >= 0;
const step = (id: string, title: string, answer: string, question?: string): Answer => ({ id, title, answer, ...(question ? { question } : {}) });
const ask = (law: string, what: string) => `$X_1,\\dots,X_n$ מדגם מקרי מהתפלגות $${law}$. מצא אומד נראות מרבית ל-${what}.`;
const total = (xs: number[]) => `n=${xs.length},\\quad \\sum x_i${eq(sum(xs))}`;

export const MLE_EXAMPLES: MleExample[] = [
  {
    id: "bernoulli", title: "ברנולי: p", sample: "1 0 1 1 0 1 0 1",
    check: (xs) => {
      every((x) => x === 0 || x === 1, "במדגם מברנולי יש רק 0 ו-1")(xs);
      if (sum(xs) === 0 || sum(xs) === xs.length) throw new Error("כשכל הערכים שווים המקסימום בקצה הקטע, והנגזרת לא מתאפסת. צריך מדגם עם 0 וגם עם 1");
    },
    steps: (xs) => [
      step("likelihood", "1. הנראות", r`כותבים $P(X=x)=p^x(1-p)^{1-x}$ וכופלים:
$$L(p)=\prod_{i=1}^n p^{x_i}(1-p)^{1-x_i}=p^{\sum x_i}(1-p)^{n-\sum x_i}$$`, ask("B(1,p)", "$p$")),
      step("log", "2. הלוגריתם", r`$$\ell(p)=\ln L(p)=\sum x_i\ln p+\left(n-\sum x_i\right)\ln(1-p)$$`),
      step("derivative", "3. גוזרים ומשווים לאפס", r`$$\ell'(p)=\frac{\sum x_i}{p}-\frac{n-\sum x_i}{1-p}=0$$
$$(1-p)\sum x_i=p\left(n-\sum x_i\right)\quad\Rightarrow\quad \hat p=\frac{\sum x_i}{n}=\overline x$$`),
      step("check", "4. בודקים שזה מקסימום", r`$$\ell''(p)=-\frac{\sum x_i}{p^2}-\frac{n-\sum x_i}{(1-p)^2}<0$$
הנגזרת השנייה שלילית לכל $p$, ולכן זה מקסימום.`),
      step("value", "5. המספר במדגם הזה", `$${total(xs)}$\n$$\\hat p=\\frac{${num(sum(xs))}}{${xs.length}}${eq(mean(xs))}$$`),
      step("bias", "6. האם האומד חסר הטיה", r`$E(\hat p)=E(\overline X)=p$. כן.`),
    ],
  },
  {
    id: "poisson", title: "פואסון: λ", sample: "2 4 3 1 5",
    check: (xs) => {
      every(whole, "במדגם מפואסון יש רק מספרים שלמים, 0 ומעלה")(xs);
      if (!sum(xs)) throw new Error("כשכל הערכים 0 אין מקסימום בתחום λ>0");
    },
    steps: (xs) => [
      step("likelihood", "1. הנראות", r`$$L(\lambda)=\prod_{i=1}^n e^{-\lambda}\frac{\lambda^{x_i}}{x_i!}=e^{-n\lambda}\,\frac{\lambda^{\sum x_i}}{\prod x_i!}$$`, ask(r`Pois(\lambda)`, r`$\lambda$`)),
      step("log", "2. הלוגריתם", r`$$\ell(\lambda)=-n\lambda+\sum x_i\ln\lambda-\sum\ln(x_i!)$$
האיבר האחרון לא תלוי ב-$\lambda$, ולכן ייעלם בגזירה.`),
      step("derivative", "3. גוזרים ומשווים לאפס", r`$$\ell'(\lambda)=-n+\frac{\sum x_i}{\lambda}=0\quad\Rightarrow\quad \hat\lambda=\frac{\sum x_i}{n}=\overline x$$`),
      step("check", "4. בודקים שזה מקסימום", r`$$\ell''(\lambda)=-\frac{\sum x_i}{\lambda^2}<0$$`),
      step("value", "5. המספר במדגם הזה", `$${total(xs)}$\n$$\\hat\\lambda=\\frac{${num(sum(xs))}}{${xs.length}}${eq(mean(xs))}$$`),
      step("bias", "6. האם האומד חסר הטיה", r`$E(\hat\lambda)=E(\overline X)=\lambda$. כן.`),
    ],
  },
  {
    id: "geometric", title: "גאומטרית: p", sample: "3 1 4 2 5",
    check: (xs) => {
      every((x) => Number.isInteger(x) && x >= 1, "במדגם מגאומטרית יש רק מספרים שלמים, 1 ומעלה")(xs);
      if (sum(xs) === xs.length) throw new Error("כשכל הערכים 1 המקסימום בקצה, p=1, והנגזרת לא מתאפסת");
    },
    steps: (xs) => [
      step("likelihood", "1. הנראות", r`$X$ הוא מספר הניסיונות עד ההצלחה הראשונה, כולל אותה:
$$L(p)=\prod_{i=1}^n(1-p)^{x_i-1}p=p^n(1-p)^{\sum x_i-n}$$`, ask("G(p)", "$p$")),
      step("log", "2. הלוגריתם", r`$$\ell(p)=n\ln p+\left(\sum x_i-n\right)\ln(1-p)$$`),
      step("derivative", "3. גוזרים ומשווים לאפס", r`$$\ell'(p)=\frac np-\frac{\sum x_i-n}{1-p}=0$$
$$n(1-p)=p\left(\sum x_i-n\right)\quad\Rightarrow\quad\hat p=\frac{n}{\sum x_i}=\frac1{\overline x}$$`),
      step("check", "4. בודקים שזה מקסימום", r`$$\ell''(p)=-\frac n{p^2}-\frac{\sum x_i-n}{(1-p)^2}<0$$`),
      step("value", "5. המספר במדגם הזה", `$${total(xs)}$\n$$\\hat p=\\frac{${xs.length}}{${num(sum(xs))}}${eq(1 / mean(xs))}$$`),
      step("bias", "6. האם האומד חסר הטיה", r`לא. $E\left(\frac1{\overline X}\right)\ne\frac1{E(\overline X)}$. האומד מוטה, אבל עקיב.`),
    ],
  },
  {
    id: "exponential", title: "מעריכית: λ", sample: "0.5 2 1.5 3 1",
    check: every((x) => x > 0, "במדגם ממעריכית כל הערכים חיוביים"),
    steps: (xs) => [
      step("likelihood", "1. הנראות", r`$$L(\lambda)=\prod_{i=1}^n\lambda e^{-\lambda x_i}=\lambda^n e^{-\lambda\sum x_i}$$`, ask(r`Exp(\lambda)`, r`$\lambda$`)),
      step("log", "2. הלוגריתם", r`$$\ell(\lambda)=n\ln\lambda-\lambda\sum x_i$$`),
      step("derivative", "3. גוזרים ומשווים לאפס", r`$$\ell'(\lambda)=\frac n\lambda-\sum x_i=0\quad\Rightarrow\quad\hat\lambda=\frac n{\sum x_i}=\frac1{\overline x}$$`),
      step("check", "4. בודקים שזה מקסימום", r`$$\ell''(\lambda)=-\frac n{\lambda^2}<0$$`),
      step("value", "5. המספר במדגם הזה", `$${total(xs)}$\n$$\\hat\\lambda=\\frac{${xs.length}}{${num(sum(xs))}}${eq(1 / mean(xs))}$$`),
      step("bias", "6. האם האומד חסר הטיה", r`לא. לכל $n\ge2$: $E(\hat\lambda)=\frac{n}{n-1}\lambda$. ההטיה נעלמת כש-$n\to\infty$, והאומד $\frac{n-1}{\sum X_i}$ חסר הטיה.`),
    ],
  },
  {
    id: "normal", title: "נורמלית: μ ו-σ²", sample: "4 7 5 8 6",
    check: (xs) => { if (xs.every((x) => x === xs[0])) throw new Error("כל הערכים שווים, ולכן אין אומד לשונות. צריך שני ערכים שונים"); },
    steps: (xs) => {
      const S = squares(xs);
      return [
        step("likelihood", "1. הנראות", r`$$L(\mu,\sigma^2)=\prod_{i=1}^n\frac1{\sqrt{2\pi\sigma^2}}e^{-\frac{(x_i-\mu)^2}{2\sigma^2}}=(2\pi\sigma^2)^{-n/2}\,e^{-\frac{\sum(x_i-\mu)^2}{2\sigma^2}}$$`, ask(r`N(\mu,\sigma^2)`, r`$\mu$ ול-$\sigma^2$`)),
        step("log", "2. הלוגריתם", r`מסמנים $v=\sigma^2$, כדי לגזור לפי השונות ולא לפי $\sigma$:
$$\ell(\mu,v)=-\frac n2\ln(2\pi)-\frac n2\ln v-\frac{\sum(x_i-\mu)^2}{2v}$$`),
        step("mu", "3. גוזרים לפי μ", r`$$\frac{\partial\ell}{\partial\mu}=\frac{\sum(x_i-\mu)}v=0\quad\Rightarrow\quad\hat\mu=\overline x$$`),
        step("variance", "4. גוזרים לפי השונות", r`$$\frac{\partial\ell}{\partial v}=-\frac n{2v}+\frac{\sum(x_i-\mu)^2}{2v^2}=0$$
מציבים $\hat\mu=\overline x$:
$$\hat\sigma^2=\frac1n\sum(x_i-\overline x)^2$$`),
        step("check", "5. בודקים שזה מקסימום", r`לכל $v$ קבוע הסכום $\sum(x_i-\mu)^2$ הכי קטן ב-$\mu=\overline x$, ולכן שם $\ell$ הכי גדולה. אחרי ההצבה, הנגזרת לפי $v$ חיובית משמאל ל-$\hat\sigma^2$ ושלילית מימין. לכן זה מקסימום.`),
        step("value", "6. המספרים במדגם הזה", `$n=${xs.length}$\n$$\\hat\\mu=\\overline x${eq(mean(xs))}$$\n$$\\hat\\sigma^2=\\frac{${num(S)}}{${xs.length}}${eq(S / xs.length)}$$`),
        step("bias", "7. האם האומדים חסרי הטיה", `$\\hat\\mu$ חסר הטיה. $\\hat\\sigma^2$ **מוטה**: $E(\\hat\\sigma^2)=\\frac{n-1}n\\sigma^2$. לכן ב-$S^2$ מחלקים ב-$n-1$, וכאן $S^2${eq(S / (xs.length - 1))}$.`),
      ];
    },
  },
  {
    id: "uniform", title: "אחידה על (0,θ): בלי לגזור", sample: "2.1 4.7 3.3 0.8 4.2",
    check: every((x) => x > 0, "במדגם מהתפלגות אחידה על (0,θ) כל הערכים חיוביים"),
    steps: (xs) => {
      const [n, M] = [xs.length, max(xs)];
      return [
        step("likelihood", "1. הנראות, כולל התחום", r`הצפיפות היא $\frac1\theta$ רק כאשר $0\le x\le\theta$. לכן המכפלה שונה מאפס רק אם **כל** התצפיות קטנות או שוות ל-$\theta$:
$$L(\theta)=\begin{cases}\dfrac1{\theta^n}&\theta\ge\max(x_i)\\[4pt]0&\theta<\max(x_i)\end{cases}$$`, ask(r`U(0,\theta)`, r`$\theta$`)),
        step("trap", "2. למה לא גוזרים", r`$$\left(\frac1{\theta^n}\right)'=-\frac n{\theta^{n+1}}\ne0$$
הנגזרת אף פעם לא מתאפסת. המקסימום בקצה התחום ולא בנקודה פנימית.`),
        step("maximum", "3. איפה המקסימום", r`$\frac1{\theta^n}$ יורדת, ולכן רוצים $\theta$ קטן ככל האפשר. הערך הקטן ביותר שמותר:
$$\hat\theta=\max(x_1,\dots,x_n)$$`),
        step("value", "4. המספר במדגם הזה", `$$\\hat\\theta${eq(M)}$$`),
        step("bias", "5. האם האומד חסר הטיה", `לא. המקסימום תמיד קטן מ-$\\theta$, ומתקיים $E(\\hat\\theta)=\\frac n{n+1}\\theta$.\nהאומד המתוקן $\\frac{n+1}n\\max(x_i)$ חסר הטיה, וכאן הוא $${num(((n + 1) / n) * M)}$.`),
        step("moments", "6. להשוואה: שיטת המומנטים", `$E(X)=\\frac\\theta2$, ולכן $\\hat\\theta=2\\overline x${eq(2 * mean(xs))}$.${2 * mean(xs) < M ? ` כאן יוצא ערך **קטן** מהתצפית $${num(M)}$, וזה בלתי אפשרי.` : " לפעמים היא נותנת ערך קטן מאחת התצפיות, וזה בלתי אפשרי."}`),
      ];
    },
  },
  {
    id: "power", title: "צפיפות עם פרמטר: θx^(θ−1)", sample: "0.6 0.9 0.4 0.8",
    check: every((x) => x > 0 && x < 1, "במדגם מהצפיפות הזאת כל הערכים בין 0 ל-1"),
    steps: (xs) => {
      const logs = sum(xs.map(Math.log));
      return [
        step("likelihood", "1. הנראות", r`$$L(\theta)=\prod_{i=1}^n\theta x_i^{\theta-1}=\theta^n\left(\prod x_i\right)^{\theta-1}$$`, r`נתונה הצפיפות $f(x)=\theta x^{\theta-1}$ עבור $0<x<1$, כאשר $\theta>0$. מצא אומד נראות מרבית ל-$\theta$.`),
        step("log", "2. הלוגריתם", r`$$\ell(\theta)=n\ln\theta+(\theta-1)\sum\ln x_i$$`),
        step("derivative", "3. גוזרים ומשווים לאפס", r`$$\ell'(\theta)=\frac n\theta+\sum\ln x_i=0\quad\Rightarrow\quad\hat\theta=-\frac n{\sum\ln x_i}$$
$0<x_i<1$, ולכן $\ln x_i<0$ והאומד חיובי.`),
        step("check", "4. בודקים שזה מקסימום", r`$$\ell''(\theta)=-\frac n{\theta^2}<0$$`),
        step("value", "5. המספר במדגם הזה", `$\\sum\\ln x_i${eq(logs)}$\n$$\\hat\\theta=-\\frac{${xs.length}}{${num(logs)}}${eq(-xs.length / logs)}$$`),
        step("moments", "6. להשוואה: שיטת המומנטים", `$E(X)=\\int_0^1\\theta x^\\theta\\,dx=\\frac\\theta{\\theta+1}=\\overline x$, ולכן $\\hat\\theta=\\frac{\\overline x}{1-\\overline x}${eq(mean(xs) / (1 - mean(xs)))}$. שתי השיטות נותנות אומדים שונים.`),
      ];
    },
  },
];

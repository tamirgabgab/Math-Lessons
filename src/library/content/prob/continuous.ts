import { definition, formula, method, pitfall, r, theorem, topic } from "../build";

/** University probability, tab 4: continuous random variables and transformations. */
export default [
  ...topic("prob.continuous", [
    definition("density", "צפיפות", r`
**הגדרה.** $X$ רציף אם קיימת $f\ge0$ כך ש-
$$P(a\le X\le b)=\int_a^bf(x)\,dx\qquad \int_{-\infty}^\infty f(x)\,dx=1$$
$f$ היא פונקציית הצפיפות. $P(X=a)=0$ לכל $a$, ולכן אין הבדל בין $<$ ל-$\le$.`, "pdf, צפיפות, רציף"),
    theorem("cdf", "הקשר בין צפיפות ל-CDF", r`
**משפט.** $F(t)=\int_{-\infty}^tf(x)\,dx$, ובכל נקודה שבה $f$ רציפה $f(t)=F'(t)$.
**רעיון ההוכחה:** המשפט היסודי של החדו״א.
$F$ של משתנה רציף היא רציפה, עולה מ-$0$ ל-$1$.`, "cdf, מצטברת, המשפט היסודי"),
    formula("moments", "תוחלת ושונות", r`\begin{gathered}E(X)=\int_{-\infty}^\infty xf(x)\,dx\\[6pt] E\left(g(X)\right)=\int_{-\infty}^\infty g(x)f(x)\,dx\\[6pt] V(X)=E(X^2)-\left(E(X)\right)^2\end{gathered}`, "lotus, תוחלת, שונות"),
    definition("quantile", "חציון ואחוזון", r`
**הגדרה.** האחוזון ה-$p$ הוא $x_p$ שמקיים $F(x_p)=p$. החציון הוא $x_{0.5}$.
**דוגמה.** למעריכית: $1-e^{-\lambda m}=\frac12$, ולכן החציון $m=\frac{\ln2}\lambda$, קטן מהתוחלת.`, "חציון, אחוזון, quantile"),
    method("constant", "מציאת קבוע הנרמול", r`
**מציאת** $c$ **בצפיפות**
1. דורשים $\int_{-\infty}^\infty f(x)\,dx=1$ על התחום שבו $f\ne0$.
2. פותרים ומוודאים ש-$f\ge0$.
**דוגמה.** $f(x)=cx(1-x)$ ב-$[0,1]$: $c\left(\frac12-\frac13\right)=1$, ולכן $c=6$.`, "נרמול, קבוע c"),
    method("piecewise-cdf", "CDF של צפיפות מפוצלת", r`
**מצפיפות מפוצלת ל-CDF**
1. לכל $t$ מחליטים באיזה קטע הוא.
2. צוברים את כל השטח משמאל: ערך ה-CDF בתחילת הקטע ועוד האינטגרל מתחילת הקטע עד $t$.
3. כותבים גם $F=0$ לפני התחום ו-$F=1$ אחריו.
4. בודקים שהענפים מתחברים ברציפות.`, "מפוצלת, cdf"),
    pitfall("density-value", "צפיפות אינה הסתברות", r`**שים לב:** $f(x)$ יכולה להיות גדולה מ-$1$. למשל האחידה ב-$[0,\frac12]$ היא עם צפיפות $2$. רק השטח הוא הסתברות.`, "גדולה מאחת"),
  ]),
  ...topic("prob.continuous-dist", [
    definition("uniform", "אחידה רציפה", r`
**מתי:** נקודה אקראית בקטע, בלי העדפה. סימון $X\sim U(a,b)$.
**צפיפות:** $f(x)=\frac1{b-a}$ עבור $a<x<b$
**CDF:** $F(x)=\frac{x-a}{b-a}$ בקטע
**תוחלת ושונות:** $E(X)=\frac{a+b}2$, $V(X)=\frac{(b-a)^2}{12}$
**MGF:** $M(t)=\frac{e^{tb}-e^{ta}}{t(b-a)}$ עבור $t\ne0$
**קשר:** אם $F$ רציפה ועולה ממש אז $F(X)\sim U(0,1)$.`, "uniform, קטע"),
    definition("exponential", "מעריכית", r`
**מתי:** זמן המתנה לאירוע הבא בקצב $\lambda$. סימון $X\sim Exp(\lambda)$.
**צפיפות:** $f(x)=\lambda e^{-\lambda x}$ עבור $x\ge0$
**CDF:** $F(x)=1-e^{-\lambda x}$, ולכן $P(X>x)=e^{-\lambda x}$
**תוחלת ושונות:** $E(X)=\frac1\lambda$, $V(X)=\frac1{\lambda^2}$
**MGF:** $M(t)=\frac\lambda{\lambda-t}$ עבור $t<\lambda$
**קשר:** הזמן בין אירועי פואסון. מינימום של מעריכיות בלתי תלויות הוא $Exp(\lambda_1+\lambda_2)$.
**סימון אחר:** יש קורסים שבהם הפרמטר הוא התוחלת $\theta=\frac1\lambda$.`, "exponential, זמן המתנה, קצב"),
    definition("normal", "נורמלית", r`
**מתי:** סכום של הרבה השפעות קטנות. סימון $X\sim N(\mu,\sigma^2)$.
**צפיפות:** $f(x)=\frac1{\sigma\sqrt{2\pi}}e^{-\frac{(x-\mu)^2}{2\sigma^2}}$
**CDF:** $F(x)=\Phi\left(\frac{x-\mu}\sigma\right)$, מטבלה או מהמחשבון
**תוחלת ושונות:** $E(X)=\mu$, $V(X)=\sigma^2$
**MGF:** $M(t)=e^{\mu t+\frac12\sigma^2t^2}$
**קשר:** $aX+b\sim N(a\mu+b,\ a^2\sigma^2)$. סכום של נורמליות בלתי תלויות הוא נורמלי: מחברים תוחלות ושונויות.`, "normal, גאוס, פעמון"),
    definition("gamma", "גמא (הרחבה)", r`
**מתי:** זמן המתנה לאירוע ה-$\alpha$ בקצב $\lambda$. סימון $X\sim\Gamma(\alpha,\lambda)$.
**צפיפות:** $f(x)=\frac{\lambda^\alpha}{\Gamma(\alpha)}x^{\alpha-1}e^{-\lambda x}$ עבור $x>0$
**תוחלת ושונות:** $E(X)=\frac\alpha\lambda$, $V(X)=\frac\alpha{\lambda^2}$
**MGF:** $M(t)=\left(\frac\lambda{\lambda-t}\right)^\alpha$ עבור $t<\lambda$
**קשר:** $\Gamma(1,\lambda)=Exp(\lambda)$. סכום של $n$ מעריכיות בלתי תלויות עם אותו $\lambda$ הוא $\Gamma(n,\lambda)$. $\chi^2_k=\Gamma\left(\frac k2,\frac12\right)$.`, "gamma, erlang, ארלנג, חי בריבוע, הרחבה"),
    formula("gamma-function", "פונקציית גמא", r`\begin{gathered}\Gamma(\alpha)=\int_0^\infty x^{\alpha-1}e^{-x}dx\\[6pt] \Gamma(\alpha+1)=\alpha\,\Gamma(\alpha)\\[6pt] \Gamma(n)=(n-1)!\\[6pt] \Gamma\left(\tfrac12\right)=\sqrt\pi\end{gathered}`, "gamma, עצרת, הרחבה"),
    theorem("memoryless", "חוסר זיכרון של המעריכית", r`
**משפט.** אם $X\sim Exp(\lambda)$ אז $P(X>s+t\mid X>s)=P(X>t)$ לכל $s,t\ge0$. זו ההתפלגות הרציפה היחידה עם התכונה הזאת.
**רעיון ההוכחה:** $\frac{e^{-\lambda(s+t)}}{e^{-\lambda s}}=e^{-\lambda t}$.
**דוגמה.** מכשיר עם אורך חיים מעריכי שעובד כבר $5$ שנים הוא "כמו חדש".`, "memoryless, זיכרון"),
    theorem("poisson-process", "פואסון ומעריכית יחד", r`
**אירועים בקצב** $\lambda$ **ליחידת זמן:**
- מספר האירועים בזמן $t$: $Pois(\lambda t)$
- הזמן עד האירוע הבא: $Exp(\lambda)$
- הזמן עד האירוע ה-$n$: $\Gamma(n,\lambda)$
**הקשר:** $P(T_1>t)=P(N_t=0)=e^{-\lambda t}$.`, "תהליך פואסון, זמן המתנה"),
    method("identify", "ספירה או מדידה", r`
**איך מזהים התפלגות רציפה**
- מודדים זמן עד אירוע, בלי זיכרון: מעריכית
- זמן עד כמה אירועים: גמא
- "נבחר באקראי בקטע": אחידה
- גובה, משקל, טעות מדידה, סכום או ממוצע של הרבה: נורמלית
אם **סופרים** אירועים בזמן נתון זו פואסון. אם **מודדים** זמן בין אירועים זו מעריכית.`, "זיהוי, איזו התפלגות"),
    pitfall("normal-variance", "שונות או סטיית תקן", r`**שים לב:** ב-$N(\mu,\sigma^2)$ הפרמטר השני הוא השונות. $N(50,16)$ פירושו $\sigma=4$. בסכום של בלתי תלויים מחברים שונויות, לא סטיות תקן.`, "סטיית תקן"),
  ]),
  ...topic("prob.transform", [
    theorem("formula", "נוסחת הטרנספורמציה", r`
**משפט.** אם $Y=g(X)$, כאשר $g$ מונוטונית ממש וגזירה ו-$h=g^{-1}$, אז לכל $y$ בתמונה של $g$:
$$f_Y(y)=f_X\left(h(y)\right)\cdot\left|h'(y)\right|$$
**רעיון ההוכחה:** גוזרים את $F_Y(y)=F_X\left(h(y)\right)$, ובמונוטונית יורדת $1-F_X\left(h(y)\right)$.`, "החלפת משתנה, טרנספורמציה"),
    method("via-cdf", "טרנספורמציה דרך CDF", r`
**התפלגות של** $Y=g(X)$. עובד תמיד.
1. התחום: אילו ערכים $Y$ מקבל.
2. כותבים $F_Y(y)=P\left(g(X)\le y\right)$ ופותרים את האי-שוויון ל-$X$.
3. מבטאים בעזרת $F_X$.
4. גוזרים לפי $y$, עם נגזרת פנימית.
5. כותבים את הצפיפות עם התחום.
**דוגמה.** $X\sim U(0,1)$, $Y=-\frac{\ln X}\lambda$: $F_Y(y)=P\left(X\ge e^{-\lambda y}\right)=1-e^{-\lambda y}$ עבור $y>0$. לכן $Y\sim Exp(\lambda)$.`, "cdf, צפיפות של פונקציה"),
    method("square", "פונקציה לא מונוטונית: ריבוע", r`
**הצפיפות של** $Y=X^2$ עבור $y>0$
$$F_Y(y)=P\left(-\sqrt y\le X\le\sqrt y\right)=F_X(\sqrt y)-F_X(-\sqrt y)$$
$$f_Y(y)=\frac{f_X(\sqrt y)+f_X(-\sqrt y)}{2\sqrt y}$$
**דוגמה.** $X\sim N(0,1)$ נותן $f_Y(y)=\frac1{\sqrt{2\pi y}}e^{-y/2}$, התפלגות חי-בריבוע עם דרגת חופש אחת.`, "ריבוע, חי בריבוע, ערך מוחלט"),
    method("min-max", "מקסימום ומינימום", r`
**מקסימום ומינימום של בלתי תלויים** $X_1,\dots,X_n$ עם אותה $F$
- $F_{\max}(t)=P(X_1\le t,\dots,X_n\le t)=F(t)^n$
- $1-F_{\min}(t)=P(X_1>t,\dots,X_n>t)=\left(1-F(t)\right)^n$
גוזרים כדי לקבל צפיפות.
**דוגמה.** מינימום של $n$ מעריכיות הוא $Exp(n\lambda)$. מקסימום של $n$ אחידות ב-$(0,1)$: $f(t)=nt^{n-1}$ ותוחלת $\frac n{n+1}$.`, "max, min, הראשון, האחרון"),
    theorem("inverse-cdf", "יצירת משתנה מאחידה", r`
**משפט.** אם $U\sim U(0,1)$ ו-$F$ רציפה ועולה ממש, אז ל-$X=F^{-1}(U)$ יש פונקציית התפלגות $F$.
**רעיון ההוכחה:** $P\left(F^{-1}(U)\le x\right)=P\left(U\le F(x)\right)=F(x)$.
**שימוש:** סימולציה במחשב.`, "סימולציה, הגרלה"),
    pitfall("jacobian", "לא רק מציבים", r`**שים לב:** $f_Y(y)\ne f_X\left(h(y)\right)$. חייבים לכפול ב-$|h'(y)|$. ב-CDF, לעומת זאת, רק מציבים.`, "יעקוביאן, נגזרת פנימית"),
    pitfall("direction", "היפוך האי-שוויון", r`**שים לב:** כש-$g$ יורדת, למשל $Y=1-X$ או $Y=\frac1X$ בחיוביים, האי-שוויון מתהפך: $P(1-X\le y)=P(X\ge1-y)=1-F_X(1-y)$.`, "יורדת"),
    pitfall("support", "התחום החדש", r`**שים לב:** תמיד כותבים לאילו $y$ הנוסחה תקפה. אם $X\sim U(0,1)$ ו-$Y=2X+3$, אז $Y\in(3,5)$. בלי התחום האינטגרל של הצפיפות לא יהיה $1$.`, "תחום, תומך"),
  ]),
];

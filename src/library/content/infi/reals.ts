import { definition, formula, method, pitfall, r, theorem, topic } from "../build";

/** Calculus 1, tab 1: functions and the real numbers. */
export default [
  ...topic("inf.functions", [
    definition("function", "פונקציה, תחום ותמונה", r`
**הגדרה.** פונקציה $f:A\to B$ מתאימה לכל $x\in A$ ערך אחד ויחיד $f(x)\in B$.
- $A$ הוא התחום, $B$ הוא הטווח.
- התמונה היא הערכים שמתקבלים בפועל: $f(A)=\{f(x):x\in A\}\subseteq B$.
**דוגמה.** עבור $f:\mathbb{R}\to\mathbb{R}$, $f(x)=x^2$ הטווח הוא $\mathbb{R}$ והתמונה היא $[0,\infty)$.`, "טווח, תחום הגדרה, מקור"),
    definition("injective", "חד-חד-ערכית ועל", r`
**הגדרה.** תהי $f:A\to B$.
- חד-חד-ערכית (חח״ע): $f(x_1)=f(x_2)$ גורר $x_1=x_2$.
- על: לכל $y\in B$ קיים $x\in A$ כך ש-$f(x)=y$.
- הפיכה: גם חח״ע וגם על.
**דוגמה נגדית.** $f(x)=x^2$ מ-$\mathbb{R}$ ל-$\mathbb{R}$ לא חח״ע כי $f(1)=f(-1)$, ולא על כי $-1$ לא מתקבל.`, "חחע, על, הפיכה, injective, surjective"),
    definition("inverse", "פונקציה הפוכה", r`
**הגדרה.** אם $f:A\to B$ חח״ע ועל, ההפוכה $f^{-1}:B\to A$ מקיימת
$$f^{-1}(y)=x\iff f(x)=y$$
הגרף של $f^{-1}$ הוא שיקוף של הגרף של $f$ בישר $y=x$.`, "הופכית, inverse, שיקוף"),
    formula("inverse-compose", "הרכבה עם ההפוכה", r`\begin{gathered}f^{-1}(f(x))=x\quad(x\in A)\\[6pt] f(f^{-1}(y))=y\quad(y\in B)\end{gathered}`, "הופכית"),
    method("find-inverse", "הוכחת חח״ע ומציאת ההפוכה", r`
**חד-חד-ערכיות ופונקציה הפוכה**
1. מניחים $f(x_1)=f(x_2)$ ומגיעים בשקילויות ל-$x_1=x_2$. דרך אחרת: מראים ש-$f$ עולה ממש או יורדת ממש.
2. כותבים $y=f(x)$ ומבודדים את $x$.
3. התחום של $f^{-1}$ הוא התמונה של $f$. קובעים אותו לפני שמחליפים אותיות.
4. מחליפים בין $x$ ל-$y$.
**דוגמה.** $f(x)=\frac{2x+1}{x-3}$ נותנת $x=\frac{3y+1}{y-2}$, ולכן $f^{-1}(x)=\frac{3x+1}{x-2}$ עבור $x\ne 2$.`, "הופכית, בידוד"),
    definition("composition", "הרכבת פונקציות", r`
**הגדרה.** $(f\circ g)(x)=f(g(x))$. התחום הוא כל $x$ בתחום של $g$ שעבורו $g(x)$ בתחום של $f$.
**דוגמה.** עבור $f(x)=\sqrt x$ ו-$g(x)=1-x^2$: $(f\circ g)(x)=\sqrt{1-x^2}$ בתחום $[-1,1]$, ואילו $(g\circ f)(x)=1-x$ בתחום $x\ge 0$.`, "מורכבת, composition"),
    definition("parity", "זוגיות ומחזוריות", r`
**הגדרה.** בתחום סימטרי סביב $0$:
- זוגית: $f(-x)=f(x)$. סימטריה לציר $y$.
- אי-זוגית: $f(-x)=-f(x)$. סימטריה לראשית.
- מחזורית עם מחזור $T>0$: $f(x+T)=f(x)$ לכל $x$.
כל פונקציה בתחום סימטרי היא סכום של זוגית ואי-זוגית:
$$f(x)=\frac{f(x)+f(-x)}2+\frac{f(x)-f(-x)}2$$`, "זוגית, אי זוגית, מחזור"),
    formula("arcs", "הפונקציות הטריגונומטריות ההפוכות", r`\begin{gathered}\arcsin:[-1,1]\to\left[-\tfrac\pi2,\tfrac\pi2\right]\\[6pt] \arccos:[-1,1]\to[0,\pi]\\[6pt] \arctan:\mathbb{R}\to\left(-\tfrac\pi2,\tfrac\pi2\right)\end{gathered}`, "arcsin, arccos, arctan, הופכית"),
    formula("arcs-sum", "סכום arcsin ו-arccos", r`\arcsin x+\arccos x=\frac\pi2\qquad(-1\le x\le 1)`, "arcsin, arccos"),
    formula("hyperbolic", "פונקציות היפרבוליות", r`\begin{gathered}\sinh x=\frac{e^x-e^{-x}}2\\[6pt] \cosh x=\frac{e^x+e^{-x}}2\\[6pt] \cosh^2x-\sinh^2x=1\end{gathered}`, "sinh, cosh, היפרבולית"),
    pitfall("inverse-notation", "הפוכה אינה אחד חלקי", r`**שים לב:** $f^{-1}(x)$ היא הפונקציה ההפוכה ולא $\frac1{f(x)}$. למשל ההפוכה של $e^x$ היא $\ln x$, ואחד חלקי $e^x$ הוא $e^{-x}$.`, "הופכית"),
    pitfall("arcsin-sin", "‎arcsin(sin x) לא תמיד x", r`**שים לב:** $\arcsin(\sin x)=x$ רק עבור $-\frac\pi2\le x\le\frac\pi2$. למשל $\arcsin(\sin\pi)=0$ ולא $\pi$.`, "arcsin"),
  ]),
  ...topic("inf.reals", [
    definition("bounds", "חסם מלעיל וחסם מלרע", r`
**הגדרה.** תהי $\emptyset\ne A\subseteq\mathbb{R}$.
- $M$ הוא חסם מלעיל של $A$ אם $a\le M$ לכל $a\in A$.
- $m$ הוא חסם מלרע של $A$ אם $a\ge m$ לכל $a\in A$.
- $A$ חסומה אם יש לה שני החסמים. באופן שקול: קיים $K$ כך ש-$|a|\le K$ לכל $a\in A$.`, "חסומה, חסם עליון, חסם תחתון"),
    definition("sup", "סופרמום ואינפימום", r`
**הגדרה.** $\sup A$ הוא החסם המלעיל הקטן ביותר של $A$, ו-$\inf A$ הוא החסם המלרע הגדול ביותר.
אם $\sup A\in A$, הוא המקסימום של $A$.
**דוגמה.** ל-$A=[0,1)$ מתקיים $\sup A=1$ ואין מקסימום, ו-$\inf A=\min A=0$.`, "supremum, infimum, חסם עליון, מקסימום"),
    theorem("sup-epsilon", "אפיון הסופרמום בעזרת אפסילון", r`
**משפט.** $M=\sup A$ אם ורק אם:
1. $a\le M$ לכל $a\in A$.
2. לכל $\varepsilon>0$ קיים $a\in A$ כך ש-$a>M-\varepsilon$.
**רעיון ההוכחה:** תנאי 2 אומר שאף מספר קטן מ-$M$ אינו חסם מלעיל.`, "supremum, אפסילון"),
    theorem("completeness", "אקסיומת השלמות", r`
**אקסיומה.** לכל קבוצה לא ריקה וחסומה מלעיל ב-$\mathbb{R}$ יש סופרמום ב-$\mathbb{R}$. לכל קבוצה לא ריקה וחסומה מלרע יש אינפימום.
**דוגמה נגדית ב-**$\mathbb{Q}$. לקבוצה $\{q\in\mathbb{Q}:q^2<2\}$ אין סופרמום רציונלי, כי $\sqrt2\notin\mathbb{Q}$.`, "שלמות, completeness, רציונליים"),
    theorem("archimedes", "תכונת ארכימדס", r`
**משפט.** לכל $x\in\mathbb{R}$ קיים $n\in\mathbb{N}$ כך ש-$n>x$. בפרט לכל $\varepsilon>0$ קיים $n$ כך ש-$\frac1n<\varepsilon$.
**רעיון ההוכחה:** אם $\mathbb{N}$ חסומה מלעיל, יש לה סופרמום $s$. אז קיים $n>s-1$, ולכן $n+1>s$ בסתירה.`, "archimedes"),
    theorem("density", "צפיפות הרציונליים והאי-רציונליים", r`
**משפט.** בין כל שני ממשיים $a<b$ יש מספר רציונלי וגם מספר אי-רציונלי.
**רעיון ההוכחה:** בוחרים $n$ כך ש-$\frac1n<b-a$. כפולות של $\frac1n$ צפופות מכדי לדלג על הקטע $(a,b)$. לאי-רציונלי מזיזים ב-$\sqrt2$.`, "רציונלי, אי רציונלי"),
    formula("triangle", "אי-שוויון המשולש", r`|x+y|\le|x|+|y|\qquad \bigl||x|-|y|\bigr|\le|x-y|`, "ערך מוחלט, המשולש ההפוך"),
    formula("abs-interval", "ערך מוחלט כמרחק", r`|x-a|<\varepsilon\iff a-\varepsilon<x<a+\varepsilon`, "ערך מוחלט, סביבה"),
    theorem("bernoulli", "אי-שוויון ברנולי", r`
**משפט.** לכל $x\ge-1$ ולכל $n\in\mathbb{N}$:
$$(1+x)^n\ge 1+nx$$
**רעיון ההוכחה:** אינדוקציה. בצעד כופלים ב-$1+x\ge0$ ומשמיטים את האיבר $nx^2\ge0$.
**דוגמה נגדית.** בלי התנאי זה לא תמיד נכון: עבור $x=-4$ ו-$n=3$ מקבלים $-27\ge-11$, שאינו נכון.`, "bernoulli, אינדוקציה"),
    formula("means", "אי-שוויון הממוצעים", r`\frac{a+b}2\ge\sqrt{ab}\qquad(a,b\ge0)`, "ממוצע חשבוני, ממוצע הנדסי"),
    formula("newton", "הבינום של ניוטון", r`(a+b)^n=\sum_{k=0}^{n}\binom nk a^{n-k}b^k`, "בינום"),
    method("prove-sup", "הוכחה ש-M הוא סופרמום", r`
**כדי להוכיח ש-**$M=\sup A$
1. חסם: יהי $a\in A$. מראים $a\le M$.
2. הקטן ביותר: יהי $\varepsilon>0$. מחפשים $a\in A$ כך ש-$a>M-\varepsilon$.
3. בטיוטה פותרים את האי-שוויון לפי הפרמטר של $A$ ובוחרים ערך מתאים, בדרך כלל בעזרת ארכימדס.
**דוגמה.** עבור $A=\left\{\frac{n}{n+1}:n\in\mathbb{N}\right\}$ ו-$M=1$: דורשים $\frac1{n+1}<\varepsilon$, ובוחרים $n>\frac1\varepsilon$.`, "supremum, אפסילון"),
    method("abs-inequality", "אי-שוויון עם ערכים מוחלטים", r`
**אי-שוויון עם כמה ערכים מוחלטים**
1. מוצאים את האפסים של כל ביטוי בתוך ערך מוחלט. הם מחלקים את הישר לקטעים.
2. בכל קטע מסירים את הערכים המוחלטים לפי הסימן ופותרים.
3. חותכים כל פתרון עם הקטע שלו, ומאחדים את התוצאות.`, "ערך מוחלט, מקרים"),
    pitfall("sup-max", "סופרמום אינו תמיד מקסימום", r`**שים לב:** לקבוצה חסומה תמיד יש סופרמום, אבל לא תמיד מקסימום. לפני שכותבים $\max A$ צריך להראות שהערך שייך ל-$A$.`, "מקסימום"),
  ]),
];

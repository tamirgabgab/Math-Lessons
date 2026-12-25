import { formula, method, pitfall, r, topic } from "./build";

export default [
  ...topic("explog.derivative", [
    formula("exp", "נגזרת של e בחזקת x", r`\left(e^x\right)'=e^x\qquad \left(e^{f(x)}\right)'=f'(x)\,e^{f(x)}`, "מעריכית"),
    formula("a-exp", "נגזרת של a בחזקת x", r`\left(a^x\right)'=a^x\ln a\qquad \left(a^{f(x)}\right)'=f'(x)\,a^{f(x)}\ln a`, "מעריכית"),
    formula("ln", "נגזרת של ln", r`(\ln x)'=\frac1x\qquad \left(\ln f(x)\right)'=\frac{f'(x)}{f(x)}`, "לוגריתם"),
    formula("log", "נגזרת של לוגריתם בבסיס a", r`(\log_a x)'=\frac1{x\ln a}`, "לוגריתם"),
    formula("limits-exp", "התנהגות של e בחזקת x", r`\lim_{x\to-\infty}e^x=0\qquad \lim_{x\to\infty}e^x=\infty`, "גבול, אסימפטוטה"),
    formula("limits-ln", "התנהגות של ln", r`\lim_{x\to0^+}\ln x=-\infty\qquad \lim_{x\to\infty}\ln x=\infty`, "גבול, אסימפטוטה"),
    formula("dominance", "מעריכית מנצחת חזקה, חזקה מנצחת ln", r`\lim_{x\to-\infty}x^ne^x=0\qquad \lim_{x\to\infty}\frac{\ln x}{x^n}=0\qquad (n\in\mathbb{N})`, "גבול"),
    method("exp-investigation", "חקירה עם פונקציה מעריכית", r`
**חקירה עם** $e^x$
1. $e^{f}$ תמיד חיובי, ולכן הסימן נקבע לפי שאר הגורמים.
2. בנגזרת מוציאים את $e^{f}$ מחוץ לסוגריים.
3. אסימפטוטה אופקית בודקים לחוד ב-$+\infty$ וב-$-\infty$. לעיתים קרובות יש רק בצד אחד.
4. משוואה עם $e^{2x}$ ו-$e^x$: הצבה $t=e^x$, $t>0$.`, "אסימפטוטה, e"),
    method("ln-investigation", "חקירה עם ln", r`
**חקירה עם** $\ln$
1. תחום: הביטוי בתוך ה-$\ln$ חיובי. אם $\ln$ במכנה, דורשים גם $\ln(\dots)\ne 0$.
2. בכל קצה של התחום בודקים גבול חד-צדדי. ב-$x\to0^+$ מתקיים $\ln x\to-\infty$.
3. $\ln x=c$ נותן $x=e^c$.
4. $\frac1{\ln x}\to 0$ כאשר $x\to 0^+$: שם אין אסימפטוטה אנכית אלא חור בקצה.`, "אסימפטוטה, תחום"),
    pitfall("ln-domain", "תחום לפני איחוד לוגריתמים", r`**שים לב:** $\ln(x^2-1)$ מוגדרת גם ל-$x<-1$, אבל $\ln(x-1)+\ln(x+1)$ רק ל-$x>1$. את התחום קובעים לפי הצורה המקורית.`),
  ]),
  ...topic("explog.integral", [
    formula("exp", "אינטגרל של e בחזקת ביטוי לינארי", r`\int e^{ax+b}\,dx=\frac1a e^{ax+b}+C`, "מעריכית"),
    formula("a-exp", "אינטגרל של a בחזקת x", r`\int a^x\,dx=\frac{a^x}{\ln a}+C`, "מעריכית"),
    formula("one-over-x", "אינטגרל של אחד חלקי x", r`\int\frac{dx}{x}=\ln|x|+C`, "ln"),
    formula("one-over-linear", "אחד חלקי ביטוי לינארי", r`\int\frac{dx}{ax+b}=\frac1a\ln|ax+b|+C`, "ln"),
    formula("log-derivative", "נגזרת חלקי פונקציה", r`\int\frac{f'(x)}{f(x)}\,dx=\ln|f(x)|+C`, "ln, הצבה"),
    formula("exp-inner", "נגזרת כפול e", r`\int f'(x)\,e^{f(x)}\,dx=e^{f(x)}+C`, "הצבה"),
    formula("tan", "אינטגרל של טנגנס", r`\int\tan x\,dx=-\ln|\cos x|+C`, "טריגונומטרי"),
    formula("ln-power", "חזקה של ln חלקי x", r`\int\frac{(\ln x)^n}{x}\,dx=\frac{(\ln x)^{n+1}}{n+1}+C\qquad (n\ne -1)`, "הצבה"),
    method("rational", "חילוק פולינומים עם שארית", r`
**מונה שדרגתו גדולה או שווה למכנה**
1. מחלקים: $\frac{x^2+3x+5}{x+1}=x+2+\frac3{x+1}$.
2. מחשבים אינטגרל לכל חלק: $\frac{x^2}2+2x+3\ln|x+1|+C$.`, "שארית, רציונלית"),
    method("verify-derivative", "אינטגרל לפי נגזרת מסעיף קודם", r`
**"הראה ש-**$F'=\dots$ **ומצא את האינטגרל"**
1. גוזרים את $F$ ומשווים לביטוי שצריך לחשב לו אינטגרל.
2. אם יש הבדל במספר כופלים או מחלקים בו.
3. אם יש מחובר עודף, מעבירים אגף ומחשבים לו אינטגרל לחוד.`, "x ln x"),
    pitfall("abs", "ערך מוחלט ב-ln", r`**שים לב:** $\int\frac{dx}x=\ln|x|+C$. בלי ערך מוחלט הקדומה לא מוגדרת עבור $x$ שלילי.`),
    pitfall("cross-asymptote", "אינטגרל מעבר לאסימפטוטה", r`**שים לב:** אי אפשר לחשב אינטגרל מסוים בקטע שיש בו אסימפטוטה אנכית.`),
  ]),
];

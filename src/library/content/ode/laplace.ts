import { definition, formula, method, pitfall, theorem, topic } from "../build";

const r = String.raw;

/** The Laplace transform: the table, the inverse, and what it is for. */
export default [
  ...topic("de.laplace", [
    definition("definition", "התמרת לפלס", r`
לפונקציה $f(t)$ שמוגדרת עבור $t\ge0$:
$$F(s)=\mathcal{L}\{f(t)\}=\int_0^\infty e^{-st}f(t)\,dt$$
ההתמרה מחליפה פונקציה של $t$ בפונקציה של $s$. היא מוגדרת לכל $s$ שהאינטגרל מתכנס בו.
**הרעיון:** גזירה לפי $t$ הופכת לכפל ב-$s$, ולכן משוואה דיפרנציאלית הופכת למשוואה אלגברית.`, "transform, אינטגרל לא אמיתי, הגדרה"),
    formula("table", "טבלת ההתמרות", r`\begin{array}{c|c}f(t)&F(s)\\\hline 1&\frac1s\\[4pt]t^n&\frac{n!}{s^{n+1}}\\[4pt]e^{at}&\frac1{s-a}\\[4pt]\cos bt&\frac s{s^2+b^2}\\[4pt]\sin bt&\frac b{s^2+b^2}\\[4pt]\cosh bt&\frac s{s^2-b^2}\\[4pt]\sinh bt&\frac b{s^2-b^2}\end{array}`, "התמרות יסודיות, טבלה"),
    theorem("linear", "לינאריות", r`
$$\mathcal{L}\{\alpha f+\beta g\}=\alpha F(s)+\beta G(s)$$
**למה:** האינטגרל לינארי.
**שימו לב:** ההתמרה של מכפלה **איננה** מכפלת ההתמרות. למכפלה $F\cdot G$ מתאימה הקונבולוציה.`, "סכום, קבוע"),
    theorem("shift", "משפט ההזזה: כפל באקספוננט", r`
$$\mathcal{L}\{e^{at}f(t)\}=F(s-a)$$
כפל ב-$e^{at}$ מחליף כל $s$ ב-$s-a$.
**דוגמה.** $\mathcal{L}\{\cos3t\}=\frac s{s^2+9}$, ולכן $\mathcal{L}\{e^{2t}\cos3t\}=\frac{s-2}{(s-2)^2+9}$.
**למה:** $\int_0^\infty e^{-st}e^{at}f(t)\,dt=\int_0^\infty e^{-(s-a)t}f(t)\,dt$.`, "הזזה ב-s, translation"),
    theorem("times-t", "כפל ב-t", r`
$$\mathcal{L}\{t\,f(t)\}=-F'(s),\qquad \mathcal{L}\{t^nf(t)\}=(-1)^nF^{(n)}(s)$$
**דוגמה.** $\mathcal{L}\{t\sin2t\}=-\left(\frac2{s^2+4}\right)'=\frac{4s}{(s^2+4)^2}$.
**למה:** גוזרים לפי $s$ מתחת לסימן האינטגרל, ו-$\frac{d}{ds}e^{-st}=-te^{-st}$.`, "נגזרת של ההתמרה"),
    theorem("existence", "מתי ההתמרה קיימת", r`
אם $f$ רציפה למקוטעין, ויש קבועים $M,a$ כך ש-$|f(t)|\le Me^{at}$ לכל $t$ גדול, אז $F(s)$ קיימת לכל $s>a$, ומתקיים $\lim_{s\to\infty}F(s)=0$.
**דוגמה נגדית:** ל-$e^{t^2}$ אין התמרה, כי היא גדלה מהר מכל אקספוננט.
**מסקנה:** $\frac{s^2}{s^2+1}$ היא לא התמרה של פונקציה כזאת, כי היא לא שואפת ל-$0$.`, "סדר מעריכי, התכנסות"),
  ]),
  ...topic("de.laplace-inverse", [
    method("steps", "איך מוצאים התמרה הפוכה", r`
**נתון** $F(s)=\frac{P(s)}{Q(s)}$, והמעלה של $P$ קטנה מהמעלה של $Q$.
1. מפרקים את המכנה לגורמים.
2. מפרקים לשברים חלקיים.
3. בגורם ריבועי בלי שורשים משלימים לריבוע: $s^2+2s+5=(s+1)^2+4$.
4. מפצלים את המונה לכפולה של $s-a$ ולקבוע.
5. קוראים כל שבר מהטבלה.`, "שברים חלקיים, inverse, הפוכה"),
    formula("table", "טבלה להתמרה הפוכה", r`\begin{array}{c|c}F(s)&f(t)\\\hline \frac1{s-a}&e^{at}\\[4pt]\frac1{(s-a)^n}&\frac{t^{n-1}}{(n-1)!}e^{at}\\[4pt]\frac{s-a}{(s-a)^2+b^2}&e^{at}\cos bt\\[4pt]\frac1{(s-a)^2+b^2}&\frac1be^{at}\sin bt\\[4pt]\frac s{(s^2+b^2)^2}&\frac1{2b}t\sin bt\\[4pt]\frac1{(s^2+b^2)^2}&\frac1{2b^3}(\sin bt-bt\cos bt)\end{array}`, "טבלה הפוכה, שורש כפול"),
    method("fractions", "מוצאים את המספרים בשברים החלקיים", r`
**דוגמה.** $\frac{2s+1}{(s-1)^2(s+2)}=\frac A{s-1}+\frac B{(s-1)^2}+\frac C{s+2}$
מכנה משותף: $\ 2s+1=A(s-1)(s+2)+B(s+2)+C(s-1)^2$.
- $s=1$: $\ 3=3B$, ולכן $B=1$.
- $s=-2$: $\ -3=9C$, ולכן $C=-\frac13$.
- המקדם של $s^2$: $\ 0=A+C$, ולכן $A=\frac13$.`, "הצבת שורשים, השוואת מקדמים, A B C"),
    pitfall("split", "לפצל את המונה לפי s−a", r`
**דוגמה.** $\frac{s+3}{(s+1)^2+4}$. המונה הוא $s+3$ ולא $s+1$.
$$\frac{s+3}{(s+1)^2+4}=\frac{s+1}{(s+1)^2+4}+\frac2{(s+1)^2+4}\ \to\ e^{-t}(\cos2t+\sin2t)$$
**טעות נפוצה:** לכתוב $\cos2t$ בלי $e^{-t}$, או לשכוח לחלק ב-$b$ בסינוס.`, "השלמה לריבוע, הזזה"),
  ]),
  ...topic("de.laplace-ode", [
    formula("derivatives", "התמרה של נגזרות", r`\begin{gathered}\mathcal{L}\{y'\}=sY-y(0)\\\mathcal{L}\{y''\}=s^2Y-s\,y(0)-y'(0)\\\mathcal{L}\{y'''\}=s^3Y-s^2y(0)-s\,y'(0)-y''(0)\end{gathered}`, "נגזרת, תנאי התחלה"),
    method("steps", "פתרון מד״ר בלפלס", r`
**מתי:** משוואה לינארית עם מקדמים קבועים ותנאי התחלה ב-$t=0$.
1. מתמירים את שני האגפים ומציבים את תנאי ההתחלה.
2. מכנסים את $Y$: $\ (as^2+bs+c)Y=\dots$
3. מבודדים את $Y(s)$ וכותבים כשבר אחד.
4. שברים חלקיים והתמרה הפוכה.
**היתרון:** תנאי ההתחלה נכנסים מיד, ואין צורך לחפש פתרון פרטי לחוד.`, "בעיית התחלה, IVP"),
    method("example", "דוגמה: y'' + y = 1", r`
$y''+y=1$, $\ y(0)=0$, $\ y'(0)=0$.
1. $\ s^2Y+Y=\frac1s$
2. $\ Y=\frac1{s(s^2+1)}=\frac1s-\frac s{s^2+1}$
3. $\ y(t)=1-\cos t$
**בדיקה:** $y''+y=\cos t+1-\cos t=1$, ו-$y(0)=0$.`, "דוגמה פתורה"),
    pitfall("start", "תנאי ההתחלה חייבים להיות ב-0", r`
הנוסחה $\mathcal{L}\{y'\}=sY-y(0)$ משתמשת בערך ב-$t=0$.
אם נתון $y(1)=3$, מציבים $\tau=t-1$ ופותרים עבור $u(\tau)=y(\tau+1)$, ואז $u(0)=3$.
**עוד טעות נפוצה:** סימן. $\ \mathcal{L}\{y''\}=s^2Y-sy(0)-y'(0)$, ושני המינוסים נשארים גם כשהתנאי שלילי.`, "תנאי התחלה, סימנים, הזזה בזמן"),
  ]),
  ...topic("de.convolution", [
    definition("definition", "קונבולוציה", r`
$$(f*g)(t)=\int_0^tf(\tau)\,g(t-\tau)\,d\tau$$
**תכונות:** $f*g=g*f$, $\ f*(g+h)=f*g+f*h$, $\ (f*g)*h=f*(g*h)$.
**שימו לב:** $1*f=\int_0^tf(\tau)\,d\tau$, ובדרך כלל $1*f\ne f$.`, "convolution, כפל קונבולוציה"),
    theorem("theorem", "משפט הקונבולוציה", r`
$$\mathcal{L}\{f*g\}=F(s)\cdot G(s)$$
ולכן $\mathcal{L}^{-1}\{F(s)G(s)\}=f*g$, גם בלי שברים חלקיים.
**דוגמה.** $\frac1{s^2(s^2+1)}=\frac1{s^2}\cdot\frac1{s^2+1}$, ולכן ההתמרה ההפוכה היא $t*\sin t=t-\sin t$.
**מקרה פרטי:** $\mathcal{L}\left\{\int_0^tf(\tau)\,d\tau\right\}=\frac{F(s)}s$.`, "מכפלה, אינטגרל, הוכחה בהחלפת סדר"),
    method("integral", "משוואה אינטגרלית", r`
**הצורה:** $\ y(t)=g(t)+\int_0^tk(t-\tau)\,y(\tau)\,d\tau$
1. מזהים קונבולוציה: $\ y=g+k*y$.
2. מתמירים: $\ Y=G+K\cdot Y$.
3. מבודדים: $\ Y=\frac G{1-K}$, וממשיכים להתמרה הפוכה.
**דוגמה.** $y(t)=t-\int_0^t(t-\tau)y(\tau)\,d\tau$: $\ Y=\frac1{s^2}-\frac1{s^2}Y$, ולכן $Y=\frac1{s^2+1}$ ו-$y=\sin t$.`, "וולטרה, Volterra, גרעין"),
  ]),
];

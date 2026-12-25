import { definition, formula, method, pitfall, r, theorem, topic } from "../build";

/** Calculus 1, tab 7: techniques of integration, the Riemann integral, applications and improper integrals. */
export default [
  ...topic("inf.integration", [
    definition("antiderivative", "פונקציה קדומה", r`
**הגדרה.** $F$ קדומה של $f$ בקטע $I$ אם $F'(x)=f(x)$ לכל $x\in I$.
**משפט.** כל שתי קדומות באותו קטע נבדלות בקבוע, ולכן $\int f(x)\,dx=F(x)+C$.`, "אינטגרל לא מסוים, קבוע"),
    formula("parts", "אינטגרציה בחלקים", r`\begin{gathered}\int u\,v'\,dx=uv-\int u'v\,dx\\[6pt] \int_a^bu\,v'\,dx=\Big[uv\Big]_a^b-\int_a^bu'v\,dx\end{gathered}`, "חלקים, parts"),
    formula("arctan-arcsin", "אינטגרלים שנותנים arctan ו-arcsin", r`\begin{gathered}\int\frac{dx}{x^2+a^2}=\frac1a\arctan\frac xa+C\\[6pt] \int\frac{dx}{\sqrt{a^2-x^2}}=\arcsin\frac xa+C\qquad(a>0)\end{gathered}`, "arctan, arcsin, מיידי"),
    formula("sqrt-log", "שורש של ריבוע ועוד קבוע", r`\begin{gathered}\int\frac{dx}{\sqrt{x^2+k}}=\ln\left|x+\sqrt{x^2+k}\right|+C\\[6pt] \int\frac{dx}{x^2-a^2}=\frac1{2a}\ln\left|\frac{x-a}{x+a}\right|+C\end{gathered}`, "ln, שורש, מיידי"),
    formula("sec", "אחד חלקי סינוס וקוסינוס", r`\begin{gathered}\int\frac{dx}{\cos x}=\ln\left|\frac1{\cos x}+\tan x\right|+C\\[6pt] \int\frac{dx}{\sin x}=\ln\left|\tan\frac x2\right|+C\end{gathered}`, "sec, csc"),
    formula("ln", "האינטגרל של ln", r`\int\ln x\,dx=x\ln x-x+C`, "חלקים, לוגריתם"),
    method("choose", "איזו שיטה לבחור", r`
**בחירת שיטה**
1. מיידי, או מיידי אחרי פישוט, זהות או פירוק המונה.
2. רואים פונקציה והנגזרת שלה: הצבה.
3. מכפלה של שני סוגים שונים (פולינום עם $e^x$, $\sin$, $\ln$): חלקים.
4. פונקציה רציונלית: חילוק פולינומים אם צריך, ואז שברים חלקיים.
5. $\sqrt{a^2-x^2}$, $\sqrt{a^2+x^2}$, $\sqrt{x^2-a^2}$: הצבה טריגונומטרית.
6. $\sqrt[n]{ax+b}$: הצבה $t=\sqrt[n]{ax+b}$.
7. פונקציה רציונלית של $\sin x$ ו-$\cos x$: $t=\tan\frac x2$, אם אין דרך קצרה יותר.`, "מפתח, שיטות אינטגרציה"),
    method("substitution", "הצבה", r`
**הצבה** $t=\varphi(x)$
1. $dt=\varphi'(x)\,dx$. מחליפים גם את $dx$.
2. לא נשאר $x$ באינטגרל החדש. אם נשאר, מבטאים אותו בעזרת $t$.
3. באינטגרל מסוים מחליפים את הגבולות ולא חוזרים ל-$x$.
**דוגמה.** $\int_0^2xe^{x^2}dx$ עם $t=x^2$: $\frac12\int_0^4e^t\,dt=\frac{e^4-1}2$.`, "substitution, החלפת משתנה"),
    method("parts-choose", "חלקים: מה גוזרים", r`
**בוחרים** $u$ **לפי הסדר:** $\ln$ והפוכות ($\arctan$, $\arcsin$), אחר כך פולינום, ובסוף $e^x$, $\sin$, $\cos$.
- $\int x^2e^x\,dx$: חלקים פעמיים, וכל פעם המעלה יורדת.
- $\int\ln x\,dx$, $\int\arctan x\,dx$: בוחרים $v'=1$.
- $\int e^x\sin x\,dx$: חלקים פעמיים, מתקבל שוב אותו אינטגרל, ומעבירים אגף:
$$\int e^x\sin x\,dx=\frac{e^x(\sin x-\cos x)}2+C$$`, "parts, מעגלי, ln"),
    method("partial-fractions", "שברים חלקיים", r`
**פירוק לשברים חלקיים** של $\frac{P(x)}{Q(x)}$
1. אם מעלת $P$ לא קטנה ממעלת $Q$: חילוק פולינומים.
2. מפרקים את $Q$ לגורמים. לכל גורם:
- $(x-a)$: $\frac A{x-a}$
- $(x-a)^2$: $\frac A{x-a}+\frac B{(x-a)^2}$
- $x^2+px+q$ ללא שורשים: $\frac{Ax+B}{x^2+px+q}$
3. כופלים במכנה, מציבים את השורשים ומשווים מקדמים.
**דוגמה.** $\frac{x+5}{(x-1)(x+2)}=\frac2{x-1}-\frac1{x+2}$, והאינטגרל $2\ln|x-1|-\ln|x+2|+C$.`, "רציונלית, פירוק, partial fractions"),
    method("complete-square", "מכנה ריבועי ללא שורשים", r`
**אינטגרל של** $\frac{Ax+B}{x^2+px+q}$ כאשר $p^2-4q<0$
1. יוצרים במונה את נגזרת המכנה: $Ax+B=\frac A2(2x+p)+\left(B-\frac{Ap}2\right)$.
2. החלק הראשון נותן $\frac A2\ln(x^2+px+q)$.
3. בחלק השני משלימים לריבוע ומקבלים $\arctan$.
**דוגמה.** $\int\frac{dx}{x^2+2x+5}=\int\frac{dx}{(x+1)^2+4}=\frac12\arctan\frac{x+1}2+C$.`, "השלמה לריבוע, arctan"),
    method("trig-substitution", "הצבה טריגונומטרית", r`
**ביטויים עם שורש של ריבוע** ($a>0$)
- $\sqrt{a^2-x^2}$: $x=a\sin t$, $|t|\le\frac\pi2$, ואז השורש הוא $a\cos t$
- $\sqrt{a^2+x^2}$: $x=a\tan t$, $|t|<\frac\pi2$, ואז השורש הוא $\frac a{\cos t}$
- $\sqrt{x^2-a^2}$: $x=\frac a{\cos t}$
בסוף חוזרים ל-$x$ בעזרת משולש ישר זווית.
**דוגמה.** $\int_0^a\sqrt{a^2-x^2}\,dx=a^2\int_0^{\pi/2}\cos^2t\,dt=\frac{\pi a^2}4$.`, "שורש, משולש, סינוס"),
    method("universal", "ההצבה האוניברסלית", r`
**הצבה** $t=\tan\frac x2$, עבור $-\pi<x<\pi$
$$\sin x=\frac{2t}{1+t^2}\qquad \cos x=\frac{1-t^2}{1+t^2}\qquad dx=\frac{2\,dt}{1+t^2}$$
האינטגרל הופך לפונקציה רציונלית של $t$.
**דוגמה.** $\int\frac{dx}{1+\cos x}=\int dt=\tan\frac x2+C$.`, "טנגנס חצי זווית, ויירשטראס"),
    method("trig-powers", "חזקות של סינוס וקוסינוס", r`
**אינטגרל של** $\sin^mx\cos^nx$
- אחת החזקות אי-זוגית: מפרישים גורם אחד ומציבים את השנייה. למשל $\cos^3x=(1-\sin^2x)\cos x$ ו-$t=\sin x$.
- שתיהן זוגיות: נוסחאות הורדת חזקה עם $\cos2x$.`, "הורדת חזקה, אי זוגית"),
    method("trig-fractions", "שבר עם סינוס וקוסינוס: קודם דרך קצרה", r`
**לפני ההצבה האוניברסלית בודקים:**
1. במכנה $1\pm\cos x$ או $1\pm\sin x$: כופלים בצמוד, ומקבלים $\sin^2x$ או $\cos^2x$.
2. החלפת $\sin x$ ב-$-\sin x$ הופכת סימן: $t=\cos x$. החלפת $\cos x$ ב-$-\cos x$ הופכת סימן: $t=\sin x$.
3. החלפת שניהם יחד לא משנה כלום: מחלקים ב-$\cos^2x$ ומציבים $t=\tan x$.
**דוגמה.** $\int\frac{dx}{1+\sin^2x}=\int\frac{dt}{1+2t^2}=\frac1{\sqrt2}\arctan(\sqrt2\tan x)+C$, עם $t=\tan x$.`, "צמוד, זוגיות, טנגנס"),
    pitfall("no-elementary", "פונקציות בלי קדומה אלמנטרית", r`
**אין נוסחה** בעזרת הפונקציות המוכרות לאינטגרלים האלה (משפט ליוביל):
$$\int e^{x^2}dx\qquad\int e^{-x^2}dx\qquad\int\frac{\sin x}x\,dx\qquad\int\frac{e^x}x\,dx\qquad\int\frac{dx}{\ln x}\qquad\int\sin(x^2)\,dx$$
קדומה יש, לפי המשפט היסודי: $F(x)=\int_a^xf(t)\,dt$. ערך של אינטגרל מסוים מחשבים מספרית, בטור, או בעזרת פרמטר.`, "ליוביל, פעמון, אי אפשר לחשב"),
    method("feynman", "הרחבה: שיטת פיינמן (גזירה לפי פרמטר)", r`
**אינטגרל מסוים שאין דרך ישירה אליו**
1. מגדירים $I(a)=\int f(x,a)\,dx$, כך שערך אחד של $a$ נותן את האינטגרל המבוקש.
2. גוזרים מתחת לסימן האינטגרל: $I'(a)=\int\frac{\partial f}{\partial a}(x,a)\,dx$. בוחרים את $a$ כך שהנגזרת מצמצמת את הגורם המפריע.
3. מחשבים את האינטגרל החדש ומקבלים את $I'(a)$.
4. אינטגרל חזרה לפי $a$, והקבוע מתוך ערך שבו $I$ ידוע.
5. מציבים את הערך המבוקש.
**מותר** כאשר $\left|\frac{\partial f}{\partial a}\right|\le g(x)$ לכל $a$ בקטע, ו-$\int g(x)\,dx$ מתכנס.
**דוגמה.** $I(a)=\int_0^1\frac{x^a-1}{\ln x}\,dx$: $I'(a)=\int_0^1x^a\,dx=\frac1{a+1}$, $I(0)=0$, ולכן $\int_0^1\frac{x^2-1}{\ln x}\,dx=\ln3$.`, "feynman, לייבניץ, פרמטר, גזירה מתחת לסימן האינטגרל"),
    pitfall("abs-root", "שורש של ריבוע בהצבה", r`**שים לב:** $\sqrt{\cos^2t}=|\cos t|$. לכן קובעים תחום ל-$t$ שבו הסימן ידוע. גם $\sqrt[n]{(\dots)^n}$ עם $n$ זוגי דורש ערך מוחלט.`, "ערך מוחלט"),
    pitfall("constant-interval", "קדומה בתחום שאינו קטע", r`**שים לב:** ב-$\int\frac{dx}x=\ln|x|+C$ הקבוע יכול להיות שונה ב-$x>0$ וב-$x<0$.`, "קבוע, ln"),
  ]),
  ...topic("inf.riemann", [
    definition("darboux", "סכומי דרבו ואינטגרביליות", r`
**הגדרה.** תהי $f$ חסומה ב-$[a,b]$ ו-$P:\ a=x_0<x_1<\dots<x_n=b$ חלוקה. $M_i$ ו-$m_i$ הם הסופרמום והאינפימום של $f$ ב-$[x_{i-1},x_i]$.
$$U(f,P)=\sum_{i=1}^nM_i\Delta x_i\qquad L(f,P)=\sum_{i=1}^nm_i\Delta x_i$$
$f$ אינטגרבילית אם $\inf_PU(f,P)=\sup_PL(f,P)$, והערך המשותף הוא $\int_a^bf(x)\,dx$.`, "darboux, רימן, חלוקה, סכום עליון, סכום תחתון"),
    theorem("criterion", "קריטריון רימן לאינטגרביליות", r`
**משפט.** $f$ חסומה אינטגרבילית ב-$[a,b]$ אם ורק אם לכל $\varepsilon>0$ קיימת חלוקה $P$ כך ש-$U(f,P)-L(f,P)<\varepsilon$.`, "תנודה, אפסילון"),
    theorem("classes", "אילו פונקציות אינטגרביליות", r`
**משפט.** פונקציה חסומה ב-$[a,b]$ אינטגרבילית אם היא אחת מאלה:
- רציפה
- מונוטונית
- רציפה חוץ ממספר סופי של נקודות
**רעיון ההוכחה לרציפה:** לפי קנטור היא במ״ש, ולכן $M_i-m_i<\frac\varepsilon{b-a}$ בחלוקה עדינה.
**דוגמה נגדית.** פונקציית דיריכלה ($1$ ברציונליים, $0$ באי-רציונליים): $U=b-a$ ו-$L=0$ בכל חלוקה.`, "דיריכלה, רציפה, מונוטונית"),
    formula("sum", "אינטגרל כגבול של סכומי רימן", r`\int_a^bf(x)\,dx=\lim_{n\to\infty}\frac{b-a}n\sum_{k=1}^nf\left(a+k\,\frac{b-a}n\right)`, "סכום רימן, גבול"),
    theorem("properties", "תכונות האינטגרל המסוים", r`
**משפט.** לפונקציות אינטגרביליות ב-$[a,b]$:
- לינאריות, ואדיטיביות: $\int_a^b=\int_a^c+\int_c^b$
- מונוטוניות: $f\le g$ גורר $\int_a^bf\le\int_a^bg$
- חסם: $m(b-a)\le\int_a^bf\le M(b-a)$ כאשר $m\le f\le M$
- $\left|\int_a^bf\right|\le\int_a^b|f|$`, "לינאריות, אדיטיביות, מונוטוניות"),
    theorem("mean", "משפט הערך הממוצע האינטגרלי", r`
**משפט.** אם $f$ רציפה ב-$[a,b]$ קיים $c\in[a,b]$ כך ש-
$$\int_a^bf(x)\,dx=f(c)(b-a)$$
**רעיון ההוכחה:** הממוצע $\frac1{b-a}\int_a^bf$ נמצא בין המינימום למקסימום, ומשתמשים בערך הביניים.`, "ממוצע, ערך ביניים"),
    theorem("ftc", "המשפט היסודי של החדו״א", r`
**משפט.** תהי $f$ רציפה ב-$[a,b]$.
1. $F(x)=\int_a^xf(t)\,dt$ גזירה ו-$F'(x)=f(x)$.
2. ניוטון-לייבניץ: אם $G'=f$ ב-$[a,b]$ אז $\int_a^bf(x)\,dx=G(b)-G(a)$.
**רעיון ההוכחה:** $\frac{F(x+h)-F(x)}h$ הוא הממוצע של $f$ בין $x$ ל-$x+h$, ומהרציפות הוא שואף ל-$f(x)$.`, "ftc, ניוטון לייבניץ, fundamental"),
    theorem("ftc-proof", "הוכחה מלאה: המשפט היסודי", r`
**הוכחה, חלק 1.** יהיו $x\in(a,b)$ ו-$\varepsilon>0$.
1. $f$ רציפה ב-$x$, ולכן קיים $\delta>0$ כך ש-$|f(t)-f(x)|<\varepsilon$ כאשר $|t-x|<\delta$.
2. עבור $0<|h|<\delta$ מתקיים $\frac{F(x+h)-F(x)}h-f(x)=\frac1h\int_x^{x+h}\left(f(t)-f(x)\right)dt$.
3. הערך המוחלט של אגף ימין קטן או שווה ל-$\frac1{|h|}\cdot\varepsilon|h|=\varepsilon$. לכן $F'(x)=f(x)$. בקצוות משתמשים בגבול חד-צדדי.
**חלק 2.** $G'=f=F'$ ולכן $G=F+C$. אז $G(b)-G(a)=F(b)-F(a)=\int_a^bf(t)\,dt-0$. $\blacksquare$`, "הוכחה, ניוטון לייבניץ"),
    method("riemann-limit", "גבול של סכום כאינטגרל", r`
**גבול של סכום עם** $n$ **איברים**
1. מוציאים $\frac1n$ מחוץ לסכום.
2. כותבים את שאר הביטוי כפונקציה של $\frac kn$.
3. הגבול הוא $\int_0^1f(x)\,dx$.
**דוגמה.** $\sum_{k=1}^n\frac1{n+k}=\frac1n\sum_{k=1}^n\frac1{1+\frac kn}\to\int_0^1\frac{dx}{1+x}=\ln2$.`, "סכום רימן, גבול"),
    pitfall("newton-leibniz", "ניוטון-לייבניץ דורש קדומה בכל הקטע", r`**שים לב:** $\int_{-1}^1\frac{dx}{x^2}$ לא שווה ל-$\left[-\frac1x\right]_{-1}^1=-2$. הפונקציה לא חסומה ב-$0$, והאינטגרל מתבדר.`, "לא חסומה, אינטגרל לא אמיתי"),
  ]),
  ...topic("inf.applications", [
    formula("variable-limits", "גזירת אינטגרל עם גבולות משתנים", r`\frac d{dx}\int_{u(x)}^{v(x)}f(t)\,dt=f(v(x))\,v'(x)-f(u(x))\,u'(x)`, "המשפט היסודי, לייבניץ, גבולות"),
    formula("symmetry", "אינטגרל בתחום סימטרי", r`\int_{-a}^af(x)\,dx=\begin{cases}2\int_0^af(x)\,dx&f(-x)=f(x)\\0&f(-x)=-f(x)\end{cases}`, "זוגית, אי זוגית"),
    formula("arc-length", "אורך עקומה", r`\ell=\int_a^b\sqrt{1+\left(f'(x)\right)^2}\,dx`, "אורך קשת"),
    formula("volume-x", "נפח סביב ציר x (דיסקות)", r`V=\pi\int_a^bf(x)^2\,dx`, "גוף סיבוב, דיסקות"),
    formula("volume-y", "נפח סביב ציר y (קליפות)", r`V=2\pi\int_a^bx\,f(x)\,dx\qquad(0\le a<b,\ f\ge0)`, "גוף סיבוב, קליפות גליליות"),
    formula("surface", "שטח פנים של גוף סיבוב", r`S=2\pi\int_a^bf(x)\sqrt{1+\left(f'(x)\right)^2}\,dx\qquad(f\ge0)`, "מעטפת, שטח פנים"),
    formula("average", "ערך ממוצע של פונקציה", r`\overline f=\frac1{b-a}\int_a^bf(x)\,dx`, "ממוצע"),
    method("volume-choose", "דיסקות או קליפות", r`
**נפח גוף סיבוב**
1. סיבוב סביב ציר $x$ של שטח מתחת ל-$y=f(x)$: דיסקות.
2. סיבוב סביב ציר $y$ של אותו שטח: קליפות. כך לא צריך לבודד את $x$.
3. סיבוב סביב $x=c$: ברדיוס הקליפה כותבים $|x-c|$ במקום $x$.
**דוגמה.** השטח מתחת ל-$\sqrt x$ בין $0$ ל-$4$: סביב ציר $x$ הנפח $\pi\int_0^4x\,dx=8\pi$. סביב ציר $y$ הוא $2\pi\int_0^4x^{3/2}dx=\frac{128\pi}5$.`, "נפח, קליפות, דיסקות"),
    method("limit-integral", "גבול עם אינטגרל", r`
**גבול מהצורה** $\frac00$ **עם אינטגרל:** לופיטל והמשפט היסודי.
**דוגמה.** $\lim_{x\to0}\frac{\int_0^{x}\sin(t^2)\,dt}{x^3}=\lim_{x\to0}\frac{\sin(x^2)}{3x^2}=\frac13$.`, "לופיטל, המשפט היסודי"),
    pitfall("inner-derivative", "לכפול בנגזרת הגבול", r`**שים לב:** $\frac d{dx}\int_0^{x^2}f(t)\,dt=f(x^2)\cdot2x$. קל לשכוח את הנגזרת הפנימית. אם $x$ מופיע גם בתוך $f$, קודם מוציאים אותו מהאינטגרל.`, "כלל השרשרת"),
  ]),
  ...topic("inf.improper", [
    definition("definition", "אינטגרל לא אמיתי", r`
**הגדרה.**
- קטע אינסופי (סוג ראשון): $\int_a^\infty f(x)\,dx=\lim_{M\to\infty}\int_a^Mf(x)\,dx$
- פונקציה לא חסומה ליד $b$ (סוג שני): $\int_a^bf(x)\,dx=\lim_{t\to b^-}\int_a^tf(x)\,dx$
מתכנס אם הגבול קיים וסופי. אם יש כמה נקודות בעיה, מפצלים, וכל חלק צריך להתכנס לחוד.`, "לא אמיתי, improper, אינסוף"),
    theorem("p", "אינטגרלי p", r`
**משפט.**
- $\int_1^\infty\frac{dx}{x^p}$ מתכנס אם ורק אם $p>1$, ואז ערכו $\frac1{p-1}$
- $\int_0^1\frac{dx}{x^p}$ מתכנס אם ורק אם $p<1$, ואז ערכו $\frac1{1-p}$
המקרה $p=1$ מתבדר בשני המקרים.`, "p, חזקה"),
    theorem("comparison", "מבחני השוואה לאינטגרלים", r`
**משפט.** יהיו $f,g\ge0$ רציפות ב-$[a,\infty)$.
- אם $f\le g$ ו-$\int g$ מתכנס, אז $\int f$ מתכנס. אם $\int f$ מתבדר, אז $\int g$ מתבדר.
- אם $g>0$ ו-$\lim_{x\to\infty}\frac{f(x)}{g(x)}=c$ עם $0<c<\infty$, שניהם מתכנסים או מתבדרים יחד.
אותו דבר נכון ליד נקודה שבה הפונקציה לא חסומה.`, "השוואה, השוואה גבולית"),
    theorem("absolute", "התכנסות בהחלט", r`
**משפט.** אם $\int_a^\infty|f|$ מתכנס אז $\int_a^\infty f$ מתכנס.
**דוגמה.** $\int_1^\infty\frac{\sin x}{x^2}dx$ מתכנס בהחלט.
**דוגמה נגדית לכיוון ההפוך.** $\int_1^\infty\frac{\sin x}xdx$ מתכנס, אבל לא בהחלט.`, "בהחלט, דיריכלה, סינוס"),
    method("split", "פיצול אינטגרל לא אמיתי", r`
**בדיקת התכנסות**
1. מסמנים את כל נקודות הבעיה: $\pm\infty$ וכל נקודה שבה $f$ לא חסומה, גם בתוך הקטע.
2. מפצלים כך שבכל חלק יש נקודת בעיה אחת, בקצה.
3. בכל חלק מוצאים התנהגות מובילה ומשווים ל-$\frac1{x^p}$. ליד $a$ משווים ל-$\frac1{|x-a|^p}$.
4. מתכנס רק אם כל החלקים מתכנסים.
**דוגמה.** $\int_0^\infty\frac{dx}{\sqrt x(1+x)}$: ליד $0$ כמו $x^{-1/2}$, באינסוף כמו $x^{-3/2}$. מתכנס, ובהצבה $t=\sqrt x$ ערכו $\pi$.`, "פיצול, השוואה, נקודת בעיה"),
    formula("gauss", "אינטגרל גאוס ופונקציית גמא", r`\int_{-\infty}^\infty e^{-x^2}dx=\sqrt\pi\qquad \int_0^\infty x^ne^{-x}dx=n!`, "גאוס, גמא, הסתברות"),
    pitfall("symmetric-limit", "אסור לקזז אינסוף", r`**שים לב:** $\int_{-\infty}^\infty x\,dx$ מתבדר, אף ש-$\int_{-M}^Mx\,dx=0$ לכל $M$. בשני הקצוות מחשבים גבולות נפרדים.`, "קיזוז, אי זוגית"),
    pitfall("goes-to-zero", "שאיפה לאפס לא מספיקה", r`**שים לב:** $f(x)\to0$ לא מבטיח ש-$\int_a^\infty f$ מתכנס: $\int_1^\infty\frac{dx}x=\infty$. בניגוד לטורים, גם ההפך לא נכון: האינטגרל יכול להתכנס בלי ש-$f(x)\to0$, למשל $\int_1^\infty\sin(x^2)\,dx$.`, "תנאי הכרחי"),
  ]),
];

import { definition, formula, method, pitfall, r, theorem, topic } from "../build";

/** Calculus 2, tabs 6–7: sequences and series of functions, power series, Fourier series. */
export default [
  ...topic("fs.uniform", [
    definition("pointwise", "התכנסות נקודתית", r`
**הגדרה.** $f_n\to f$ נקודתית ב-$I$ אם לכל $x\in I$ **קבוע** מתקיים $\lim_{n\to\infty}f_n(x)=f(x)$.
באפסילון: לכל $x$ ולכל $\varepsilon>0$ קיים $N=N(\varepsilon,x)$, שמותר לו להיות תלוי ב-$x$.
**דוגמה.** $f_n(x)=x^n$ ב-$[0,1]$: הגבול הוא $0$ עבור $x<1$, ו-$1$ עבור $x=1$.`, "גבול נקודתי, סדרת פונקציות"),
    definition("uniform", "התכנסות במידה שווה", r`
**הגדרה.** $f_n\to f$ במידה שווה ב-$I$ אם לכל $\varepsilon>0$ קיים $N$ כך שלכל $n>N$ ו**לכל** $x\in I$: $|f_n(x)-f(x)|<\varepsilon$.
**באופן שקול:**
$$\lim_{n\to\infty}\ \sup_{x\in I}|f_n(x)-f(x)|=0$$
$N$ אחד מתאים לכל ה-$x$-ים יחד: הגרף של $f_n$ נכנס כולו לרצועה ברוחב $\varepsilon$ סביב $f$.`, "במ״ש, סופרמום, רצועה"),
    method("check", "איך בודקים במידה שווה", r`
1. מוצאים את הגבול הנקודתי $f(x)$.
2. מחשבים $M_n=\sup_I|f_n-f|$, בדרך כלל בעזרת נגזרת לפי $x$.
3. $M_n\to0$: יש במידה שווה. אחרת: אין.
**דוגמה.** $f_n(x)=\frac x{1+nx^2}$ ב-$\mathbb R$: הגבול $0$, והמקסימום ב-$x=\frac1{\sqrt n}$ הוא $\frac1{2\sqrt n}\to0$. לכן ההתכנסות במידה שווה.`, "סופרמום, מקסימום"),
    method("disprove", "איך מפריכים במידה שווה", r`
- מוצאים סדרת נקודות $x_n\in I$ שעבורה $|f_n(x_n)-f(x_n)|$ לא שואף ל-$0$.
- או: כל ה-$f_n$ רציפות והגבול הנקודתי לא רציף.
**דוגמה.** $x^n$ ב-$[0,1)$: עבור $x_n=\sqrt[n]{\frac12}$ מקבלים $f_n(x_n)=\frac12$, ולכן אין במידה שווה. ב-$[0,q]$ עם $0<q<1$ יש.`, "הפרכה, סדרת נקודות"),
    theorem("limits", "מה עובר לגבול במידה שווה", r`
$f_n\to f$ **במידה שווה**.
- **רציפות:** אם כל $f_n$ רציפה, גם $f$ רציפה.
- **אינטגרל:** אם הן אינטגרביליות ב-$[a,b]$, אז $\int_a^bf_n\,dx\to\int_a^bf\,dx$.
- **נגזרת:** אם $f_n$ גזירות ברציפות בקטע חסום, $f_n(x_0)$ מתכנסת בנקודה אחת, ו-$f_n'\to g$ במידה שווה, אז $f'=g$.
לנגזרת דרושה התכנסות במידה שווה **של הנגזרות**, ולא רק של $f_n$.`, "החלפת סדר, רציפות, גזירה איבר איבר"),
    theorem("weierstrass-m", "מבחן ה-M של ויירשטראס", r`
**משפט.** אם $|u_n(x)|\le M_n$ לכל $x\in I$ ולכל $n$, והטור $\sum M_n$ מתכנס, אז $\sum u_n(x)$ מתכנס בהחלט ובמידה שווה ב-$I$.
**דוגמה.** $\sum\frac{\sin(nx)}{n^2}$ ב-$\mathbb R$: $M_n=\frac1{n^2}$.`, "Weierstrass, טור פונקציות, M"),
    pitfall("integral", "נקודתית לא מספיקה לאינטגרל", r`
$f_n(x)=n^2xe^{-nx}$ ב-$[0,1]$ מתכנסת נקודתית ל-$0$, אבל:
$$\int_0^1n^2xe^{-nx}dx=1-(n+1)e^{-n}\to1\ne0$$
לפני שמחליפים גבול ואינטגרל, בודקים שההתכנסות במידה שווה.`, "דוגמה נגדית, החלפת גבול ואינטגרל"),
  ]),
  ...topic("fs.power", [
    definition("power", "טור חזקות", r`
**הגדרה.** $\sum_{n=0}^\infty a_n(x-x_0)^n$ הוא טור חזקות סביב $x_0$.
**משפט.** קיים $0\le R\le\infty$, **רדיוס ההתכנסות**:
- $|x-x_0|<R$: הטור מתכנס בהחלט.
- $|x-x_0|>R$: הטור מתבדר.
- בקצוות $x=x_0\pm R$ בודקים בנפרד.`, "רדיוס התכנסות, תחום התכנסות"),
    formula("radius", "רדיוס ההתכנסות", r`\begin{gathered}R=\lim_{n\to\infty}\left|\frac{a_n}{a_{n+1}}\right|\qquad(\exists\lim)\\[6pt] \frac1R=\limsup_{n\to\infty}\sqrt[n]{|a_n|}\end{gathered}`, "קושי הדמר, מנה, שורש"),
    method("domain", "מציאת תחום ההתכנסות", r`
1. מחשבים את $R$ לפי המנה או השורש. אם חסרות חזקות (למשל רק $x^{2n}$), מפעילים את מבחן המנה על האיבר **כולו**, עם $x$.
2. מציבים כל קצה ובודקים טור מספרים: הרמוני, לייבניץ, $p$.
3. רושמים את הקטע, עם או בלי כל קצה.
**דוגמה.** $\sum_{n=1}^\infty\frac{x^n}n$: $R=1$. ב-$x=1$ מתבדר (הרמוני), וב-$x=-1$ מתכנס (לייבניץ). התחום: $[-1,1)$.`, "קצוות, תחום"),
    theorem("termwise", "גזירה ואינטגרציה איבר-איבר", r`
**משפט.** בתוך $|x|<R$ מותר לגזור ולבצע אינטגרציה איבר-איבר, והרדיוס לא משתנה:
$$\left(\sum_{n=0}^\infty a_nx^n\right)'=\sum_{n=1}^\infty na_nx^{n-1},\qquad\int_0^x\sum_{n=0}^\infty a_nt^n\,dt=\sum_{n=0}^\infty\frac{a_nx^{n+1}}{n+1}$$
ההתנהגות **בקצוות** יכולה להשתנות.`, "איבר איבר, נגזרת, אינטגרל"),
    method("sum", "חישוב סכום של טור", r`
**מתחילים מ-** $\sum_{n=0}^\infty x^n=\frac1{1-x}$, $|x|<1$
- **יש** $n$ **במונה:** גוזרים. $\sum_{n=1}^\infty nx^{n-1}=\frac1{(1-x)^2}$, ולכן $\sum_{n=1}^\infty nx^n=\frac x{(1-x)^2}$.
- **יש** $n$ **במכנה:** עושים אינטגרציה. $\sum_{n=1}^\infty\frac{x^n}n=-\ln(1-x)$.
- בסוף מציבים מספר. $\sum_{n=1}^\infty\frac n{2^n}=\frac{1/2}{(1/2)^2}=2$.`, "סכום, הנדסי, גזירה"),
    theorem("abel", "משפט אבל", r`
**משפט.** אם $\sum a_nx^n$ מתכנס גם בקצה $x=R$, אז הסכום רציף שם משמאל:
$$\lim_{x\to R^-}\sum_{n=0}^\infty a_nx^n=\sum_{n=0}^\infty a_nR^n$$
**דוגמה.** $\ln(1+x)=\sum_{n=1}^\infty\frac{(-1)^{n+1}x^n}n$, ולכן $1-\frac12+\frac13-\cdots=\ln2$.`, "Abel, קצה, רציפות"),
    theorem("uniform-inside", "במידה שווה בתוך הרדיוס", r`
**משפט.** לכל $0<\rho<R$ הטור $\sum a_nx^n$ מתכנס במידה שווה ב-$[-\rho,\rho]$. לכן הסכום רציף וגזיר אינסוף פעמים ב-$(-R,R)$.
**המקדמים יחידים:** $a_n=\frac{f^{(n)}(0)}{n!}$. טור חזקות של פונקציה הוא טור הטיילור שלה.`, "במ״ש, טיילור, יחידות"),
    pitfall("missing", "חזקות חסרות", r`
בטור $\sum\frac{x^{2n}}{4^n}$ **לא** מתקיים $R=4$. מבחן המנה על האיבר כולו:
$$\left|\frac{x^{2n+2}}{4^{n+1}}\cdot\frac{4^n}{x^{2n}}\right|=\frac{x^2}4<1\iff|x|<2$$
לכן $R=2$.`, "רק זוגיות, רדיוס"),
  ]),
  ...topic("fs.fourier", [
    formula("series", "טור פורייה", r`f(x)\sim\frac{a_0}2+\sum_{n=1}^\infty\bigl(a_n\cos nx+b_n\sin nx\bigr)`, "Fourier, מחזורית"),
    formula("coefficients", "המקדמים, במחזור 2π", r`a_n=\frac1\pi\int_{-\pi}^\pi f(x)\cos nx\,dx,\qquad b_n=\frac1\pi\int_{-\pi}^\pi f(x)\sin nx\,dx`, "מקדמי פורייה"),
    formula("general-period", "מחזור 2L", r`\begin{gathered}f(x)\sim\frac{a_0}2+\sum_{n=1}^\infty\left(a_n\cos\frac{n\pi x}L+b_n\sin\frac{n\pi x}L\right)\\[6pt] a_n=\frac1L\int_{-L}^Lf(x)\cos\frac{n\pi x}L\,dx,\quad b_n=\frac1L\int_{-L}^Lf(x)\sin\frac{n\pi x}L\,dx\end{gathered}`, "מחזור כללי, L"),
    method("parity", "זוגית ואי-זוגית", r`
- $f$ **זוגית:** $b_n=0$ ו-$a_n=\frac2\pi\int_0^\pi f(x)\cos nx\,dx$.
- $f$ **אי-זוגית:** $a_n=0$ ו-$b_n=\frac2\pi\int_0^\pi f(x)\sin nx\,dx$.
**ערכים שחוזרים:** $\cos n\pi=(-1)^n$, $\sin n\pi=0$.`, "סינוסים, קוסינוסים, סימטריה"),
    theorem("dirichlet", "לאן הטור מתכנס", r`
**משפט (דיריכלה).** אם $f$ מחזורית $2\pi$, ו-$f,f'$ רציפות למקוטעין, אז בכל נקודה הטור מתכנס לממוצע:
$$\frac{f(x^+)+f(x^-)}2$$
בנקודת רציפות זה $f(x)$. בקפיצה זה אמצע הקפיצה.`, "דיריכלה, קפיצה, גיבס"),
    formula("parseval", "שוויון פרסבל", r`\frac1\pi\int_{-\pi}^\pi f^2(x)\,dx=\frac{a_0^2}2+\sum_{n=1}^\infty\left(a_n^2+b_n^2\right)`, "Parseval, סכום ריבועים"),
    method("example-x", "דוגמה: f(x)=x", r`
$f(x)=x$ ב-$(-\pi,\pi)$ אי-זוגית, ולכן $a_n=0$.
$$b_n=\frac2\pi\int_0^\pi x\sin nx\,dx=\frac2\pi\cdot\frac{-\pi\cos n\pi}n=\frac{2(-1)^{n+1}}n$$
ולכן $x=2\left(\sin x-\frac{\sin2x}2+\frac{\sin3x}3-\cdots\right)$ ב-$(-\pi,\pi)$.
**פרסבל:** $\frac{2\pi^2}3=\sum\frac4{n^2}$, ומכאן $\sum_{n=1}^\infty\frac1{n^2}=\frac{\pi^2}6$.`, "בזל, חישוב סכום"),
  ]),
];

import { lines, r, type Origins } from "./build";

/** Calculus of the Bagrut, calculus 1 and 2, differential equations and linear algebra. */
export default {
  "calc.derivative/power": lines(
    ["לפי ההגדרה של הנגזרת", r`(x^n)'=\lim_{h\to0}\frac{(x+h)^n-x^n}h`],
    [r`פותחים את $(x+h)^n$: שני האיברים הראשונים, וכל השאר עם $h^2$ לפחות`, r`(x+h)^n=x^n+nx^{n-1}h+h^2(\dots)`],
    [r`$x^n$ מתבטל, ומחלקים ב-$h$`, r`(x^n)'=\lim_{h\to0}\left(nx^{n-1}+h(\dots)\right)`],
    [r`כש-$h$ שואף ל-0 נשאר`, r`(x^n)'=nx^{n-1}`],
  ),
  "calc.derivative/product": lines(
    ["לפי ההגדרה", r`(fg)'=\lim_{h\to0}\frac{f(x+h)g(x+h)-f(x)g(x)}h`],
    [r`מוסיפים ומחסירים $f(x)g(x+h)$ במונה`, r`(fg)'=\lim_{h\to0}\left[\frac{f(x+h)-f(x)}h\,g(x+h)+f(x)\,\frac{g(x+h)-g(x)}h\right]`],
    [r`כל שבר שואף לנגזרת, ו-$g(x+h)$ שואף ל-$g(x)$`, r`(fg)'=f'g+fg'`],
  ),
  "calc.derivative/quotient": lines(
    ["נותנים שם למנה", r`q=\frac fg\ \Rightarrow\ f=q\cdot g`],
    ["גוזרים את המכפלה", r`f'=q'g+qg'`],
    [r`מבודדים את $q'$ ומציבים $q=\frac fg$`, r`q'=\frac{f'-\frac fg\,g'}g`],
    [r`כופלים מונה ומכנה ב-$g$`, r`\left(\frac fg\right)'=\frac{f'g-fg'}{g^2}`],
  ),
  "calc.derivative/chain": lines(
    ["לפי ההגדרה", r`\left(f(g(x))\right)'=\lim_{h\to0}\frac{f(g(x+h))-f(g(x))}h`],
    [r`כופלים ומחלקים ב-$g(x+h)-g(x)$ (כשהוא לא 0)`, r`\lim_{h\to0}\frac{f(g(x+h))-f(g(x))}{g(x+h)-g(x)}\cdot\frac{g(x+h)-g(x)}h`],
    [r`בשבר הראשון השינוי הוא של הפנימית, ולכן הוא שואף ל-$f'(g(x))$`, r`\left(f(g(x))\right)'=f'(g(x))\cdot g'(x)`],
  ),
  "calc.derivative/sqrt": lines(
    ["לפי ההגדרה", r`(\sqrt x)'=\lim_{h\to0}\frac{\sqrt{x+h}-\sqrt x}h`],
    ["כופלים בצמוד, והמונה נפתח להפרש ריבועים", r`(\sqrt x)'=\lim_{h\to0}\frac{(x+h)-x}{h\left(\sqrt{x+h}+\sqrt x\right)}`],
    [r`$h$ מצטמצם`, r`(\sqrt x)'=\lim_{h\to0}\frac1{\sqrt{x+h}+\sqrt x}=\frac1{2\sqrt x}`],
    ["ולפונקציה בתוך השורש מוסיפים נגזרת פנימית", r`(\sqrt f)'=\frac{f'}{2\sqrt f}`],
  ),
  "calc.derivative/reciprocal": lines(
    ["לפי ההגדרה", r`\left(\frac1x\right)'=\lim_{h\to0}\frac1h\left(\frac1{x+h}-\frac1x\right)`],
    ["מכנה משותף", r`\left(\frac1x\right)'=\lim_{h\to0}\frac1h\cdot\frac{x-(x+h)}{x(x+h)}`],
    [r`$h$ מצטמצם`, r`\left(\frac1x\right)'=\lim_{h\to0}\frac{-1}{x(x+h)}=-\frac1{x^2}`],
    ["ולפונקציה במכנה מוסיפים נגזרת פנימית", r`\left(\frac1f\right)'=-\frac{f'}{f^2}`],
  ),
  "calc.derivative/trig": lines(
    ["לפי ההגדרה, עם סינוס של סכום", r`(\sin x)'=\lim_{h\to0}\frac{\sin x\cos h+\cos x\sin h-\sin x}h`],
    ["מפרידים לשני שברים", r`(\sin x)'=\lim_{h\to0}\left[\cos x\cdot\frac{\sin h}h-\sin x\cdot\frac{1-\cos h}h\right]`],
    [r`$\frac{\sin h}h\to1$ ו-$\frac{1-\cos h}h\to0$`, r`(\sin x)'=\cos x`],
    [r`$\cos x=\sin\left(\frac\pi2-x\right)$, והנגזרת הפנימית היא $-1$`, r`(\cos x)'=-\cos\left(\frac\pi2-x\right)=-\sin x`],
    ["ולטנגנס, לפי נגזרת של מנה", r`(\tan x)'=\frac{\cos x\cos x+\sin x\sin x}{\cos^2x}=\frac1{\cos^2x}`],
  ),
  "calc.derivative/tangent": lines(
    [r`השיפוע של המשיק בנקודה הוא הנגזרת בה`, r`m=f'(x_0)`],
    ["נקודת ההשקה נמצאת על הגרף", r`\left(x_0,\ f(x_0)\right)`],
    [r`ישר לפי נקודה ושיפוע: $y-y_1=m(x-x_1)$`, r`y-f(x_0)=f'(x_0)(x-x_0)`],
  ),
  "calc.integral/power": lines(
    [r`מחפשים פונקציה שהנגזרת שלה $x^n$. בגזירה המעריך יורד ב-1, ולכן מתחילים מ-$x^{n+1}$`, r`\left(x^{n+1}\right)'=(n+1)x^n`],
    [r`יש גורם מיותר, ולכן מחלקים בו. לכן $n\ne-1$`, r`\left(\frac{x^{n+1}}{n+1}\right)'=x^n`],
    ["נגזרת של קבוע היא 0, ולכן אפשר להוסיף כל קבוע", r`\int x^n\,dx=\frac{x^{n+1}}{n+1}+C`],
  ),
  "calc.integral/linear-inner": lines(
    [r`אם $F'=f$, גוזרים את $F(ax+b)$ עם נגזרת פנימית`, r`\left(F(ax+b)\right)'=a\,f(ax+b)`],
    [r`מחלקים ב-$a$`, r`\left(\frac1aF(ax+b)\right)'=f(ax+b)`],
    ["ולכן", r`\int f(ax+b)\,dx=\frac1aF(ax+b)+C`],
  ),
  "calc.volume/disk": lines(
    [r`חותכים את הגוף לפרוסות דקות בעובי $\Delta x$. כל פרוסה היא בערך גליל ברדיוס $f(x)$`, r`\Delta V\approx\pi f(x)^2\,\Delta x`],
    ["מחברים את כל הפרוסות", r`V\approx\sum\pi f(x_i)^2\,\Delta x`],
    ["כשהעובי שואף ל-0 הסכום הופך לאינטגרל", r`V=\pi\int_a^bf(x)^2\,dx`],
  ),
  "explog.derivative/exp": lines(
    ["לפי ההגדרה", r`(e^x)'=\lim_{h\to0}\frac{e^{x+h}-e^x}h`],
    [r`מוציאים את $e^x$, שלא תלוי ב-$h$`, r`(e^x)'=e^x\cdot\lim_{h\to0}\frac{e^h-1}h`],
    [r`המספר $e$ הוא הבסיס שבו הגבול הזה הוא 1`, r`(e^x)'=e^x`],
    ["ועם נגזרת פנימית", r`\left(e^{f(x)}\right)'=f'(x)\,e^{f(x)}`],
  ),
  "explog.derivative/a-exp": lines(
    [r`כותבים את $a$ כחזקה של $e$`, r`a^x=\left(e^{\ln a}\right)^x=e^{x\ln a}`],
    [r`גוזרים. הנגזרת הפנימית היא $\ln a$`, r`(a^x)'=e^{x\ln a}\cdot\ln a`],
    [r`חוזרים ל-$a^x$`, r`(a^x)'=a^x\ln a`],
  ),
  "explog.derivative/ln": lines(
    [r`$\ln$ היא הפונקציה ההפוכה של $e^x$`, r`e^{\ln x}=x`],
    ["גוזרים את שני האגפים, עם נגזרת פנימית", r`e^{\ln x}\cdot(\ln x)'=1`],
    [r`$e^{\ln x}$ הוא $x$`, r`x\cdot(\ln x)'=1`],
    ["מבודדים", r`(\ln x)'=\frac1x`],
    ["ועם נגזרת פנימית", r`\left(\ln f(x)\right)'=\frac{f'(x)}{f(x)}`],
  ),
  "explog.derivative/log": lines(
    [r`עוברים לבסיס $e$`, r`\log_ax=\frac{\ln x}{\ln a}`],
    [r`$\ln a$ הוא מספר, ולכן גוזרים רק את המונה`, r`(\log_ax)'=\frac1{\ln a}\cdot\frac1x=\frac1{x\ln a}`],
  ),
  "explog.integral/one-over-x": lines(
    [r`כאשר $x>0$`, r`(\ln x)'=\frac1x`],
    [r`כאשר $x<0$ גוזרים את $\ln(-x)$, עם נגזרת פנימית $-1$`, r`\left(\ln(-x)\right)'=\frac{-1}{-x}=\frac1x`],
    ["ערך מוחלט מאחד את שני המקרים", r`\int\frac{dx}x=\ln|x|+C`],
  ),
  "explog.integral/tan": lines(
    ["כותבים טנגנס כשבר", r`\int\tan x\,dx=\int\frac{\sin x}{\cos x}\,dx`],
    ["המונה הוא מינוס הנגזרת של המכנה", r`\int\tan x\,dx=-\int\frac{(\cos x)'}{\cos x}\,dx`],
    [r`נגזרת חלקי הפונקציה נותנת $\ln$`, r`\int\tan x\,dx=-\ln|\cos x|+C`],
  ),

  "inf.sup/means": lines(
    ["ריבוע הוא אף פעם לא שלילי", r`\left(\sqrt a-\sqrt b\right)^2\ge0`],
    ["פותחים סוגריים", r`a-2\sqrt{ab}+b\ge0`],
    ["מעבירים ומחלקים ב-2", r`\frac{a+b}2\ge\sqrt{ab}`],
    [r`יש שוויון רק כאשר הריבוע הוא 0`, r`\frac{a+b}2=\sqrt{ab}\iff a=b`],
  ),
  "inf.limits/sinx": lines(
    [r`במעגל היחידה, עבור $0<x<\frac\pi2$, משווים שטחים: משולש, גזרה, משולש ישר זווית`, r`\frac{\sin x}2\le\frac x2\le\frac{\tan x}2`],
    [r`מחלקים ב-$\frac{\sin x}2$`, r`1\le\frac x{\sin x}\le\frac1{\cos x}`],
    ["הופכים, והכיוון של האי-שוויונות מתהפך", r`\cos x\le\frac{\sin x}x\le1`],
    [r`$\cos x\to1$, ולפי כלל הסנדוויץ׳ (הפונקציה זוגית, ולכן זה נכון גם משמאל)`, r`\lim_{x\to0}\frac{\sin x}x=1`],
    [r`ומכאן, בכפל ב-$1+\cos x$`, r`\frac{1-\cos x}{x^2}=\left(\frac{\sin x}x\right)^2\cdot\frac1{1+\cos x}\to\frac12`],
  ),
  "inf.derivative/arc": lines(
    [r`נסמן $y=\arcsin x$, כלומר`, r`\sin y=x,\qquad -\tfrac\pi2\le y\le\tfrac\pi2`],
    [r`גוזרים לפי $x$`, r`\cos y\cdot y'=1`],
    [r`בתחום הזה $\cos y\ge0$`, r`y'=\frac1{\cos y}=\frac1{\sqrt{1-\sin^2y}}`],
    ["ולכן", r`(\arcsin x)'=\frac1{\sqrt{1-x^2}}`],
    [r`ול-$y=\arctan x$, כלומר $\tan y=x$`, r`(1+\tan^2y)\,y'=1\ \Rightarrow\ (\arctan x)'=\frac1{1+x^2}`],
  ),
  "inf.functions/hyperbolic": lines(
    ["מעלים בריבוע כל אחת", r`\cosh^2x=\frac{e^{2x}+2+e^{-2x}}4,\qquad \sinh^2x=\frac{e^{2x}-2+e^{-2x}}4`],
    ["מחסירים, ורק האיבר האמצעי נשאר", r`\cosh^2x-\sinh^2x=\frac{2+2}4=1`],
  ),
  "inf.integration/parts": lines(
    ["נגזרת של מכפלה", r`(uv)'=u'v+uv'`],
    ["עושים אינטגרל על שני האגפים", r`uv=\int u'v\,dx+\int uv'\,dx`],
    ["מבודדים את האינטגרל שרוצים", r`\int uv'\,dx=uv-\int u'v\,dx`],
  ),
  "inf.integration/ln": lines(
    [r`כותבים $\ln x=\ln x\cdot1$ ומחשבים בחלקים`, r`u=\ln x,\ v'=1\ \Rightarrow\ u'=\frac1x,\ v=x`],
    ["מציבים", r`\int\ln x\,dx=x\ln x-\int x\cdot\frac1x\,dx`],
    ["האינטגרל שנשאר הוא של 1", r`\int\ln x\,dx=x\ln x-x+C`],
  ),
  "inf.integration/arctan-arcsin": lines(
    [r`מוציאים $a^2$ מהמכנה`, r`\int\frac{dx}{x^2+a^2}=\frac1{a^2}\int\frac{dx}{\left(\frac xa\right)^2+1}`],
    [r`מציבים $t=\frac xa$, $dx=a\,dt$`, r`\int\frac{dx}{x^2+a^2}=\frac1a\int\frac{dt}{t^2+1}`],
    ["ולכן", r`\int\frac{dx}{x^2+a^2}=\frac1a\arctan\frac xa+C`],
    [r`אותה הצבה בשורש, עבור $a>0$`, r`\int\frac{dx}{\sqrt{a^2-x^2}}=\int\frac{dt}{\sqrt{1-t^2}}=\arcsin\frac xa+C`],
  ),
  "inf.series/geometric": lines(
    ["הסכום החלקי", r`S_N=a+aq+\dots+aq^N`],
    [r`מחסירים ממנו את $qS_N$`, r`S_N-qS_N=a-aq^{N+1}`],
    ["מבודדים", r`S_N=\frac{a(1-q^{N+1})}{1-q}`],
    [r`כאשר $|q|<1$, החזקה שואפת ל-0`, r`\sum_{n=0}^\infty aq^n=\lim_{N\to\infty}S_N=\frac a{1-q}`],
  ),
  "inf.taylor/exp": lines(
    [r`מחפשים פולינום שכל הנגזרות שלו ב-0 שוות לאלה של $e^x$`, r`P(x)=c_0+c_1x+c_2x^2+\dots+c_nx^n`],
    [r`גוזרים $k$ פעמים ומציבים 0: נשאר רק האיבר ה-$k$`, r`P^{(k)}(0)=k!\,c_k`],
    [r`כל הנגזרות של $e^x$ הן $e^x$, וב-0 הן 1`, r`k!\,c_k=1\ \Rightarrow\ c_k=\frac1{k!}`],
    ["ולכן", r`e^x=1+x+\frac{x^2}{2!}+\dots+\frac{x^n}{n!}+R_n(x)`],
  ),
  "inf.taylor/ln-geometric": lines(
    [r`טור הנדסי עם $q=-t$`, r`\frac1{1+t}=1-t+t^2-t^3+\dots\qquad(|t|<1)`],
    [r`עושים אינטגרל איבר-איבר מ-0 עד $x$`, r`\int_0^x\frac{dt}{1+t}=x-\frac{x^2}2+\frac{x^3}3-\dots`],
    [r`אגף שמאל הוא $\ln(1+x)$`, r`\ln(1+x)=x-\frac{x^2}2+\frac{x^3}3-\dots`],
  ),
  "inf.applications/arc-length": lines(
    ["מחלקים את העקומה לקטעים קטנים. כל קטע הוא בערך יתר", r`\Delta\ell\approx\sqrt{(\Delta x)^2+(\Delta y)^2}`],
    [r`מוציאים $\Delta x$ מהשורש`, r`\Delta\ell\approx\sqrt{1+\left(\frac{\Delta y}{\Delta x}\right)^2}\,\Delta x`],
    ["השבר שואף לנגזרת, והסכום לאינטגרל", r`\ell=\int_a^b\sqrt{1+\left(f'(x)\right)^2}\,dx`],
  ),
  "inf.applications/volume-y": lines(
    [r`רצועה דקה במרחק $x$ מהציר יוצרת בסיבוב קליפה של גליל`, r`\Delta V\approx2\pi x\cdot f(x)\cdot\Delta x`],
    [r`$2\pi x$ הוא ההיקף, $f(x)$ הגובה ו-$\Delta x$ העובי. מחברים`, r`V\approx\sum2\pi x_if(x_i)\,\Delta x`],
    ["ובגבול", r`V=2\pi\int_a^bx\,f(x)\,dx`],
  ),
  "inf.improper/gauss": lines(
    [r`מסמנים את האינטגרל ב-$I$ ומכפילים אותו בעצמו, פעם עם $x$ ופעם עם $y$`, r`I^2=\int_{-\infty}^\infty\int_{-\infty}^\infty e^{-(x^2+y^2)}\,dx\,dy`],
    ["עוברים לקואורדינטות קוטביות", r`I^2=\int_0^{2\pi}\int_0^\infty e^{-r^2}\,r\,dr\,d\theta`],
    [r`הגורם $r$ הוא מה שחסר כדי לחשב`, r`I^2=2\pi\left[-\frac12e^{-r^2}\right]_0^\infty=\pi`],
    [r`$I$ חיובי`, r`\int_{-\infty}^\infty e^{-x^2}\,dx=\sqrt\pi`],
  ),
  "mv.gradient/directional-angle": lines(
    [r`הנגזרת הכיוונית היא מכפלה סקלרית, כאשר $|\underline u|=1$`, r`D_{\underline u}f=\nabla f\cdot\underline u`],
    ["מכפלה סקלרית לפי הזווית", r`D_{\underline u}f=|\nabla f|\,|\underline u|\cos\varphi=|\nabla f|\cos\varphi`],
    [r`$-1\le\cos\varphi\le1$, ולכן הגדולה ביותר היא בכיוון הגרדיאנט`, r`-|\nabla f|\le D_{\underline u}f\le|\nabla f|`],
  ),
  "mi.polar/polar": lines(
    [r`$x=r\cos\theta$, $y=r\sin\theta$. דטרמיננטת יעקובי`, r`J=\begin{vmatrix}x_r&x_\theta\\ y_r&y_\theta\end{vmatrix}=\begin{vmatrix}\cos\theta&-r\sin\theta\\ \sin\theta&r\cos\theta\end{vmatrix}`],
    ["מחשבים", r`J=r\cos^2\theta+r\sin^2\theta=r`],
    [r`ולכן $dA=r\,dr\,d\theta$: מלבן קטן עם צלעות $dr$ ו-$r\,d\theta$`, r`\iint_Df(x,y)\,dA=\iint f(r\cos\theta,r\sin\theta)\,r\,dr\,d\theta`],
  ),
  "mi.jacobian/ellipse": lines(
    [r`$x=ar\cos\theta$, $y=br\sin\theta$. דטרמיננטת יעקובי`, r`J=\begin{vmatrix}a\cos\theta&-ar\sin\theta\\ b\sin\theta&br\cos\theta\end{vmatrix}=abr`],
    [r`במשתנים החדשים האליפסה היא $0\le r\le1$`, r`S=\int_0^{2\pi}\int_0^1abr\,dr\,d\theta`],
    ["ולכן", r`S=2\pi ab\cdot\frac12=\pi ab`],
  ),
  "vf.green/area": lines(
    ["משפט גרין", r`\oint_CP\,dx+Q\,dy=\iint_D(Q_x-P_y)\,dA`],
    [r`בוחרים שדה עם $Q_x-P_y=1$, למשל $P=0$, $Q=x$`, r`\oint_Cx\,dy=\iint_D1\,dA=S(D)`],
    [r`או $P=-y$, $Q=0$`, r`-\oint_Cy\,dx=S(D)`],
    ["והממוצע של שניהם", r`S(D)=\frac12\oint_Cx\,dy-y\,dx`],
  ),
  "vf.surface/element": lines(
    [r`משבצת קטנה $\Delta u\times\Delta v$ הופכת על המשטח למקבילית עם הצלעות`, r`\underline r_u\,\Delta u,\qquad \underline r_v\,\Delta v`],
    ["שטח מקבילית הוא הגודל של המכפלה הווקטורית", r`dS=|\underline r_u\times\underline r_v|\,du\,dv`],
    [r`בגרף $z=g(x,y)$`, r`\underline r_x\times\underline r_y=(1,0,g_x)\times(0,1,g_y)=(-g_x,-g_y,1)`],
    ["ולכן", r`dS=\sqrt{1+g_x^2+g_y^2}\,dA`],
  ),
  "fs.fourier/coefficients": lines(
    [r`כופלים את הטור ב-$\cos mx$ ועושים אינטגרל על מחזור`, r`\int_{-\pi}^\pi f(x)\cos mx\,dx=\sum_{n=1}^\infty a_n\int_{-\pi}^\pi\cos nx\cos mx\,dx+\dots`],
    ["כל האינטגרלים מתאפסים חוץ מאחד (אורתוגונליות)", r`\int_{-\pi}^\pi\cos nx\cos mx\,dx=\begin{cases}\pi&n=m\\0&n\ne m\end{cases}`],
    [r`נשאר רק האיבר $n=m$`, r`\int_{-\pi}^\pi f(x)\cos mx\,dx=\pi a_m`],
    [r`מחלקים ב-$\pi$. כפל ב-$\sin mx$ נותן את $b_m$`, r`a_n=\frac1\pi\int_{-\pi}^\pi f(x)\cos nx\,dx,\qquad b_n=\frac1\pi\int_{-\pi}^\pi f(x)\sin nx\,dx`],
  ),

  "de.linear/solution": lines(
    [r`כופלים את המשוואה בפונקציה $\mu$ שנבחר מיד`, r`\mu y'+\mu py=\mu q`],
    [r`רוצים שאגף שמאל יהיה נגזרת של מכפלה, ולכן`, r`(\mu y)'=\mu y'+\mu'y\ \Rightarrow\ \mu'=\mu p`],
    [r`משוואה מופרדת ל-$\mu$`, r`\mu=e^{\int p\,dx}`],
    ["עכשיו המשוואה היא", r`(\mu y)'=\mu q`],
    [r`עושים אינטגרל ומחלקים ב-$\mu$`, r`y=\frac1\mu\left(\int\mu q\,dx+C\right)`],
  ),
  "de.models/exponential": lines(
    ["מפרידים משתנים", r`\frac{dy}y=k\,dt`],
    ["עושים אינטגרל", r`\ln|y|=kt+c`],
    [r`מעלים בחזקת $e$. ב-$t=0$ הערך הוא $y_0$`, r`y=y_0e^{kt}`],
    [r`זמן מחצית, כאשר $k<0$: נשאר חצי`, r`e^{kT_{1/2}}=\frac12\ \Rightarrow\ T_{1/2}=\frac{\ln2}{|k|}`],
  ),
  "de.models/newton": lines(
    [r`מסמנים את ההפרש מהסביבה, $u=T-T_s$. $T_s$ קבוע ולכן`, r`u'=T'=-ku`],
    ["זו דעיכה מעריכית", r`u=u_0e^{-kt}`],
    ["חוזרים לטמפרטורה", r`T(t)=T_s+(T_0-T_s)e^{-kt}`],
  ),
  "de.models/logistic": lines(
    ["מפרידים משתנים ומפרקים לשברים חלקיים", r`\frac{K}{y(K-y)}\,dy=\left(\frac1y+\frac1{K-y}\right)dy=r\,dt`],
    ["עושים אינטגרל", r`\ln\left|\frac y{K-y}\right|=rt+c`],
    [r`הופכים את השבר ומסמנים את הקבוע ב-$A$`, r`\frac{K-y}y=Ae^{-rt}`],
    [r`מבודדים את $y$`, r`y=\frac K{1+Ae^{-rt}}`],
    [r`מציבים $t=0$`, r`A=\frac{K-y_0}{y_0}`],
  ),
  "de.constant/amplitude": lines(
    ["פותחים קוסינוס של הפרש", r`A\cos(\beta x-\varphi)=A\cos\varphi\cos\beta x+A\sin\varphi\sin\beta x`],
    ["משווים מקדמים", r`C_1=A\cos\varphi,\qquad C_2=A\sin\varphi`],
    ["מעלים בריבוע ומחברים", r`C_1^2+C_2^2=A^2\ \Rightarrow\ A=\sqrt{C_1^2+C_2^2}`],
    ["ומחלקים", r`\tan\varphi=\frac{C_2}{C_1}`],
  ),
  "de.second/abel": lines(
    [r`הוורונסקיאן של שני פתרונות`, r`W=y_1y_2'-y_2y_1'`],
    ["גוזרים, ושני איברים מתבטלים", r`W'=y_1y_2''-y_2y_1''`],
    [r`מציבים $y_i''=-py_i'-qy_i$ מהמשוואה`, r`W'=-p\,(y_1y_2'-y_2y_1')=-pW`],
    ["משוואה מופרדת", r`W(x)=Ce^{-\int p(x)\,dx}`],
  ),
  "de.laplace-ode/derivatives": lines(
    ["לפי ההגדרה, ובאינטגרציה בחלקים", r`\mathcal L\{y'\}=\int_0^\infty e^{-st}y'\,dt=\Big[e^{-st}y\Big]_0^\infty+s\int_0^\infty e^{-st}y\,dt`],
    [r`בקצה העליון $e^{-st}y\to0$, ובתחתון $y(0)$`, r`\mathcal L\{y'\}=sY-y(0)`],
    ["אותו כלל על הנגזרת", r`\mathcal L\{y''\}=s\,\mathcal L\{y'\}-y'(0)`],
    ["מציבים", r`\mathcal L\{y''\}=s^2Y-s\,y(0)-y'(0)`],
  ),
  "de.variation/formula": lines(
    ["מחפשים פתרון עם מקדמים שהם פונקציות", r`y_p=u_1y_1+u_2y_2`],
    ["דורשים תנאי אחד, וההצבה במשוואה נותנת את השני", r`\begin{cases}u_1'y_1+u_2'y_2=0\\ u_1'y_1'+u_2'y_2'=f\end{cases}`],
    [r`פותרים בכלל קרמר. הדטרמיננטה היא $W$`, r`u_1'=-\frac{y_2f}W,\qquad u_2'=\frac{y_1f}W`],
    ["עושים אינטגרל ומציבים", r`y_p=-y_1\int\frac{y_2f}W\,dx+y_2\int\frac{y_1f}W\,dx`],
  ),

  "linalg.det/2x2": lines(
    [r`מתי ל-$\begin{pmatrix}a&b\\c&d\end{pmatrix}\begin{pmatrix}x\\y\end{pmatrix}=\begin{pmatrix}m\\n\end{pmatrix}$ יש פתרון יחיד?`, r`\begin{cases}ax+by=m\\cx+dy=n\end{cases}`],
    [r`כופלים את הראשונה ב-$d$ ואת השנייה ב-$b$ ומחסירים, כדי לבטל את $y$`, r`(ad-bc)x=dm-bn`],
    ["אפשר לחלק רק אם המקדם שונה מ-0. לכן הוא זה שקובע", r`\det\begin{pmatrix}a&b\\c&d\end{pmatrix}=ad-bc`],
  ),
  "linalg.eigen/charpoly2": lines(
    [r`לפי ההגדרה, עבור $A=\begin{pmatrix}a&b\\c&d\end{pmatrix}$`, r`p_A(\lambda)=\det(A-\lambda I)=\begin{vmatrix}a-\lambda&b\\c&d-\lambda\end{vmatrix}`],
    ["מחשבים את הדטרמיננטה", r`p_A(\lambda)=(a-\lambda)(d-\lambda)-bc`],
    ["פותחים סוגריים", r`p_A(\lambda)=\lambda^2-(a+d)\lambda+(ad-bc)`],
    ["מזהים עקבה ודטרמיננטה", r`p_A(\lambda)=\lambda^2-\operatorname{tr}(A)\,\lambda+\det A`],
  ),
} satisfies Origins as Origins;

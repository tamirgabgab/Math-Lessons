import { lines, r, type Origins } from "./build";

/** Algebra, sequences, powers and logarithms, complex numbers. */
export default {
  "alg.basics/square": lines(
    ["ריבוע הוא כפל של הביטוי בעצמו", r`(a+b)^2=(a+b)(a+b)`],
    ["כופלים כל איבר בכל איבר", r`(a+b)^2=a\cdot a+a\cdot b+b\cdot a+b\cdot b`],
    [r`$ab$ ו-$ba$ שווים, ולכן מתחברים`, r`(a+b)^2=a^2+2ab+b^2`],
    [r`אותה נוסחה עם $-b$ במקום $b$: רק הסימן של האיבר האמצעי משתנה`, r`(a-b)^2=a^2-2ab+b^2`],
  ),
  "alg.basics/diff-squares": lines(
    ["פותחים את הסוגריים של אגף ימין", r`(a-b)(a+b)=a^2+ab-ba-b^2`],
    ["האיברים האמצעיים מבטלים זה את זה", r`(a-b)(a+b)=a^2-b^2`],
  ),
  "alg.basics/sum-cubes": lines(
    [r`פותחים את הסוגריים: קודם $a$ כפול כולם, ואז $b$ כפול כולם`, r`(a+b)(a^2-ab+b^2)=a^3-a^2b+ab^2+a^2b-ab^2+b^3`],
    ["ארבעת האיברים האמצעיים מתבטלים", r`(a+b)(a^2-ab+b^2)=a^3+b^3`],
    [r`מציבים $-b$ במקום $b$ ומקבלים את ההפרש`, r`(a-b)(a^2+ab+b^2)=a^3-b^3`],
  ),
  "alg.equations/quadratic": lines(
    [r`מתחילים מהמשוואה, כאשר $a\ne0$`, r`ax^2+bx+c=0`],
    [r`כופלים ב-$4a$ כדי שהאיבר הראשון יהיה ריבוע`, r`4a^2x^2+4abx+4ac=0`],
    [r`מוסיפים $b^2$ לשני האגפים ומעבירים את $4ac$`, r`4a^2x^2+4abx+b^2=b^2-4ac`],
    ["אגף שמאל הוא ריבוע של סכום", r`(2ax+b)^2=b^2-4ac`],
    ["מוציאים שורש, עם שני הסימנים", r`2ax+b=\pm\sqrt{b^2-4ac}`],
    [r`מבודדים את $x$`, r`x_{1,2}=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`],
  ),
  "alg.equations/vieta": lines(
    [r`אם $x_1$ ו-$x_2$ הם השורשים, הטרינום מתפרק`, r`ax^2+bx+c=a(x-x_1)(x-x_2)`],
    ["פותחים את הסוגריים", r`a(x-x_1)(x-x_2)=ax^2-a(x_1+x_2)x+ax_1x_2`],
    [r`משווים את המקדמים של $x$`, r`b=-a(x_1+x_2)\ \Rightarrow\ x_1+x_2=-\frac ba`],
    ["ומשווים את המספרים החופשיים", r`c=ax_1x_2\ \Rightarrow\ x_1x_2=\frac ca`],
  ),
  "alg.equations/vertex": lines(
    [r`מוציאים את $a$ מחוץ לסוגריים`, r`y=a\left(x^2+\frac bax\right)+c`],
    [r`משלימים לריבוע: מוסיפים ומחסירים $\left(\frac b{2a}\right)^2$`, r`y=a\left(x+\frac b{2a}\right)^2-\frac{b^2}{4a}+c`],
    [r`הריבוע קטן ככל האפשר (0) כאשר`, r`x_v=-\frac b{2a}`],
    ["ומה שנשאר הוא הגובה של הקדקוד", r`y_v=c-\frac{b^2}{4a}=-\frac{b^2-4ac}{4a}=-\frac\Delta{4a}`],
  ),
  "seq.arithmetic/sum": lines(
    ["כותבים את הסכום פעם מההתחלה", r`S_n=a_1+(a_1+d)+\dots+(a_n-d)+a_n`],
    ["ופעם מהסוף", r`S_n=a_n+(a_n-d)+\dots+(a_1+d)+a_1`],
    [r`מחברים איבר עם איבר: כל אחד מ-$n$ הזוגות הוא $a_1+a_n$`, r`2S_n=n(a_1+a_n)`],
    [r`מציבים $a_n=a_1+(n-1)d$`, r`2S_n=n\left[2a_1+(n-1)d\right]`],
    ["מחלקים ב-2", r`S_n=\frac{n\left[2a_1+(n-1)d\right]}2`],
  ),
  "seq.geometric/sum": lines(
    ["כותבים את הסכום", r`S_n=a_1+a_1q+a_1q^2+\dots+a_1q^{n-1}`],
    [r`כופלים את כולו ב-$q$: כל איבר זז מקום אחד`, r`qS_n=a_1q+a_1q^2+\dots+a_1q^{n-1}+a_1q^n`],
    ["מחסירים, וכמעט הכול מתבטל", r`qS_n-S_n=a_1q^n-a_1`],
    ["מוציאים גורם משותף בשני האגפים", r`S_n(q-1)=a_1(q^n-1)`],
    [r`מחלקים, כאשר $q\ne1$`, r`S_n=\frac{a_1(q^n-1)}{q-1}`],
  ),
  "seq.geometric/infinite": lines(
    [r`מתחילים מהסכום של $n$ איברים`, r`S_n=\frac{a_1(1-q^n)}{1-q}`],
    [r`כאשר $|q|<1$, כל כפל נוסף ב-$q$ מקטין`, r`\lim_{n\to\infty}q^n=0`],
    [r`לכן כש-$n$ גדל נשאר רק`, r`S=\lim_{n\to\infty}\frac{a_1(1-q^n)}{1-q}=\frac{a_1}{1-q}`],
  ),
  "seq.general/squares": lines(
    ["ההפרש של שתי חזקות שלישיות סמוכות", r`(k+1)^3-k^3=3k^2+3k+1`],
    [r`מסכמים מ-$k=1$ עד $n$. באגף שמאל הכול מתבטל חוץ מהקצוות`, r`(n+1)^3-1=3\sum_{k=1}^{n}k^2+3\sum_{k=1}^{n}k+n`],
    [r`מציבים את הסכום הידוע $\sum k=\frac{n(n+1)}2$`, r`3\sum_{k=1}^{n}k^2=(n+1)^3-1-\frac{3n(n+1)}2-n`],
    ["מסדרים את אגף ימין", r`3\sum_{k=1}^{n}k^2=\frac{n(n+1)(2n+1)}2`],
    ["מחלקים ב-3", r`\sum_{k=1}^{n}k^2=\frac{n(n+1)(2n+1)}6`],
  ),
  "exp.powers/negative": lines(
    ["חוק החילוק: מחסירים מעריכים", r`\frac{a^m}{a^n}=a^{m-n}`],
    [r`כאשר $m=n$, השבר הוא 1`, r`1=\frac{a^n}{a^n}=a^{n-n}=a^0`],
    [r`כאשר $m=0$ המונה הוא 1`, r`\frac1{a^n}=\frac{a^0}{a^n}=a^{0-n}=a^{-n}`],
  ),
  "exp.powers/rational": lines(
    [r`רוצים שחוק החזקה של חזקה יישמר גם במעריך $\frac mn$`, r`\left(a^{\frac mn}\right)^n=a^{\frac mn\cdot n}=a^m`],
    [r`מספר חיובי שהחזקה ה-$n$ שלו היא $a^m$ הוא השורש`, r`a^{\frac mn}=\sqrt[n]{a^m}`],
  ),
  "exp.logs/product": lines(
    ["נותנים שמות לשני הלוגריתמים", r`u=\log_ax,\qquad v=\log_ay`],
    ["לפי ההגדרה של לוגריתם", r`x=a^u,\qquad y=a^v`],
    ["כופלים: בחזקות מחברים מעריכים", r`xy=a^u\cdot a^v=a^{u+v}`],
    ["חוזרים ללוגריתם", r`\log_a(xy)=u+v=\log_ax+\log_ay`],
    ["בחילוק מחסירים מעריכים, באותה דרך", r`\log_a\frac xy=\log_ax-\log_ay`],
  ),
  "exp.logs/power": lines(
    ["נותנים שם ללוגריתם", r`u=\log_ax\ \Rightarrow\ x=a^u`],
    [r`מעלים בחזקת $n$`, r`x^n=\left(a^u\right)^n=a^{nu}`],
    ["חוזרים ללוגריתם", r`\log_ax^n=nu=n\log_ax`],
  ),
  "exp.logs/change-base": lines(
    ["נותנים שם ללוגריתם", r`u=\log_ab\ \Rightarrow\ a^u=b`],
    [r`לוקחים $\log_c$ משני האגפים`, r`\log_ca^u=\log_cb`],
    ["המעריך יורד לפני הלוגריתם", r`u\log_ca=\log_cb`],
    ["מחלקים", r`\log_ab=\frac{\log_cb}{\log_ca}`],
    [r`בוחרים $c=b$, ואז $\log_bb=1$`, r`\log_ab=\frac1{\log_ba}`],
  ),
  "exp.growth/half-life": lines(
    [r`אחרי זמן $T$ נשאר חצי מהכמות`, r`M_0q^T=\frac12M_0`],
    [r`מחלקים ב-$M_0$: התוצאה לא תלויה בכמות ההתחלתית`, r`q^T=\frac12`],
    [r`לוקחים $\ln$ משני האגפים`, r`T\ln q=\ln\frac12`],
    ["מבודדים את הזמן", r`T=\frac{\ln\frac12}{\ln q}`],
    [r`אפשר גם לכתוב את הכמות לפי $T$, כי $q=\left(\frac12\right)^{1/T}$`, r`M_t=M_0\left(\frac12\right)^{t/T}`],
  ),
  "exp.growth/find-time": lines(
    ["מתחילים מהנוסחה של הגדילה", r`M_t=M_0q^t`],
    [r`מחלקים ב-$M_0$`, r`q^t=\frac{M_t}{M_0}`],
    [r`לוקחים $\ln$, והמעריך יורד`, r`t\ln q=\ln\frac{M_t}{M_0}`],
    ["מבודדים את הזמן", r`t=\frac{\ln\frac{M_t}{M_0}}{\ln q}`],
  ),
  "cx.algebra/division": lines(
    ["כופלים מונה ומכנה בצמוד של המכנה", r`\frac{z_1}{z_2}=\frac{z_1\cdot\overline{z_2}}{z_2\cdot\overline{z_2}}`],
    [r`אם $z_2=a+bi$, המכנה יוצא ממשי`, r`z_2\cdot\overline{z_2}=(a+bi)(a-bi)=a^2-(bi)^2=a^2+b^2=|z_2|^2`],
    ["ולכן", r`\frac{z_1}{z_2}=\frac{z_1\cdot\overline{z_2}}{|z_2|^2}`],
  ),
  "cx.polar/product": lines(
    ["כותבים את שני המספרים בהצגה קוטבית", r`z_1z_2=r_1r_2(\cos\theta_1+i\sin\theta_1)(\cos\theta_2+i\sin\theta_2)`],
    [r`פותחים סוגריים ומשתמשים ב-$i^2=-1$`, r`z_1z_2=r_1r_2\left[(\cos\theta_1\cos\theta_2-\sin\theta_1\sin\theta_2)+i(\sin\theta_1\cos\theta_2+\cos\theta_1\sin\theta_2)\right]`],
    ["אלה בדיוק הנוסחאות של קוסינוס וסינוס של סכום", r`z_1z_2=r_1r_2\left[\cos(\theta_1+\theta_2)+i\sin(\theta_1+\theta_2)\right]`],
    ["כלומר כופלים את הגדלים ומחברים את הזוויות", r`z_1z_2=r_1r_2\operatorname{cis}(\theta_1+\theta_2)`],
  ),
  "cx.polar/de-moivre": lines(
    ["בכפל כופלים גדלים ומחברים זוויות, ולכן בריבוע", r`z^2=r\cdot r\operatorname{cis}(\theta+\theta)=r^2\operatorname{cis}(2\theta)`],
    ["עוד כפל אחד", r`z^3=r^2\cdot r\operatorname{cis}(2\theta+\theta)=r^3\operatorname{cis}(3\theta)`],
    [r`כל כפל מוסיף עוד $\theta$ ועוד גורם $r$ (באינדוקציה)`, r`z^{n+1}=r^n\cdot r\operatorname{cis}(n\theta+\theta)=r^{n+1}\operatorname{cis}\left((n+1)\theta\right)`],
    [r`ולכן לכל $n$ טבעי`, r`z^n=r^n\operatorname{cis}(n\theta)`],
  ),
  "cx.polar/roots": lines(
    [r`מחפשים את $z$ בהצגה קוטבית`, r`z=\rho\operatorname{cis}\varphi\ \Rightarrow\ z^n=\rho^n\operatorname{cis}(n\varphi)`],
    ["הגדלים שווים", r`\rho^n=r\ \Rightarrow\ \rho=\sqrt[n]r`],
    ["הזוויות שוות עד כדי סיבוב שלם", r`n\varphi=\theta+360^{\circ}k`],
    [r`מחלקים ב-$n$. אחרי $n$ ערכים של $k$ הזוויות חוזרות על עצמן`, r`z_k=\sqrt[n]r\operatorname{cis}\frac{\theta+360^{\circ}k}n,\quad k=0,1,\dots,n-1`],
  ),
} satisfies Origins as Origins;

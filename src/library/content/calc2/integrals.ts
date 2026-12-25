import { definition, formula, method, pitfall, r, theorem, topic } from "../build";

/** Calculus 2, tabs 4–5: double and triple integrals. */
export default [
  ...topic("mi.double", [
    definition("double", "אינטגרל כפול", r`
**הגדרה.** מחלקים את $D$ למלבנים קטנים בשטח $\Delta A_i$, ובוחרים נקודה בכל אחד:
$$\iint_Df(x,y)\,dA=\lim\sum_if(x_i,y_i)\,\Delta A_i$$
כשהצלעות של כל המלבנים שואפות לאפס.
**המשמעות:** אם $f\ge0$, זה הנפח בין $D$ לבין המשטח $z=f(x,y)$. עבור $f=1$ זה השטח של $D$.`, "נפח, סכום רימן"),
    theorem("fubini", "משפט פוביני", r`
**משפט.** אם $f$ רציפה במלבן $[a,b]\times[c,d]$:
$$\iint_Df\,dA=\int_a^b\!\int_c^df(x,y)\,dy\,dx=\int_c^d\!\int_a^bf(x,y)\,dx\,dy$$
**מכפלה מתפרקת:** אם $f(x,y)=g(x)h(y)$ והתחום מלבן, האינטגרל הוא $\int_a^bg(x)\,dx\cdot\int_c^dh(y)\,dy$.`, "Fubini, מלבן, אינטגרל נשנה"),
    formula("vertical", "תחום פשוט: x עם גבולות מספריים", r`\iint_Df\,dA=\int_a^b\int_{g_1(x)}^{g_2(x)}f(x,y)\,dy\,dx`, "תחום, גבולות, סוג ראשון"),
    formula("horizontal", "תחום פשוט: y עם גבולות מספריים", r`\iint_Df\,dA=\int_c^d\int_{h_1(y)}^{h_2(y)}f(x,y)\,dx\,dy`, "תחום, גבולות, סוג שני"),
    method("bounds", "איך קובעים גבולות", r`
1. מציירים את $D$ ומוצאים את נקודות החיתוך של השפה.
2. בוחרים משתנה חיצוני. הגבולות שלו הם **מספרים**: הקצוות של $D$.
3. מעבירים קו שבו המשתנה החיצוני קבוע. המשתנה הפנימי נע מהמקום שבו הקו נכנס ל-$D$ ועד המקום שבו הוא יוצא.
4. אם מקום הכניסה או היציאה מתחלף לנוסחה אחרת, מפצלים לסכום.`, "גבולות אינטגרציה, ציור"),
    method("swap", "החלפת סדר האינטגרציה", r`
1. קוראים מהגבולות את אי-השוויונות של $D$, ומציירים.
2. מבודדים את המשתנה השני מכל עקומה של השפה.
3. מעבירים קווים בכיוון השני וקוראים גבולות חדשים. לפעמים צריך לפצל.
**מתי חייבים:** כשלפונקציה הפנימית אין קדומה אלמנטרית.
$$\int_0^1\!\int_x^1e^{y^2}dy\,dx=\int_0^1\!\int_0^ye^{y^2}dx\,dy=\int_0^1ye^{y^2}dy=\frac{e-1}2$$`, "סדר, אין קדומה"),
    pitfall("outer-letter", "בגבולות החיצוניים אין אותיות", r`
**טעות נפוצה:** $\int_0^y\int_0^1f\,dy\,dx$. בגבולות של האינטגרל החיצוני יש רק מספרים, כי התוצאה היא מספר.
גם כשמחליפים סדר, לא מחליפים את הגבולות במקומות. קוראים אותם מחדש מהציור.`, "טעות בגבולות"),
    formula("properties", "תכונות", r`\begin{gathered}\iint_D(\alpha f+\beta g)\,dA=\alpha\iint_Df\,dA+\beta\iint_Dg\,dA\\[4pt] \iint_{D_1\cup D_2}f\,dA=\iint_{D_1}f\,dA+\iint_{D_2}f\,dA\end{gathered}`, "לינאריות, אדיטיביות"),
    method("symmetry", "סימטריה חוסכת חישוב", r`
אם $D$ סימטרי ביחס לציר ה-$y$:
- $f(-x,y)=-f(x,y)$: האינטגרל הוא $0$.
- $f(-x,y)=f(x,y)$: האינטגרל הוא פעמיים החצי הימני.
**דוגמה.** על העיגול $x^2+y^2\le1$: $\iint(x^3y^2+5)\,dA=0+5\pi$.`, "אי-זוגית, זוגית"),
    formula("average", "ערך ממוצע ומרכז כובד", r`\bar f=\frac1{S(D)}\iint_Df\,dA,\qquad \bar x=\frac{\iint_Dx\rho\,dA}{\iint_D\rho\,dA},\quad \bar y=\frac{\iint_Dy\rho\,dA}{\iint_D\rho\,dA}`, "ממוצע, מסה, צפיפות"),
  ]),
  ...topic("mi.polar", [
    formula("polar", "קואורדינטות קוטביות", r`\begin{gathered}x=r\cos\theta,\quad y=r\sin\theta,\quad x^2+y^2=r^2\\[4pt] \iint_Df(x,y)\,dA=\iint f(r\cos\theta,r\sin\theta)\,r\,dr\,d\theta\end{gathered}`, "פולריות, קוטביות, r"),
    pitfall("jacobian-r", "לא לשכוח את ה-r", r`
**טעות נפוצה:** לכתוב $dr\,d\theta$ במקום $r\,dr\,d\theta$.
**בדיקה מהירה:** שטח העיגול ברדיוס $R$ הוא $\int_0^{2\pi}\int_0^Rr\,dr\,d\theta=\pi R^2$. בלי ה-$r$ יוצא $2\pi R$, וזה ההיקף.`, "יעקוביאן, שכחה"),
    method("when", "מתי עוברים לקוטביות", r`
- התחום הוא עיגול, טבעת או גזרה.
- בפונקציה מופיע $x^2+y^2$.
**גבולות נפוצים**
- עיגול ברדיוס $R$: $0\le\theta\le2\pi$, $0\le r\le R$
- טבעת: $R_1\le r\le R_2$
- רבע ראשון: $0\le\theta\le\frac\pi2$
- $x^2+y^2\le2ax$ עם $a>0$: $-\frac\pi2\le\theta\le\frac\pi2$, $0\le r\le2a\cos\theta$
- $x^2+y^2\le2ay$ עם $a>0$: $0\le\theta\le\pi$, $0\le r\le2a\sin\theta$`, "עיגול, טבעת, גזרה"),
    method("shifted", "עיגול שלא במרכז", r`
**העיגול** $x^2+y^2\le2x$
1. מציבים: $r^2\le2r\cos\theta$, ולכן $r\le2\cos\theta$.
2. צריך $\cos\theta\ge0$, ולכן $-\frac\pi2\le\theta\le\frac\pi2$.
3. השטח: $\int_{-\pi/2}^{\pi/2}\int_0^{2\cos\theta}r\,dr\,d\theta=\int_{-\pi/2}^{\pi/2}2\cos^2\theta\,d\theta=\pi$.`, "מעגל שעובר בראשית"),
    theorem("gauss", "האינטגרל של גאוס", r`
$$\int_{-\infty}^\infty e^{-x^2}dx=\sqrt\pi$$
**הוכחה.** מסמנים את האינטגרל ב-$I$. אז $I^2=\iint_{\mathbb R^2}e^{-x^2-y^2}dA$. בקוטביות:
$$I^2=\int_0^{2\pi}\!\int_0^\infty re^{-r^2}dr\,d\theta=2\pi\cdot\frac12=\pi$$
$I>0$, ולכן $I=\sqrt\pi$.`, "גאוס, התפלגות נורמלית, הוכחה"),
    formula("polar-area", "שטח בקואורדינטות קוטביות", r`S=\frac12\int_\alpha^\beta r^2(\theta)\,d\theta`, "קרדיואידה, שטח גזרה"),
  ]),
  ...topic("mi.triple", [
    formula("triple", "אינטגרל משולש", r`\iiint_Vf\,dV=\int_a^b\int_{g_1(x)}^{g_2(x)}\int_{h_1(x,y)}^{h_2(x,y)}f(x,y,z)\,dz\,dy\,dx`, "נפח, שלושה משתנים"),
    method("triple-bounds", "גבולות באינטגרל משולש", r`
1. קובעים את $z$: מהמשטח התחתון אל העליון, כפונקציות של $x$ ו-$y$.
2. מטילים את הגוף על המישור $xy$ ומקבלים תחום $D$.
3. קובעים גבולות ל-$D$ כמו באינטגרל כפול, או בקוטביות.
$$\iiint_Vf\,dV=\iint_D\left(\int_{h_1}^{h_2}f\,dz\right)dA$$
ההטלה של החיתוך בין שני המשטחים, $h_1=h_2$, היא בדרך כלל השפה של $D$.`, "היטל, גבולות"),
    formula("cylindrical", "קואורדינטות גליליות", r`\begin{gathered}x=r\cos\theta,\quad y=r\sin\theta,\quad z=z\\[4pt] dV=r\,dz\,dr\,d\theta\end{gathered}`, "צילינדריות, גליל, חרוט, פרבולואיד"),
    formula("spherical", "קואורדינטות כדוריות", r`\begin{gathered}x=\rho\sin\varphi\cos\theta,\quad y=\rho\sin\varphi\sin\theta,\quad z=\rho\cos\varphi\\[4pt] dV=\rho^2\sin\varphi\,d\rho\,d\varphi\,d\theta\end{gathered}`, "ספריות, כדור"),
    definition("angles", "הזוויות בכדוריות", r`
- $\rho\ge0$: המרחק מהראשית, $x^2+y^2+z^2=\rho^2$.
- $0\le\varphi\le\pi$: הזווית מהכיוון החיובי של ציר ה-$z$.
- $0\le\theta<2\pi$: הזווית במישור $xy$, כמו בקוטביות.
בספרים מסוימים השמות $\theta$ ו-$\varphi$ הפוכים. בודקים לפי הסינוס שביעקוביאן: הוא תמיד של הזווית מציר ה-$z$.`, "סימון, פי, תטא"),
    method("choose", "איזו מערכת קואורדינטות לבחור", r`
- **גליליות:** גליל, פרבולואיד $z=x^2+y^2$, או גוף עם סימטריה סביב ציר $z$.
- **כדוריות:** כדור, או חרוט $z=\sqrt{x^2+y^2}$ שחתוך בכדור. שם החרוט הוא פשוט $\varphi=\frac\pi4$.
- **קרטזיות:** תיבה, ופירמידה שחסומה במישורים.`, "בחירה, גליל או כדור"),
    method("ball", "דוגמה: נפח כדור", r`
$$V=\int_0^{2\pi}\!\int_0^\pi\!\int_0^R\rho^2\sin\varphi\,d\rho\,d\varphi\,d\theta=2\pi\cdot2\cdot\frac{R^3}3=\frac{4\pi R^3}3$$
הגבולות מספרים והפונקציה מתפרקת, ולכן האינטגרל הוא מכפלה של שלושה אינטגרלים.`, "כדור, חישוב"),
    method("paraboloid", "דוגמה: בין פרבולואיד למישור", r`
**הנפח בין** $z=x^2+y^2$ **לבין** $z=4$
1. החיתוך: $x^2+y^2=4$, ולכן $D$ הוא עיגול ברדיוס $2$.
2. בגליליות $r^2\le z\le4$:
$$V=\int_0^{2\pi}\!\int_0^2(4-r^2)\,r\,dr\,d\theta=2\pi\left[2r^2-\frac{r^4}4\right]_0^2=8\pi$$`, "פרבולואיד, נפח"),
  ]),
  ...topic("mi.jacobian", [
    definition("jacobian", "היעקוביאן", r`
**הגדרה.** עבור ההחלפה $x=x(u,v),\ y=y(u,v)$:
$$J=\frac{\partial(x,y)}{\partial(u,v)}=\det\begin{pmatrix}x_u&x_v\\ y_u&y_v\end{pmatrix}$$
**המשמעות:** מלבן קטן בשטח $du\,dv$ עובר לצורה בשטח $|J|\,du\,dv$.`, "Jacobian, דטרמיננטה"),
    theorem("change", "החלפת משתנים", r`
**משפט.** אם ההחלפה חד-חד-ערכית, עם נגזרות רציפות ו-$J\ne0$, ומעבירה את $E$ על $D$:
$$\iint_Df(x,y)\,dx\,dy=\iint_Ef(x(u,v),y(u,v))\,|J|\,du\,dv$$
מותר שהתנאים ייכשלו על קבוצה בעלת שטח אפס, כמו $r=0$ בקוטביות.`, "הצבה, ערך מוחלט"),
    formula("inverse", "יעקוביאן של ההחלפה ההפוכה", r`\frac{\partial(x,y)}{\partial(u,v)}=\left(\frac{\partial(u,v)}{\partial(x,y)}\right)^{-1}`, "הפוכה, קיצור"),
    method("choose-uv", "איך בוחרים את ההחלפה", r`
1. מסתכלים על השפה של $D$. אם היא $u(x,y)=$ קבוע ו-$v(x,y)=$ קבוע, בוחרים אותן, ו-$E$ הוא מלבן.
2. מחשבים $\frac{\partial(u,v)}{\partial(x,y)}$ והופכים. לא תמיד צריך לבודד את $x$ ואת $y$.
**דוגמה.** מקבילית $1\le x+y\le3$, $0\le x-y\le2$: $u=x+y,\ v=x-y$, ואז $\frac{\partial(u,v)}{\partial(x,y)}=-2$ ו-$|J|=\frac12$. שטח המקבילית: $\frac12\cdot2\cdot2=2$.`, "מקבילית, u ו-v"),
    formula("ellipse", "אליפסה", r`\begin{gathered}\frac{x^2}{a^2}+\frac{y^2}{b^2}\le1:\quad x=ar\cos\theta,\ y=br\sin\theta\\[4pt] |J|=abr,\qquad S=\pi ab\end{gathered}`, "קוטביות מוכללות, שטח אליפסה"),
    formula("list", "היעקוביאנים הנפוצים", r`\begin{array}{lcl}\mathrm{polar}&:&r\\ \mathrm{cylindrical}&:&r\\ \mathrm{spherical}&:&\rho^2\sin\varphi\end{array}`, "קוטביות, גליליות, כדוריות"),
  ]),
];

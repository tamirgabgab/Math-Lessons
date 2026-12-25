import { definition, formula, method, pitfall, r, theorem, topic } from "../build";

/** University probability, tab 6: two random variables. */
export default [
  ...topic("prob.joint", [
    definition("discrete", "התפלגות משותפת, בדיד", r`
**הגדרה.** $p(x,y)=P(X=x,\,Y=y)$, עם $\sum_x\sum_yp(x,y)=1$. נוח לכתוב כטבלה.
**שוליות:** $P(X=x)=\sum_yp(x,y)$, סכום השורה. $P(Y=y)=\sum_xp(x,y)$, סכום העמודה.`, "משותפת, שולית, טבלה"),
    definition("continuous", "צפיפות משותפת", r`
**הגדרה.** $f(x,y)\ge0$ כך ש-$P\left((X,Y)\in A\right)=\iint_Af(x,y)\,dx\,dy$ והאינטגרל על כל המישור הוא $1$.
**שוליות:**
$$f_X(x)=\int_{-\infty}^\infty f(x,y)\,dy\qquad f_Y(y)=\int_{-\infty}^\infty f(x,y)\,dx$$
כדי לקבל את $f_X$ "מעלימים" את $y$.`, "משותפת, שולית, אינטגרל כפול"),
    definition("conditional", "התפלגות מותנית", r`
**הגדרה.**
$$P(Y=y\mid X=x)=\frac{p(x,y)}{P(X=x)}\qquad f_{Y\mid X}(y\mid x)=\frac{f(x,y)}{f_X(x)}$$
לכל $x$ קבוע זו התפלגות של $Y$, והסכום או האינטגרל לפי $y$ הוא $1$.
**בנייה הפוכה:** $f(x,y)=f_X(x)\,f_{Y\mid X}(y\mid x)$.`, "מותנית, בהינתן"),
    theorem("independence", "אי-תלות של שני משתנים", r`
**משפט.** $X,Y$ בלתי תלויים אם ורק אם $f(x,y)=f_X(x)f_Y(y)$ לכל $x,y$ (בבדיד: $p(x,y)=P(X=x)P(Y=y)$ בכל תא).
**מבחן מהיר ברציף:** אם התחום הוא מלבן (עם צלעות מקבילות לצירים, אולי אינסופי) ו-$f(x,y)=g(x)h(y)$ בו, המשתנים בלתי תלויים. אם התחום הוא משולש, עיגול או צורה אחרת שאינה מלבן, הם תלויים.
**דוגמה נגדית.** $f(x,y)=2$ בתחום $0<x<y<1$: הנוסחה קבועה, אבל התחום משולש. $X$ ו-$Y$ תלויים.`, "בלתי תלויים, תחום, מלבן"),
    formula("covariance", "שונות משותפת ומקדם מתאם", r`\begin{gathered}\operatorname{Cov}(X,Y)=E(XY)-E(X)E(Y)\\[6pt] \rho(X,Y)=\frac{\operatorname{Cov}(X,Y)}{\sigma_X\sigma_Y}\qquad -1\le\rho\le1\end{gathered}`, "cov, מתאם, קורלציה"),
    theorem("covariance-rules", "כללי השונות המשותפת", r`
**משפט.**
- $\operatorname{Cov}(X,X)=V(X)$, $\operatorname{Cov}(X,Y)=\operatorname{Cov}(Y,X)$, $\operatorname{Cov}(X,c)=0$
- $\operatorname{Cov}(aX+bZ+c,\ Y)=a\operatorname{Cov}(X,Y)+b\operatorname{Cov}(Z,Y)$
- $\rho(aX+b,\ cY+d)=\rho(X,Y)$ כאשר $ac>0$, ומתהפך סימן כאשר $ac<0$
- $|\rho|=1$ אם ורק אם $Y=aX+b$ בהסתברות $1$, עם $a\ne0$`, "בילינאריות, cov"),
    theorem("uncorrelated", "בלתי תלויים מול בלתי מתואמים", r`
**משפט.** בלתי תלויים גורר $\operatorname{Cov}(X,Y)=0$. ההפך לא נכון.
**דוגמה נגדית.** $X\sim U(-1,1)$, $Y=X^2$: $\operatorname{Cov}(X,Y)=E(X^3)-0=0$, ו-$Y$ נקבע לגמרי לפי $X$.
**יוצא דופן:** אם $(X,Y)$ נורמלי דו-ממדי, בלתי מתואמים כן גורר בלתי תלויים.`, "מתאם אפס, נורמלי דו ממדי"),
    formula("function", "תוחלת של פונקציה של שני משתנים", r`\begin{gathered}E\left(g(X,Y)\right)=\sum_x\sum_yg(x,y)\,p(x,y)\\[6pt] E\left(g(X,Y)\right)=\iint g(x,y)f(x,y)\,dx\,dy\end{gathered}`, "lotus, אינטגרל כפול"),
    method("double-integral", "אינטגרל כפול: גבולות", r`
**קביעת גבולות האינטגרציה**
1. מציירים את התחום ומצללים. מוסיפים את האי-שוויון של השאלה ומצללים את החיתוך.
2. בוחרים משתנה חיצוני. הגבולות שלו הם **מספרים**: הטווח של ההיטל על הציר שלו.
3. לכל ערך של החיצוני מעבירים חץ בכיוון הפנימי. הכניסה והיציאה מהתחום הן הגבולות, ויכולות להיות תלויות בחיצוני.
4. אם החץ יוצא דרך גבולות שונים, מפצלים או מחליפים סדר.
**דוגמה.** $0<x<y<1$: $\int_0^1\int_0^yf\,dx\,dy$ או $\int_0^1\int_x^1f\,dy\,dx$.`, "גבולות אינטגרציה, החלפת סדר, תחום"),
    method("work", "שאלה בצפיפות משותפת", r`
**סדר עבודה**
1. ציור התחום.
2. קבוע הנרמול, אם חסר.
3. שוליות, עם התחום של כל אחת.
4. אי-תלות: תחום מלבני ופירוק למכפלה.
5. תוחלות, $E(XY)$, ואז $\operatorname{Cov}$ ו-$\rho$.
6. מותנות: מחלקים בשולית.
**דוגמה.** $f=2$ ב-$0<x<y<1$: $f_X(x)=2(1-x)$, $f_Y(y)=2y$, $E(X)=\frac13$, $E(Y)=\frac23$, $E(XY)=\frac14$, $\operatorname{Cov}=\frac1{36}$, $\rho=\frac12$.`, "שלבים, משולש"),
    pitfall("support", "גבולות של שולית", r`**שים לב:** בשולית $f_X(x)$ הגבולות של $y$ יכולים להיות תלויים ב-$x$, אבל התוצאה תלויה רק ב-$x$. אם נשאר $y$ בתשובה, יש טעות בגבולות.`, "שולית, גבולות"),
    pitfall("correlation-cause", "מתאם מודד קשר לינארי בלבד", r`**שים לב:** $\rho=0$ לא אומר שאין קשר, רק שאין קשר לינארי. ומתאם גבוה לא מוכיח סיבתיות.`, "סיבתיות, לינארי"),
  ]),
  ...topic("prob.condexp", [
    definition("conditional-expectation", "תוחלת מותנית", r`
**הגדרה.** $E(Y\mid X=x)=\sum_yy\,P(Y=y\mid X=x)$, וברציף $\int_{-\infty}^\infty y\,f_{Y\mid X}(y\mid x)\,dy$.
זו פונקציה של $x$. $E(Y\mid X)$ הוא **משתנה מקרי**: אותה פונקציה, מופעלת על $X$.`, "תוחלת מותנית"),
    theorem("total-expectation", "נוסחת התוחלת השלמה", r`
**משפט.** $E(Y)=E\left(E(Y\mid X)\right)$, כלומר $E(Y)=\sum_xE(Y\mid X=x)P(X=x)$, וברציף $\int E(Y\mid X=x)f_X(x)\,dx$.
**רעיון ההוכחה:** מחליפים את סדר הסכימה.
**דוגמה.** מטילים קובייה, ואז מטבע הוגן כמספר שיצא. תוחלת מספר ה"עץ": $E\left(\frac X2\right)=1.75$.`, "החלקה, תוחלת שלמה"),
    theorem("total-variance", "נוסחת השונות השלמה", r`
**משפט.** $V(Y)=E\left(V(Y\mid X)\right)+V\left(E(Y\mid X)\right)$.
**במילים:** ממוצע השונויות בתוך הקבוצות, ועוד השונות בין הממוצעים.
**דוגמה (המשך הקובייה).** $V(Y\mid X)=\frac X4$ ו-$E(Y\mid X)=\frac X2$, ולכן $V(Y)=\frac{3.5}4+\frac14\cdot\frac{35}{12}=\frac{77}{48}$.`, "שונות שלמה, פירוק השונות"),
    theorem("random-sum", "סכום של מספר מקרי של מחוברים", r`
**משפט.** אם $N$ בלתי תלוי ב-$X_1,X_2,\dots$, שהם בלתי תלויים ושווי התפלגות, ו-$S=X_1+\dots+X_N$, אז
$$E(S)=E(N)\,E(X)\qquad V(S)=E(N)\,V(X)+V(N)\left(E(X)\right)^2$$`, "ואלד, סכום מקרי"),
    method("first-step", "התניה בצעד הראשון", r`
**תוחלת בתהליך שחוזר על עצמו**
1. מתנים בתוצאה של הצעד הראשון.
2. בכל מקרה כותבים את התוחלת שנשארה, לפעמים שוב אותה $E$.
3. פותרים את המשוואה.
**דוגמה.** ניסיונות עד הצלחה: $E=p\cdot1+(1-p)(1+E)$, ולכן $E=\frac1p$.`, "נסיגה, התניה"),
  ]),
  ...topic("prob.sums", [
    formula("convolution", "קונבולוציה", r`\begin{gathered}f_{X+Y}(s)=\int_{-\infty}^\infty f_X(x)\,f_Y(s-x)\,dx\\[6pt] P(X+Y=s)=\sum_xP(X=x)\,P(Y=s-x)\end{gathered}`, "סכום, בלתי תלויים, convolution"),
    theorem("closed", "סכומים שנשארים באותה משפחה", r`
**משפט.** לבלתי תלויים:
- $B(n,p)+B(m,p)\sim B(n+m,p)$, רק עם אותו $p$
- $Pois(\lambda)+Pois(\mu)\sim Pois(\lambda+\mu)$
- $N(\mu_1,\sigma_1^2)+N(\mu_2,\sigma_2^2)\sim N(\mu_1+\mu_2,\ \sigma_1^2+\sigma_2^2)$
- $\Gamma(\alpha,\lambda)+\Gamma(\beta,\lambda)\sim\Gamma(\alpha+\beta,\lambda)$, רק עם אותו $\lambda$
- סכום של $r$ גאומטריות $G(p)$ הוא $NB(r,p)$
**דוגמה נגדית.** סכום של שתי אחידות $U(0,1)$ אינו אחיד: הצפיפות שלו משולשת.`, "סכום, התפלגות"),
    method("convolution-steps", "חישוב סכום של שני משתנים", r`
**הצפיפות של** $S=X+Y$ **לבלתי תלויים**
1. התחום של $S$.
2. באינטגרל $\int f_X(x)f_Y(s-x)\,dx$ דורשים ש-$x$ בתחום של $X$ וגם $s-x$ בתחום של $Y$.
3. הגבולות הם החיתוך, ולפעמים הם משתנים לפי $s$.
**דוגמה.** שתי אחידות $U(0,1)$: $0<x<1$ וגם $s-1<x<s$. עבור $0<s<1$ מקבלים $f(s)=s$, ועבור $1<s<2$ מקבלים $f(s)=2-s$.
אם אפשר, MGF קצר יותר.`, "קונבולוציה, גבולות, משולשת"),
    method("compare", "ההסתברות ש-X קטן מ-Y", r`
**חישוב** $P(X<Y)$
1. מציירים את הישר $y=x$ ומסמנים את החלק שמעליו.
2. $P(X<Y)=\int f_X(x)\,P(Y>x)\,dx$ לבלתי תלויים.
**דוגמה.** $X\sim Exp(\lambda)$, $Y\sim Exp(\mu)$: $\int_0^\infty\lambda e^{-\lambda x}e^{-\mu x}dx=\frac\lambda{\lambda+\mu}$.
לבלתי תלויים, רציפים ושווי התפלגות התשובה היא $\frac12$ מסימטריה.`, "קטן, השוואה, מעריכית"),
    pitfall("sum-densities", "לא מחברים צפיפויות", r`**שים לב:** הצפיפות של $X+Y$ אינה $f_X+f_Y$. האינטגרל של הסכום הזה הוא בכלל $2$. משתמשים בקונבולוציה, ב-CDF או ב-MGF.`, "סכום"),
  ]),
];

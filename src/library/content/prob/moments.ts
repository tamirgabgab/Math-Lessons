import { definition, formula, method, pitfall, r, theorem, topic } from "../build";

/** University probability, tabs 5 and 7: moments, moment generating functions and limit theorems. */
export default [
  ...topic("prob.moments", [
    theorem("linearity", "לינאריות התוחלת", r`
**משפט.** $E(a_1X_1+\dots+a_nX_n)=a_1E(X_1)+\dots+a_nE(X_n)$, **גם כשהמשתנים תלויים**.
**רעיון ההוכחה:** מפצלים את הסכום או את האינטגרל לפי ההתפלגות המשותפת.
**דוגמה.** תוחלת הסכום של $10$ קוביות היא $35$.`, "סכום, תלויים"),
    theorem("variance-sum", "שונות של סכום", r`
**משפט.**
$$V\left(\sum_{i=1}^nX_i\right)=\sum_{i=1}^nV(X_i)+2\sum_{i<j}\operatorname{Cov}(X_i,X_j)$$
אם המשתנים בלתי מתואמים (בפרט בלתי תלויים), נשאר רק סכום השונויות.
**שימו לב:** $V(X-Y)=V(X)+V(Y)-2\operatorname{Cov}(X,Y)$. בבלתי תלויים השונויות מתחברות גם בהפרש.`, "הפרש, שונות משותפת"),
    theorem("product", "תוחלת של מכפלה", r`
**משפט.** אם $X,Y$ בלתי תלויים אז $E(XY)=E(X)E(Y)$.
**דוגמה נגדית לכיוון ההפוך.** $X$ אחיד על $\{-1,0,1\}$ ו-$Y=X^2$: $E(XY)=E(X^3)=0=E(X)E(Y)$, והם תלויים.`, "בלתי תלויים, מכפלה"),
    definition("moments", "מומנטים", r`
**הגדרה.** המומנט ה-$n$ הוא $E(X^n)$. המומנט המרכזי ה-$n$ הוא $E\left((X-\mu)^n\right)$. השונות היא המומנט המרכזי השני, וסטיית התקן $\sigma=\sqrt{V(X)}$.
תוחלת לא תמיד קיימת: בהתפלגות קושי $f(x)=\frac1{\pi(1+x^2)}$ האינטגרל של $|x|f(x)$ מתבדר.`, "סטיית תקן, קושי"),
    formula("tail", "תוחלת בעזרת הזנב", r`\begin{gathered}E(X)=\sum_{k=1}^\infty P(X\ge k)\ \ (X\in\{0,1,2,\dots\})\\[6pt] E(X)=\int_0^\infty P(X>x)\,dx\ \ (X\ge0)\end{gathered}`, "זנב, תוחלת"),
    formula("standardize", "תקנון", r`Z=\frac{X-\mu}\sigma\qquad E(Z)=0\qquad V(Z)=1`, "ציון תקן, נרמול"),
    theorem("markov", "אי-שוויון מרקוב", r`
**משפט.** אם $X\ge0$ ו-$a>0$ אז $P(X\ge a)\le\frac{E(X)}a$.
**רעיון ההוכחה:** $X\ge a\cdot\mathbf 1_{\{X\ge a\}}$, ולוקחים תוחלת.
**דוגמה נגדית.** התנאי $X\ge0$ נחוץ: אם $X=\pm10$ בהסתברות שווה, $E(X)=0$ אבל $P(X\ge10)=\frac12$.`, "markov, חסם"),
    theorem("chebyshev", "אי-שוויון צ'בישב, עם הוכחה", r`
**משפט.** אם $E(X)=\mu$ ו-$V(X)=\sigma^2$ אז לכל $a>0$:
$$P\left(|X-\mu|\ge a\right)\le\frac{\sigma^2}{a^2}$$
**הוכחה.** $|X-\mu|\ge a$ שקול ל-$(X-\mu)^2\ge a^2$. המשתנה $(X-\mu)^2$ אי-שלילי, ולפי מרקוב
$$P\left((X-\mu)^2\ge a^2\right)\le\frac{E\left((X-\mu)^2\right)}{a^2}=\frac{\sigma^2}{a^2}\quad\blacksquare$$
**צורה נוחה:** $P\left(|X-\mu|<k\sigma\right)\ge1-\frac1{k^2}$.`, "chebyshev, הוכחה, מרקוב, צבישב"),
    theorem("jensen", "אי-שוויון ינסן", r`
**משפט.** אם $g$ קעורה כלפי מעלה (קמורה) אז $g\left(E(X)\right)\le E\left(g(X)\right)$.
**דוגמאות.** $\left(E(X)\right)^2\le E(X^2)$, ולכן השונות אי-שלילית. $e^{E(X)}\le E(e^X)$.`, "jensen, קמורה"),
    method("indicators", "משתנים מציינים", r`
**ספירה בעזרת מציינים**
1. כותבים $X=I_1+\dots+I_n$, כאשר $I_j=1$ אם המאורע ה-$j$ קרה ואחרת $0$.
2. $E(I_j)=P(A_j)$, ומהלינאריות $E(X)=\sum P(A_j)$. לא צריך אי-תלות.
3. לשונות: $V(I_j)=P(A_j)\left(1-P(A_j)\right)$ ו-$\operatorname{Cov}(I_i,I_j)=P(A_i\cap A_j)-P(A_i)P(A_j)$.
**דוגמה.** $n$ מכתבים ב-$n$ מעטפות באקראי: כל מכתב במקומו בהסתברות $\frac1n$, ולכן בממוצע מכתב אחד במקומו, לכל $n$.`, "אינדיקטור, מציין, indicator"),
    method("which-bound", "מרקוב, צ'בישב או חישוב", r`
**מה ידוע על** $X$
- ההתפלגות כולה: מחשבים במדויק.
- רק התוחלת, ו-$X\ge0$: מרקוב.
- תוחלת ושונות: צ'בישב. צריך תחום סימטרי סביב $\mu$, או להרחיב אליו.
- סכום או ממוצע של הרבה בלתי תלויים: קירוב נורמלי.
חסם גדול מ-$1$ נכון, אבל לא מועיל.`, "חסם, מפתח"),
    pitfall("variance-constant", "קבועים בשונות", r`**שים לב:** $V(aX+b)=a^2V(X)$. הקבוע $b$ לא משפיע, ו-$a$ יוצא בריבוע. $X_1+X_2$ אינו $2X$: השונות של סכום שני בלתי תלויים היא $2V(X)$, ושל $2X$ היא $4V(X)$.`, "2X, ריבוע"),
    pitfall("expectation-function", "תוחלת של פונקציה", r`**שים לב:** $E\left(g(X)\right)\ne g\left(E(X)\right)$ בדרך כלל. למשל $E(X^2)\ne\left(E(X)\right)^2$ ו-$E\left(\frac1X\right)\ne\frac1{E(X)}$.`, "ינסן"),
  ]),
  ...topic("prob.mgf", [
    definition("definition", "פונקציה יוצרת מומנטים", r`
**הגדרה.** $M_X(t)=E\left(e^{tX}\right)$, אם היא סופית בסביבה של $t=0$.
**מומנטים:** $E(X^n)=M_X^{(n)}(0)$. בפרט $E(X)=M'(0)$ ו-$V(X)=M''(0)-\left(M'(0)\right)^2$.
**רעיון ההוכחה:** $e^{tX}=1+tX+\frac{t^2X^2}2+\dots$, ולוקחים תוחלת.`, "mgf, מומנטים, הרחבה"),
    theorem("properties", "תכונות של MGF", r`
**משפט.**
- $M_{aX+b}(t)=e^{bt}M_X(at)$
- אם $X,Y$ בלתי תלויים: $M_{X+Y}(t)=M_X(t)\,M_Y(t)$
- יחידות: אם $M_X=M_Y$ בסביבת $0$, ל-$X$ ול-$Y$ אותה התפלגות`, "סכום, יחידות"),
    formula("discrete", "MGF של התפלגויות בדידות", r`\begin{gathered}B(n,p):\left(1-p+pe^t\right)^n\\[6pt] G(p):\frac{pe^t}{1-(1-p)e^t}\\[6pt] Pois(\lambda):e^{\lambda(e^t-1)}\end{gathered}`, "בינומית, גאומטרית, פואסון"),
    formula("continuous", "MGF של התפלגויות רציפות", r`\begin{gathered}Exp(\lambda):\frac\lambda{\lambda-t}\\[6pt] \Gamma(\alpha,\lambda):\left(\frac\lambda{\lambda-t}\right)^\alpha\\[6pt] N(\mu,\sigma^2):e^{\mu t+\frac12\sigma^2t^2}\end{gathered}`, "מעריכית, גמא, נורמלית"),
    method("identify", "זיהוי התפלגות לפי MGF", r`
**מ-MGF להתפלגות**
1. מביאים לצורה מוכרת מהטבלה וקוראים את הפרמטרים.
2. סכום $\sum p_ke^{kt}$ הוא משתנה בדיד עם $P(X=k)=p_k$.
3. לסכום של בלתי תלויים: כופלים MGF ומזהים.
**דוגמה.** $M(t)=\frac14e^{-t}+\frac12+\frac14e^{2t}$: הערכים $-1,0,2$ עם הסתברויות $\frac14,\frac12,\frac14$.
**דוגמה.** $e^{\lambda(e^t-1)}\cdot e^{\mu(e^t-1)}=e^{(\lambda+\mu)(e^t-1)}$, ולכן הסכום $Pois(\lambda+\mu)$.`, "סכום, התאמה"),
    pitfall("zero", "בדיקה מהירה", r`**שים לב:** תמיד $M(0)=1$. אם יצא אחרת, יש טעות. בגזירה מציבים $t=0$ רק אחרי שגוזרים.`, "בדיקה"),
  ]),
  ...topic("prob.limits", [
    theorem("wlln", "החוק החלש של המספרים הגדולים", r`
**משפט.** יהיו $X_1,X_2,\dots$ בלתי תלויים ושווי התפלגות עם תוחלת $\mu$ ושונות סופית $\sigma^2$, ו-$\overline X_n=\frac{X_1+\dots+X_n}n$. אז לכל $\varepsilon>0$:
$$P\left(|\overline X_n-\mu|\ge\varepsilon\right)\le\frac{\sigma^2}{n\varepsilon^2}\to0$$
**הוכחה.** $E(\overline X_n)=\mu$, $V(\overline X_n)=\frac{\sigma^2}n$, ומפעילים צ'בישב. $\blacksquare$`, "חוק המספרים הגדולים, ממוצע, wlln"),
    theorem("clt", "משפט הגבול המרכזי", r`
**משפט.** יהיו $X_1,X_2,\dots$ בלתי תלויים ושווי התפלגות עם תוחלת $\mu$ ושונות $0<\sigma^2<\infty$, ו-$S_n=X_1+\dots+X_n$. אז לכל $z$:
$$P\left(\frac{S_n-n\mu}{\sigma\sqrt n}\le z\right)\to\Phi(z)$$
**רעיון ההוכחה:** ה-MGF של המשתנה המתוקנן שואף ל-$e^{t^2/2}$.
**דוגמה נגדית.** בלי שונות סופית: ממוצע של משתני קושי מתפלג תמיד קושי, ולא מתקרב לנורמלית.`, "clt, מרכזי, קירוב נורמלי"),
    formula("sum-mean", "סכום וממוצע בקירוב", r`S_n\approx N(n\mu,\ n\sigma^2)\qquad \overline X_n\approx N\left(\mu,\ \frac{\sigma^2}n\right)`, "ממוצע, סכום, clt"),
    formula("binomial", "קירוב נורמלי לבינומית עם תיקון רציפות", r`\begin{aligned}P(a\le X\le b)\approx&\ \Phi\left(\frac{b+\frac12-np}{\sqrt{np(1-p)}}\right)\\&-\Phi\left(\frac{a-\frac12-np}{\sqrt{np(1-p)}}\right)\end{aligned}`, "דה מואבר לפלס, תיקון רציפות"),
    method("normal-approx", "קירוב נורמלי לסכום", r`
**שימוש במשפט הגבול המרכזי**
1. מגדירים $X_i$ לפריט אחד ומוצאים $\mu$, $\sigma^2$.
2. לסכום: תוחלת $n\mu$ ושונות $n\sigma^2$. לממוצע: $\mu$ ו-$\frac{\sigma^2}n$.
3. אם הסכום מקבל ערכים שלמים, תיקון רציפות של $\frac12$.
4. מתקננים ומחשבים $\Phi$.
**דוגמה.** $B(100,0.5)$, $P(X\ge60)$: $z=\frac{59.5-50}5=1.9$, ומתקבל $0.0287$. הערך המדויק $0.0284$.`, "clt, תיקון רציפות"),
    method("sample-size", "גודל מדגם נדרש", r`
**כמה דגימות צריך** כדי ש-$P\left(|\overline X_n-\mu|<\varepsilon\right)\ge1-\alpha$
- לפי צ'בישב: $n\ge\frac{\sigma^2}{\alpha\varepsilon^2}$. תמיד נכון, ודורש יותר.
- לפי הקירוב הנורמלי: $n\ge\left(\frac{z_{1-\alpha/2}\,\sigma}\varepsilon\right)^2$.
- בפרופורציה לא ידועה מציבים את המקרה הגרוע $\sigma^2=\frac14$.
**דוגמה.** סקר, $\varepsilon=0.03$, $\alpha=0.05$: צ'בישב נותן $n\ge5556$, והקירוב הנורמלי $n\ge1068$.`, "סקר, מדגם, צבישב"),
    definition("convergence", "התכנסות בהסתברות ובהתפלגות", r`
**הגדרה.**
- בהסתברות: $P\left(|X_n-X|\ge\varepsilon\right)\to0$ לכל $\varepsilon>0$. כך בחוק המספרים הגדולים.
- בהתפלגות: $F_{X_n}(t)\to F_X(t)$ בכל נקודת רציפות של $F_X$. כך במשפט הגבול המרכזי.
בהסתברות גוררת בהתפלגות. ההפך לא נכון בדרך כלל.`, "התכנסות"),
    pitfall("single", "המשפט על הסכום ולא על פריט אחד", r`**שים לב:** משפט הגבול המרכזי לא אומר ש-$X_i$ עצמו נורמלי, גם כשהמדגם גדול. רק הסכום והממוצע קרובים לנורמלית.`, "clt"),
    pitfall("gambler", "אין פיצוי על העבר", r`**שים לב:** חוק המספרים הגדולים לא אומר שאחרי הרבה "עץ" יבוא "פלי". ההטלות בלתי תלויות. הסטייה לא מתקזזת, היא רק הופכת לקטנה ביחס ל-$n$.`, "כשל המהמר"),
  ]),
];

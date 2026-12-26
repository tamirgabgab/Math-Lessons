import { group, sheet } from "./types";

const r = String.raw;

export default [
  sheet("prob-basics", "הסתברות וקומבינטוריקה", ["u5", "prob"], "בייס, מותנית, הסתברות שלמה, איחוד, צירופים, תמורות, בלתי תלויים", [
    group("ספירה", [
      ["סידור n איברים", r`n!`],
      ["k מתוך n עם סדר", r`\frac{n!}{(n-k)!}`],
      ["k מתוך n בלי סדר", r`\binom nk=\frac{n!}{k!(n-k)!}`],
      ["k מתוך n עם סדר וחזרות", r`n^k`],
      ["k מתוך n עם חזרות, בלי סדר", r`\binom{n+k-1}k`],
    ]),
    group("חוקים", [
      ["משלים", r`P(\overline A)=1-P(A)`],
      ["איחוד", r`P(A\cup B)=P(A)+P(B)-P(A\cap B)`],
      ["מותנית", r`P(A\mid B)=\frac{P(A\cap B)}{P(B)}`],
      ["בלתי תלויים", r`P(A\cap B)=P(A)P(B)`],
      ["הסתברות שלמה", r`P(B)=\sum_iP(A_i)P(B\mid A_i)`],
      ["בייס", r`P(A_i\mid B)=\frac{P(A_i)P(B\mid A_i)}{\sum_jP(A_j)P(B\mid A_j)}`],
    ]),
  ]),
  sheet("binomial-normal", "בינומית ונורמלית", ["u5"], "התפלגות, ציון תקן, סטיית תקן, ממוצע, ברנולי, פעמון", [
    group("בינומית, k הצלחות ב-n ניסויים", [
      r`P(X=k)=\binom nkp^k(1-p)^{n-k}`,
      ["תוחלת", r`E(X)=np`],
      ["לפחות הצלחה אחת", r`1-(1-p)^n`],
    ]),
    group("ממוצע וסטיית תקן", [
      ["ממוצע", r`\overline x=\frac{x_1+x_2+\dots+x_n}n`],
      ["סטיית תקן", r`s=\sqrt{\frac{(x_1-\overline x)^2+\dots+(x_n-\overline x)^2}n}`],
    ]),
    group("נורמלית", [
      ["ציון תקן", r`z=\frac{x-\mu}\sigma`],
      ["חזרה לערך", r`x=\mu+z\sigma`],
      ["מתחת לערך", r`P(X<x)=\Phi(z)`],
      ["מעל הערך", r`P(X>x)=1-\Phi(z)`],
      ["ציון תקן שלילי", r`\Phi(-z)=1-\Phi(z)`],
    ]),
  ]),
  sheet("discrete", "התפלגויות בדידות", ["prob"], "בינומית, גאומטרית, פואסון, היפרגאומטרית, תוחלת, שונות", [
    group("בינומית, k הצלחות ב-n ניסויים", [
      r`P(X=k)=\binom nkp^k(1-p)^{n-k}`,
      r`E(X)=np,\quad V(X)=np(1-p)`,
    ]),
    group("גאומטרית, הניסוי של ההצלחה הראשונה", [
      r`P(X=k)=(1-p)^{k-1}p,\quad k=1,2,\dots`,
      r`E(X)=\frac1p,\quad V(X)=\frac{1-p}{p^2}`,
    ]),
    group("בינומית שלילית, הניסוי של ההצלחה ה-r", [
      r`P(X=k)=\binom{k-1}{r-1}p^r(1-p)^{k-r}`,
      r`E(X)=\frac rp,\quad V(X)=\frac{r(1-p)}{p^2}`,
    ]),
    group("פואסון, מספר אירועים ביחידת זמן", [
      r`P(X=k)=e^{-\lambda}\frac{\lambda^k}{k!},\quad k=0,1,\dots`,
      r`E(X)=V(X)=\lambda`,
    ]),
    group("היפרגאומטרית, n מתוך N שבהם D מיוחדים", [
      r`P(X=k)=\frac{\binom Dk\binom{N-D}{n-k}}{\binom Nn}`,
      r`E(X)=n\frac DN,\quad V(X)=n\frac DN\left(1-\frac DN\right)\frac{N-n}{N-1}`,
    ]),
    group("אחידה בדידה על 1 עד n", [r`P(X=k)=\frac1n,\quad E(X)=\frac{n+1}2,\quad V(X)=\frac{n^2-1}{12}`]),
  ]),
  sheet("continuous", "התפלגויות רציפות", ["prob"], "נורמלית, מעריכית, אחידה, גמא, צפיפות, תקנון", [
    group("אחידה", [
      r`f(x)=\frac1{b-a},\quad a\le x\le b`,
      r`E(X)=\frac{a+b}2,\quad V(X)=\frac{(b-a)^2}{12}`,
    ]),
    group("מעריכית, קצב λ", [
      r`f(x)=\lambda e^{-\lambda x},\quad x\ge0`,
      r`P(X>x)=e^{-\lambda x}`,
      r`E(X)=\frac1\lambda,\quad V(X)=\frac1{\lambda^2}`,
      ["חוסר זיכרון", r`P(X>s+t\mid X>s)=P(X>t)`],
    ]),
    group("נורמלית", [
      r`f(x)=\frac1{\sigma\sqrt{2\pi}}e^{-\frac{(x-\mu)^2}{2\sigma^2}}`,
      ["תקנון", r`Z=\frac{X-\mu}\sigma\sim N(0,1)`],
      r`P(a<X<b)=\Phi\left(\frac{b-\mu}\sigma\right)-\Phi\left(\frac{a-\mu}\sigma\right)`,
      r`\Phi(-z)=1-\Phi(z)`,
    ]),
    group("גמא, קצב λ", [
      r`f(x)=\frac{\lambda^\alpha x^{\alpha-1}e^{-\lambda x}}{\Gamma(\alpha)},\quad x>0`,
      r`E(X)=\frac\alpha\lambda,\quad V(X)=\frac\alpha{\lambda^2}`,
    ]),
  ]),
  sheet("moments", "תוחלת, שונות ומשפטי גבול", ["prob"], "שונות משותפת, מתאם, מרקוב, צ'בישב, משפט הגבול המרכזי, תוחלת שלמה", [
    group("תוחלת ושונות", [
      r`E(X)=\sum_xx\,P(X=x)=\int_{-\infty}^\infty xf(x)\,dx`,
      r`E(aX+bY+c)=aE(X)+bE(Y)+c`,
      r`V(X)=E(X^2)-E(X)^2`,
      r`V(aX+b)=a^2V(X)`,
    ]),
    group("שני משתנים", [
      r`\operatorname{Cov}(X,Y)=E(XY)-E(X)E(Y)`,
      r`V(X\pm Y)=V(X)+V(Y)\pm2\operatorname{Cov}(X,Y)`,
      r`\rho=\frac{\operatorname{Cov}(X,Y)}{\sigma_X\sigma_Y},\quad|\rho|\le1`,
      ["תוחלת שלמה", r`E(X)=E\bigl(E(X\mid Y)\bigr)`],
      ["שונות שלמה", r`V(X)=E\bigl(V(X\mid Y)\bigr)+V\bigl(E(X\mid Y)\bigr)`],
    ]),
    group("חסמים ומשפטי גבול", [
      ["מרקוב", r`P(X\ge a)\le\frac{E(X)}a\quad(X\ge0,\ a>0)`],
      ["צ'בישב", r`P(|X-\mu|\ge a)\le\frac{V(X)}{a^2}`],
      ["סכום", r`\sum_{i=1}^nX_i\approx N(n\mu,\ n\sigma^2)`],
      ["ממוצע", r`\overline X\approx N\left(\mu,\ \frac{\sigma^2}n\right)`],
    ]),
  ]),
  sheet("markov", "שרשראות מרקוב", ["prob"], "סטציונרית, מצבים, מחזור, הילוך מקרי, צ'פמן קולמוגורוב", [
    group("מעברים", [
      ["סכום כל שורה", r`\sum_jp_{ij}=1`],
      ["אחרי n צעדים", r`p_{ij}^{(n)}=(P^n)_{ij},\quad\pi^{(n)}=\pi^{(0)}P^n`],
      ["מסלול", r`\pi^{(0)}_{i_0}\,p_{i_0i_1}\,p_{i_1i_2}\cdots p_{i_{n-1}i_n}`],
      ["מחזור", r`d(i)=\gcd\{n\ge1:\ p_{ii}^{(n)}>0\}`],
      ["נשנה", r`\sum_{n=1}^\infty p_{ii}^{(n)}=\infty`],
    ]),
    group("הטווח הארוך", [
      ["סטציונרית", r`\pi P=\pi,\quad\sum_i\pi_i=1`],
      ["זמן חזרה ממוצע", r`E(T_i)=\frac1{\pi_i}`],
      ["אי-פריקה ולא מחזורית", r`\lim_{n\to\infty}p_{ij}^{(n)}=\pi_j`],
      ["איזון מפורט", r`\pi_i\,p_{ij}=\pi_j\,p_{ji}`],
      ["שני מצבים, מעברים a ו-b", r`\pi=\left(\frac b{a+b},\ \frac a{a+b}\right)`],
    ]),
    group("הילוך מקרי", [
      r`P(S_n=k)=\binom n{\frac{n+k}2}p^{\frac{n+k}2}q^{\frac{n-k}2}`,
      r`E(S_n)=n(p-q),\quad V(S_n)=4npq`,
      ["חזרה ל-0 אי פעם", r`1-|p-q|`],
      ["על גרף עם m צלעות", r`\pi_i=\frac{\deg(i)}{2m}`],
    ]),
  ]),
  sheet("intervals", "אמידה ורווחי סמך", ["prob"], "רווח סמך, אמידה, גודל מדגם, פרופורציה, שונות מדגמית", [
    group("מדדי המדגם", [
      r`\overline x=\frac1n\sum_{i=1}^nx_i`,
      r`S^2=\frac1{n-1}\sum_{i=1}^n(x_i-\overline x)^2`,
    ]),
    group(r`רווח סמך ברמה $1-\alpha$`, [
      ["תוחלת, σ ידועה", r`\overline x\pm z_{1-\alpha/2}\frac\sigma{\sqrt n}`],
      ["תוחלת, σ לא ידועה", r`\overline x\pm t_{n-1,\,1-\alpha/2}\frac S{\sqrt n}`],
      ["פרופורציה", r`\hat p\pm z_{1-\alpha/2}\sqrt{\frac{\hat p(1-\hat p)}n}`],
      ["הפרש תוחלות, שונויות שוות", r`\overline x_1-\overline x_2\pm t_{n_1+n_2-2,\,1-\alpha/2}\,S_p\sqrt{\frac1{n_1}+\frac1{n_2}}`],
      ["השונות המשוקללת", r`S_p^2=\frac{(n_1-1)S_1^2+(n_2-1)S_2^2}{n_1+n_2-2}`],
      ["שונות", r`\frac{(n-1)S^2}{\chi^2_{n-1,\,1-\alpha/2}}\le\sigma^2\le\frac{(n-1)S^2}{\chi^2_{n-1,\,\alpha/2}}`],
    ]),
    group("גודל מדגם לטעות E", [
      ["תוחלת", r`n\ge\left(\frac{z_{1-\alpha/2}\,\sigma}E\right)^2`],
      ["פרופורציה, המקרה הגרוע", r`n\ge\frac{z_{1-\alpha/2}^2}{4E^2}`],
    ]),
    group("ערכים של z", [
      r`z_{0.95}=1.645`,
      r`z_{0.975}=1.96`,
      r`z_{0.99}=2.326`,
      r`z_{0.995}=2.576`,
    ], 2),
  ]),
  sheet("tests", "מבחנים סטטיסטיים", ["prob"], "בדיקת השערות, סטטיסטי, חי בריבוע, p-value, עוצמה, מבחן t", [
    group("תוחלות", [
      ["σ ידועה", r`Z=\frac{\overline X-\mu_0}{\sigma/\sqrt n}`],
      ["σ לא ידועה", r`T=\frac{\overline X-\mu_0}{S/\sqrt n}\sim t_{n-1}`],
      ["מדגם מזווג, לפי ההפרשים", r`T=\frac{\overline D}{S_D/\sqrt n}\sim t_{n-1}`],
      ["שני מדגמים, שונויות שוות", r`T=\frac{\overline X_1-\overline X_2}{S_p\sqrt{\frac1{n_1}+\frac1{n_2}}}\sim t_{n_1+n_2-2}`],
    ]),
    group("פרופורציות", [
      ["מדגם אחד", r`Z=\frac{\hat p-p_0}{\sqrt{p_0(1-p_0)/n}}`],
      ["שני מדגמים", r`Z=\frac{\hat p_1-\hat p_2}{\sqrt{\hat p(1-\hat p)\left(\frac1{n_1}+\frac1{n_2}\right)}}`],
      ["הפרופורציה המשותפת", r`\hat p=\frac{x_1+x_2}{n_1+n_2}`],
    ]),
    group("חי-בריבוע", [
      ["הסטטיסטי", r`\chi^2=\sum\frac{(O-E)^2}E`],
      ["טיב התאמה, k קטגוריות", r`df=k-1`],
      ["אי-תלות", r`E_{ij}=\frac{R_iC_j}n,\quad df=(r-1)(c-1)`],
    ]),
    group("טעויות", [
      ["דחיית H₀ כשהיא נכונה", r`\alpha`],
      ["אי-דחיית H₀ כש-H₁ נכונה", r`\beta`],
      ["העוצמה", r`1-\beta`],
      ["דוחים את H₀ כאשר", r`p\text{-value}\le\alpha`],
    ]),
  ]),
  sheet("regression", "רגרסיה לינארית", ["prob"], "ריבועים פחותים, מתאם, R בריבוע, שיפוע", [
    group("הישר", [
      r`\hat y=b_0+b_1x`,
      r`b_1=\frac{S_{xy}}{S_{xx}},\quad b_0=\overline y-b_1\overline x`,
      r`S_{xy}=\sum x_iy_i-n\,\overline x\,\overline y`,
      r`S_{xx}=\sum x_i^2-n\,\overline x^2`,
    ]),
    group("טיב ההתאמה", [
      r`r=\frac{S_{xy}}{\sqrt{S_{xx}S_{yy}}}`,
      r`R^2=r^2=1-\frac{SSE}{S_{yy}}`,
      ["מבחן לשיפוע", r`T=\frac{b_1}{S_e/\sqrt{S_{xx}}}\sim t_{n-2},\quad S_e^2=\frac{SSE}{n-2}`],
    ]),
  ]),
];

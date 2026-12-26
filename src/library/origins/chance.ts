import { lines, r, type Origins } from "./build";

/** Probability and statistics. */
export default {
  "prob.basics/union": lines(
    [r`כשמחברים את $P(A)$ ואת $P(B)$, החיתוך נספר פעמיים`, r`P(A)+P(B)=P(A\cap\overline B)+P(B\cap\overline A)+2P(A\cap B)`],
    ["באיחוד הוא צריך להיספר פעם אחת", r`P(A\cup B)=P(A\cap\overline B)+P(B\cap\overline A)+P(A\cap B)`],
    ["לכן מחסירים אותו פעם אחת", r`P(A\cup B)=P(A)+P(B)-P(A\cap B)`],
  ),
  "prob.basics/at-least-one": lines(
    ["המשלים של ״לפחות אחד״ הוא ״אף אחד״", r`P(X\ge1)=1-P(X=0)`],
    [r`אף אחד: $n$ כישלונות בלתי תלויים, וכל אחד בהסתברות $1-p$`, r`P(X=0)=(1-p)^n`],
    ["ולכן", r`P(X\ge1)=1-(1-p)^n`],
  ),
  "prob.conditional/total": lines(
    [r`$A$ קורה או יחד עם $B$ או בלעדיו, ואלה מאורעות זרים`, r`P(A)=P(A\cap B)+P(A\cap\overline B)`],
    ["כל חיתוך לפי נוסחת הכפל (מכפילים לאורך הענף)", r`P(A\cap B)=P(B)\,P(A\mid B),\qquad P(A\cap\overline B)=P(\overline B)\,P(A\mid\overline B)`],
    ["ולכן", r`P(A)=P(B)\,P(A\mid B)+P(\overline B)\,P(A\mid\overline B)`],
  ),
  "prob.conditional/bayes": lines(
    ["ההגדרה של הסתברות מותנית", r`P(B\mid A)=\frac{P(A\cap B)}{P(A)}`],
    ["את אותו חיתוך אפשר לכתוב מהצד השני", r`P(A\cap B)=P(B)\,P(A\mid B)`],
    ["מציבים במונה", r`P(B\mid A)=\frac{P(B)\,P(A\mid B)}{P(A)}`],
  ),
  "prob.binomial/choose": lines(
    [r`בוחרים $k$ בזה אחר זה: $n$ אפשרויות לראשון, $n-1$ לשני וכן הלאה`, r`n(n-1)\cdots(n-k+1)=\frac{n!}{(n-k)!}`],
    [r`כל קבוצה של $k$ נספרה בכל הסדרים שלה`, r`k!`],
    ["הסדר לא חשוב, ולכן מחלקים", r`\binom nk=\frac{n!}{k!\,(n-k)!}`],
  ),
  "prob.binomial/bernoulli": lines(
    [r`סדרה אחת מסוימת, עם $k$ הצלחות ו-$n-k$ כישלונות: מכפילים, כי הניסיונות בלתי תלויים`, r`p^k(1-p)^{n-k}`],
    [r`כמה סדרות כאלה יש? בוחרים באילו $k$ מקומות יהיו ההצלחות`, r`\binom nk`],
    ["לכל הסדרות אותה הסתברות, ולכן כופלים", r`P(X=k)=\binom nkp^k(1-p)^{n-k}`],
  ),
  "prob.binomial/binomial-expectation": lines(
    [r`כותבים את $X$ כסכום של $n$ ניסיונות: $X_i=1$ בהצלחה ו-0 בכישלון`, r`X=X_1+X_2+\dots+X_n`],
    ["תוחלת ושונות של ניסיון אחד", r`E(X_i)=p,\qquad V(X_i)=E(X_i^2)-p^2=p-p^2=p(1-p)`],
    ["תוחלת של סכום היא סכום התוחלות", r`E(X)=np`],
    ["והניסיונות בלתי תלויים, ולכן גם השונויות מתחברות", r`V(X)=np(1-p)`],
  ),
  "prob.variables/variance": lines(
    [r`השונות היא תוחלת ריבוע המרחק מהתוחלת $\mu$`, r`V(X)=E\left[(X-\mu)^2\right]`],
    ["פותחים סוגריים", r`V(X)=E\left(X^2-2\mu X+\mu^2\right)`],
    [r`תוחלת של סכום, ו-$\mu$ הוא מספר`, r`V(X)=E(X^2)-2\mu E(X)+\mu^2`],
    [r`$E(X)=\mu$`, r`V(X)=E(X^2)-\left(E(X)\right)^2`],
  ),
  "prob.variables/linear": lines(
    ["לפי ההגדרה של תוחלת", r`E(aX+b)=\sum_i(ax_i+b)P(X=x_i)=a\sum_ix_iP(X=x_i)+b\sum_iP(X=x_i)`],
    ["סכום ההסתברויות הוא 1", r`E(aX+b)=aE(X)+b`],
    [r`המרחק מהתוחלת: $b$ מתבטל`, r`(aX+b)-(a\mu+b)=a(X-\mu)`],
    [r`ובריבוע יוצא $a^2$`, r`V(aX+b)=E\left[a^2(X-\mu)^2\right]=a^2V(X)`],
  ),
  "prob.variables/geometric": lines(
    [r`הצלחה ראשונה בניסיון ה-$k$: קודם $k-1$ כישלונות`, r`P(X=k)=(1-p)^{k-1}p`],
    [r`אחרי הניסיון הראשון: בהסתברות $p$ סיימנו, ובהסתברות $1-p$ מתחילים מחדש אחרי צעד אחד`, r`E(X)=1+(1-p)E(X)`],
    ["פותרים", r`p\,E(X)=1\ \Rightarrow\ E(X)=\frac1p`],
    [r`אותו רעיון על $X^2$: בכישלון $X=1+X'$`, r`E(X^2)=1+(1-p)\left(2E(X)+E(X^2)\right)\ \Rightarrow\ E(X^2)=\frac{2-p}{p^2}`],
    ["ולכן", r`V(X)=\frac{2-p}{p^2}-\frac1{p^2}=\frac{1-p}{p^2}`],
  ),
  "prob.variables/poisson": lines(
    [r`מתחילים מבינומית עם $n$ גדול ו-$p=\frac\lambda n$`, r`P(X=k)=\binom nk\left(\frac\lambda n\right)^k\left(1-\frac\lambda n\right)^{n-k}`],
    ["מסדרים את הגורמים", r`P(X=k)=\frac{\lambda^k}{k!}\cdot\frac{n(n-1)\cdots(n-k+1)}{n^k}\cdot\left(1-\frac\lambda n\right)^{n-k}`],
    [r`כש-$n\to\infty$ השבר האמצעי שואף ל-1 והסוגריים ל-$e^{-\lambda}$`, r`P(X=k)=e^{-\lambda}\frac{\lambda^k}{k!}`],
    ["התוחלת: מצמצמים גורם אחד מהעצרת", r`E(X)=\sum_{k=1}^\infty k\,e^{-\lambda}\frac{\lambda^k}{k!}=\lambda e^{-\lambda}\sum_{k=1}^\infty\frac{\lambda^{k-1}}{(k-1)!}=\lambda`],
  ),
  "prob.variables/exponential": lines(
    [r`הזמן עד האירוע הראשון גדול מ-$x$ אם לא קרה כלום עד $x$ (פואסון עם $\lambda x$)`, r`P(X>x)=e^{-\lambda x}`],
    ["הצפיפות היא הנגזרת של פונקציית ההתפלגות", r`f(x)=\left(1-e^{-\lambda x}\right)'=\lambda e^{-\lambda x}`],
    ["התוחלת, באינטגרציה בחלקים", r`E(X)=\int_0^\infty x\lambda e^{-\lambda x}\,dx=\int_0^\infty e^{-\lambda x}\,dx=\frac1\lambda`],
    ["ועוד פעם בחלקים", r`E(X^2)=\frac2{\lambda^2}\ \Rightarrow\ V(X)=\frac2{\lambda^2}-\frac1{\lambda^2}=\frac1{\lambda^2}`],
  ),
  "prob.variables/uniform": lines(
    ["התוחלת היא הממוצע, לפי סכום סדרה חשבונית", r`E(X)=\frac1n\cdot\frac{n(n+1)}2=\frac{n+1}2`],
    ["לפי סכום הריבועים", r`E(X^2)=\frac1n\cdot\frac{n(n+1)(2n+1)}6=\frac{(n+1)(2n+1)}6`],
    ["ולכן", r`V(X)=\frac{(n+1)(2n+1)}6-\frac{(n+1)^2}4`],
    [r`מוציאים $\frac{n+1}{12}$`, r`V(X)=\frac{n+1}{12}\left[2(2n+1)-3(n+1)\right]=\frac{n^2-1}{12}`],
  ),
  "prob.variables/chebyshev": lines(
    ["מתחילים מההגדרה של השונות (במשתנה בדיד)", r`V(X)=\sum_i(x_i-\mu)^2P(X=x_i)`],
    [r`משאירים רק את הערכים שרחוקים מ-$\mu$ לפחות $a$. הסכום רק קטן`, r`V(X)\ge\sum_{|x_i-\mu|\ge a}(x_i-\mu)^2P(X=x_i)`],
    [r`אצל כולם הריבוע הוא לפחות $a^2$`, r`V(X)\ge a^2P\left(|X-\mu|\ge a\right)`],
    [r`מחלקים ב-$a^2$`, r`P\left(|X-\mu|\ge a\right)\le\frac{V(X)}{a^2}`],
  ),
  "prob.moments/standardize": lines(
    [r`$Z$ הוא פונקציה לינארית של $X$`, r`Z=\frac1\sigma X-\frac\mu\sigma`],
    ["התוחלת", r`E(Z)=\frac{\mu}\sigma-\frac\mu\sigma=0`],
    ["והשונות", r`V(Z)=\frac1{\sigma^2}V(X)=\frac{\sigma^2}{\sigma^2}=1`],
  ),
  "prob.moments/tail": lines(
    ["כל ערך הוא סכום של אחדות", r`k=\underbrace{1+1+\dots+1}_{k}`],
    [r`לכן $P(X=k)$ נספר פעם אחת לכל $j\le k$`, r`E(X)=\sum_{k=1}^\infty\sum_{j=1}^kP(X=k)`],
    ["מחליפים את סדר הסכימה", r`E(X)=\sum_{j=1}^\infty\sum_{k=j}^\infty P(X=k)=\sum_{j=1}^\infty P(X\ge j)`],
  ),
  "prob.mgf/discrete": lines(
    ["ניסיון אחד", r`M_{X_i}(t)=E\left(e^{tX_i}\right)=(1-p)e^0+pe^t`],
    ["סכום של בלתי תלויים: כופלים", r`M_{B(n,p)}(t)=\left(1-p+pe^t\right)^n`],
    [r`פואסון, לפי הטור של $e$`, r`M_{Pois(\lambda)}(t)=\sum_{k=0}^\infty e^{tk}e^{-\lambda}\frac{\lambda^k}{k!}=e^{-\lambda}\sum_{k=0}^\infty\frac{(\lambda e^t)^k}{k!}=e^{\lambda(e^t-1)}`],
  ),
  "prob.random-walk/moments": lines(
    [r`כל צעד הוא $+1$ בהסתברות $p$ ו-$-1$ בהסתברות $q=1-p$`, r`E(X_i)=p-q,\qquad E(X_i^2)=1`],
    ["השונות של צעד אחד", r`V(X_i)=1-(p-q)^2=(p+q)^2-(p-q)^2=4pq`],
    ["הצעדים בלתי תלויים, ולכן הכול מתחבר", r`E(S_n)=n(p-q),\qquad V(S_n)=4npq`],
  ),
  "prob.markov-limit/two-states": lines(
    ["בהתפלגות הסטציונרית מה שיוצא מכל מצב שווה למה שנכנס אליו", r`\pi_1a=\pi_2b`],
    ["והסכום הוא 1", r`\pi_1+\pi_2=1`],
    [r`מציבים $\pi_2=\frac ab\pi_1$`, r`\pi_1\left(1+\frac ab\right)=1\ \Rightarrow\ \pi_1=\frac b{a+b}`],
    ["ולכן", r`\pi=\left(\frac b{a+b},\ \frac a{a+b}\right)`],
  ),
  "s4.testing/error": lines(
    ["ממוצע המדגם הוא סכום חלקי הגודל", r`\overline x=\frac{x_1+x_2+\dots+x_n}n`],
    [r`השונות של סכום של $n$ נבדקים בלתי תלויים`, r`V(x_1+\dots+x_n)=n\sigma^2`],
    [r`חלוקה ב-$n$ מקטינה את השונות פי $n^2$`, r`V(\overline x)=\frac{n\sigma^2}{n^2}=\frac{\sigma^2}n`],
    ["סטיית התקן היא השורש", r`\sigma_{\overline x}=\frac\sigma{\sqrt n}`],
  ),
  "stat.descriptive/variance": lines(
    ["פותחים את הריבוע בתוך הסכום", r`\sum(x_i-\overline x)^2=\sum x_i^2-2\overline x\sum x_i+n\overline x^2`],
    [r`$\sum x_i=n\overline x$`, r`\sum(x_i-\overline x)^2=\sum x_i^2-2n\overline x^2+n\overline x^2=\sum x_i^2-n\overline x^2`],
    [r`ומחלקים ב-$n-1$`, r`S^2=\frac{\sum x_i^2-n\overline x^2}{n-1}`],
  ),
  "stat.intervals/z": lines(
    ["הממוצע מתוקנן הוא נורמלי סטנדרטי", r`Z=\frac{\overline X-\mu}{\sigma/\sqrt n}\sim N(0,1)`],
    [r`באמצע נמצא שטח $1-\alpha$`, r`P\left(-z_{1-\alpha/2}\le\frac{\overline X-\mu}{\sigma/\sqrt n}\le z_{1-\alpha/2}\right)=1-\alpha`],
    [r`מבודדים את $\mu$ באי-שוויון`, r`P\left(\overline X-z_{1-\alpha/2}\frac\sigma{\sqrt n}\le\mu\le\overline X+z_{1-\alpha/2}\frac\sigma{\sqrt n}\right)=1-\alpha`],
    ["אלה הגבולות של הרווח", r`\overline X\pm z_{1-\alpha/2}\cdot\frac\sigma{\sqrt n}`],
  ),
  "stat.intervals/sample-size": lines(
    [r`הטעות היא חצי אורך הרווח, ורוצים שתהיה לכל היותר $E$`, r`z_{1-\alpha/2}\cdot\frac\sigma{\sqrt n}\le E`],
    [r`מבודדים את $\sqrt n$`, r`\sqrt n\ge\frac{z_{1-\alpha/2}\,\sigma}E`],
    ["מעלים בריבוע, ומעגלים למעלה", r`n\ge\left(\frac{z_{1-\alpha/2}\,\sigma}E\right)^2`],
  ),
  "stat.testing/power-n": lines(
    [r`דוחים את $H_0$ מהערך הקריטי`, r`c=\mu_0+z_{1-\alpha}\frac\sigma{\sqrt n}`],
    [r`כשהתוחלת היא $\mu_1$, רוצים להיות מתחתיו רק בהסתברות $\beta$`, r`c=\mu_1-z_{1-\beta}\frac\sigma{\sqrt n}`],
    ["משווים", r`\mu_1-\mu_0=(z_{1-\alpha}+z_{1-\beta})\frac\sigma{\sqrt n}`],
    [r`מבודדים את $n$`, r`n=\left(\frac{(z_{1-\alpha}+z_{1-\beta})\,\sigma}{\mu_1-\mu_0}\right)^2`],
  ),
  "stat.regression/r2": lines(
    [r`הניבוי הוא $\hat y_i=\overline y+b_1(x_i-\overline x)$, ולכן`, r`SSE=\sum\left[(y_i-\overline y)-b_1(x_i-\overline x)\right]^2=S_{yy}-2b_1S_{xy}+b_1^2S_{xx}`],
    [r`$b_1=\frac{S_{xy}}{S_{xx}}$`, r`SSE=S_{yy}-\frac{S_{xy}^2}{S_{xx}}`],
    [r`מחלקים ב-$SST=S_{yy}$`, r`R^2=1-\frac{SSE}{SST}=\frac{S_{xy}^2}{S_{xx}S_{yy}}=r^2`],
  ),
} satisfies Origins as Origins;

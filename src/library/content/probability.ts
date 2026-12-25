import { definition, formula, method, pitfall, r, topic } from "./build";

export default [
  ...topic("prob.basics", [
    formula("classic", "הסתברות במרחב שווה הסתברויות", r`P(A)=\frac{|A|}{|\Omega|}`, "מרחב מדגם"),
    formula("complement", "מאורע משלים", r`P(\overline A)=1-P(A)`),
    formula("union", "איחוד מאורעות", r`P(A\cup B)=P(A)+P(B)-P(A\cap B)`, "או, הכלה והדחה"),
    formula("independent", "מאורעות בלתי תלויים", r`P(A\cap B)=P(A)\cdot P(B)`, "אי תלות, וגם"),
    formula("de-morgan", "חוקי דה-מורגן", r`\overline{A\cup B}=\overline A\cap\overline B\qquad \overline{A\cap B}=\overline A\cup\overline B`),
    formula("at-least-one", "לפחות אחד", r`P(X\ge 1)=1-(1-p)^n`, "לפחות פעם אחת, משלים"),
    definition("disjoint", "מאורעות זרים", r`**מאורעות זרים** הם מאורעות שלא יכולים לקרות יחד: $P(A\cap B)=0$. אז $P(A\cup B)=P(A)+P(B)$.`, "זרים"),
    method("tree", "עץ הסתברויות", r`
**עץ הסתברויות**
1. בכל צומת סכום ההסתברויות של הענפים הוא 1.
2. לאורך מסלול כופלים.
3. בין מסלולים שונים מחברים.
4. בלי החזרה, המכנה והמונה משתנים מהוצאה להוצאה.`, "דיאגרמת עץ, החזרה"),
    pitfall("disjoint-independent", "זרים אינם בלתי תלויים", r`**שים לב:** אם $P(A)>0$ ו-$P(B)>0$ ו-$A$, $B$ זרים, הם **תלויים**: כשאחד קורה, השני בטוח לא.`),
  ]),
  ...topic("prob.conditional", [
    formula("conditional", "הסתברות מותנית", r`P(A\mid B)=\frac{P(A\cap B)}{P(B)}`, "ידוע ש, בהינתן, מבין"),
    formula("product", "נוסחת הכפל", r`P(A\cap B)=P(B)\cdot P(A\mid B)`),
    formula("total", "הסתברות שלמה", r`P(A)=P(B)\,P(A\mid B)+P(\overline B)\,P(A\mid\overline B)`, "עץ"),
    formula("bayes", "נוסחת בייס", r`P(B\mid A)=\frac{P(B)\,P(A\mid B)}{P(A)}`, "bayes, היפוך"),
    formula("independence-test", "בדיקת אי-תלות", r`P(A\mid B)=P(A)\iff P(A\cap B)=P(A)\cdot P(B)`, "בלתי תלויים"),
    method("phrases", "מילון ניסוחים", r`
**מניסוח להסתברות**
- "מבין הבנים, איזה חלק מרכיבי משקפיים": $P(\text{glasses}\mid\text{boy})$
- "ידוע שנבחר בן. מה ההסתברות ש...": מותנית, והתנאי הוא מה שידוע
- "מה ההסתברות שנבחר בן **וגם** מרכיב משקפיים": חיתוך
- "$20\%$ מהתלמידים הם בנים עם משקפיים": חיתוך, כי האחוז מכלל התלמידים`, "מבין, ידוע, בהינתן, מתוך"),
    method("tree-or-table", "עץ או טבלה", r`
**עץ או טבלה?**
- כשהנתונים הם הסתברויות מותנות ("מבין..."), נוח עץ.
- כשהנתונים הם חיתוכים וסכומים מתוך הכלל, נוחה טבלה.
- כדי להפוך תנאי (בייס) עוברים מהעץ לטבלה, או מחלקים מסלול בסכום המסלולים.`, "טבלה דו ממדית"),
    method("table", "טבלה דו-ממדית", r`
**טבלה דו-ממדית**
1. בתאים הפנימיים רושמים חיתוכים, ובשוליים את הסכומים. הפינה היא 1.
2. נתון מותנה הופך לחיתוך: $P(A\cap B)=P(B)\cdot P(A\mid B)$.
3. משלימים כל שורה ועמודה בחיסור.
4. הסתברות מותנית היא תא חלקי השוליים של התנאי.`),
    pitfall("order", "סדר התנאי", r`**שים לב:** $P(A\mid B)\ne P(B\mid A)$ בדרך כלל. המכנה הוא תמיד ההסתברות של מה שידוע.`),
  ]),
  ...topic("prob.binomial", [
    formula("bernoulli", "נוסחת ברנולי", r`P(X=k)=\binom nk p^k(1-p)^{n-k}`, "בינומית, הצלחות"),
    formula("choose", "מקדם בינומי", r`\binom nk=\frac{n!}{k!\,(n-k)!}`, "צירופים, קומבינטוריקה"),
    formula("permutations", "סידור n עצמים בשורה", r`n!=1\cdot 2\cdot 3\cdots n`, "תמורות, עצרת"),
    formula("arrangements", "בחירה עם חשיבות לסדר", r`\frac{n!}{(n-k)!}`, "חליפות"),
    formula("repeats", "בחירה עם חזרות וסדר", r`n^k`),
    formula("symmetry", "סימטריה של המקדם הבינומי", r`\binom nk=\binom n{n-k}`),
    formula("kth-success", "ההצלחה ה-k בניסיון ה-n", r`\binom{n-1}{k-1}p^k(1-p)^{n-k}`, "בפעם הראשונה, ניסיון אחרון"),
    formula("binomial-expectation", "תוחלת ושונות בהתפלגות בינומית", r`E(X)=np\qquad V(X)=np(1-p)`),
    method("when", "מתי משתמשים בברנולי", r`
**תנאים לנוסחת ברנולי**
1. מספר הניסיונות $n$ קבוע מראש.
2. בכל ניסיון יש רק הצלחה או כישלון.
3. ההסתברות להצלחה $p$ זהה בכל ניסיון.
4. הניסיונות בלתי תלויים.`),
    method("inside-condition", "ברנולי בתוך תנאי", r`
**ידוע שהיו לפחות** $m$ **הצלחות**
$$P(X=k\mid X\ge m)=\frac{P(X=k)}{P(X\ge m)}\qquad (k\ge m)$$
המונה הוא $P(X=k)$ לבדו, כי המאורע $X=k$ מוכל בתנאי.`, "מותנית, לפחות"),
    method("find-n", "מציאת מספר הניסיונות", r`**כמה ניסיונות צריך** כדי שההסתברות ללפחות הצלחה אחת תהיה גדולה מ-$c$? פותרים $1-(1-p)^n>c$ בעזרת לוגריתם, ומעגלים את $n$ כלפי מעלה.`, "לפחות אחד, n"),
    pitfall("order", "ברנולי כבר כולל את הסדר", r`**שים לב:** אם נדרש סדר מסוים ("שתי ההצלחות הראשונות ואז כישלון") לא כופלים ב-$\binom nk$.`),
  ]),
  ...topic("prob.normal", [
    formula("z", "ציון תקן", r`z=\frac{x-\mu}{\sigma}`, "תקנון, ממוצע, סטיית תקן"),
    formula("x", "מציון תקן לערך", r`x=\mu+z\sigma`),
    formula("symmetry", "סימטריה", r`\Phi(-z)=1-\Phi(z)`, "פעמון"),
    formula("rule", "כלל 68-95-99.7", r`P(|Z|<1)\approx 0.68\quad P(|Z|<2)\approx 0.95\quad P(|Z|<3)\approx 0.997`),
    method("steps", "שאלה בהתפלגות נורמלית", r`
**התפלגות נורמלית**
1. משרטטים פעמון, מסמנים את הממוצע ומצללים את השטח המבוקש.
2. מתקננים: $z=\frac{x-\mu}\sigma$.
3. קוראים מהטבלה את השטח **משמאל** ל-$z$.
4. שטח מימין: $1-\Phi(z)$. שטח בין שני ערכים: הפרש.`, "טבלת Z"),
  ]),
  ...topic("prob.variables", [
    formula("expectation", "תוחלת", r`E(X)=\sum_i x_i\,P(X=x_i)`),
    formula("variance", "שונות", r`V(X)=E(X^2)-\left(E(X)\right)^2`),
    formula("linear", "תוחלת ושונות של פונקציה לינארית", r`E(aX+b)=aE(X)+b\qquad V(aX+b)=a^2V(X)`),
    formula("sum", "סכום משתנים", r`E(X+Y)=E(X)+E(Y)\qquad V(X+Y)=V(X)+V(Y)+2\operatorname{Cov}(X,Y)`, "שונות משותפת"),
    formula("covariance", "שונות משותפת", r`\operatorname{Cov}(X,Y)=E(XY)-E(X)E(Y)`),
    formula("uniform", "אחידה בדידה מ-1 עד n", r`P(X=k)=\frac1n\qquad E(X)=\frac{n+1}2\qquad V(X)=\frac{n^2-1}{12}`),
    formula("geometric", "גאומטרית", r`P(X=k)=(1-p)^{k-1}p\qquad E(X)=\frac1p\qquad V(X)=\frac{1-p}{p^2}`),
    formula("poisson", "פואסון", r`P(X=k)=e^{-\lambda}\frac{\lambda^k}{k!}\qquad E(X)=V(X)=\lambda`),
    formula("exponential", "מעריכית", r`f(x)=\lambda e^{-\lambda x}\ (x\ge 0)\qquad E(X)=\frac1\lambda\qquad V(X)=\frac1{\lambda^2}`),
    formula("chebyshev", "אי-שוויון צ׳בישב", r`P\left(|X-\mu|\ge a\right)\le\frac{V(X)}{a^2}`),
  ]),
];

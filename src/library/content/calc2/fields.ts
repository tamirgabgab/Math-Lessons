import { definition, formula, method, pitfall, r, theorem, topic } from "../build";

/** Calculus 2: line and surface integrals, and the theorems of Green, Gauss and Stokes. */
export default [
  ...topic("vf.line", [
    formula("path", "הצגה פרמטרית ואלמנט האורך", r`\begin{gathered}C:\ \underline r(t)=(x(t),y(t),z(t)),\quad a\le t\le b\\[4pt] ds=|\underline r'(t)|\,dt=\sqrt{x'(t)^2+y'(t)^2+z'(t)^2}\,dt\end{gathered}`, "מסילה, עקומה, פרמטריזציה, מהירות"),
    definition("first", "אינטגרל קווי מסוג ראשון", r`
**הגדרה.** לאורך עקומה $C$ עם הצגה $\underline r(t)$, $a\le t\le b$:
$$\int_Cf\,ds=\int_a^bf(\underline r(t))\,|\underline r'(t)|\,dt$$
**המשמעות:** המסה של חוט עם צפיפות $f$, או שטח של "גדר" שהגובה שלה $f$.
**האינטגרל לא תלוי בכיוון** של העקומה, ולכן כותבים תמיד $a<b$.`, "ds, מסה, צפיפות, סוג ראשון"),
    formula("length", "אורך של עקומה", r`\begin{gathered}L=\int_C1\,ds=\int_a^b|\underline r'(t)|\,dt\\[4pt] y=g(x):\quad L=\int_a^b\sqrt{1+g'(x)^2}\,dx\end{gathered}`, "אורך קשת"),
    definition("work", "אינטגרל קווי מסוג שני: עבודה", r`
**הגדרה.** לשדה $\underline F=(P,Q,R)$ לאורך $C$:
$$\int_C\underline F\cdot d\underline r=\int_a^b\underline F(\underline r(t))\cdot\underline r'(t)\,dt=\int_CP\,dx+Q\,dy+R\,dz$$
**המשמעות:** העבודה שהכוח $\underline F$ עושה לאורך המסלול. רק הרכיב של $\underline F$ בכיוון ההתקדמות תורם.`, "עבודה, שדה וקטורי, Pdx+Qdy, סוג שני"),
    method("steps", "איך מחשבים אינטגרל קווי", r`
1. כותבים הצגה פרמטרית $\underline r(t)$, ובודקים שהיא מתקדמת **בכיוון הנכון**.
2. גוזרים: $dx=x'(t)\,dt$, $dy=y'(t)\,dt$.
3. מציבים את $x(t)$ ו-$y(t)$ בשדה.
4. מכפילים, מחברים, ומחשבים אינטגרל רגיל ב-$t$.
**דוגמה.** $\int_Cxy\,dx+x^2\,dy$ לאורך $y=x^2$ מ-$(0,0)$ ל-$(1,1)$:
$$x=t,\ y=t^2:\quad \int_0^1\left(t^3+t^2\cdot2t\right)dt=\int_0^13t^3\,dt=\frac34$$`, "חישוב, הצבה, פרמטריזציה"),
    method("curves", "הצגות פרמטריות נפוצות", r`
- קטע מ-$A$ ל-$B$: $\underline r(t)=A+t(B-A)$, $0\le t\le1$
- מעגל סביב $(a,b)$: $(a+R\cos t,\ b+R\sin t)$, $0\le t\le2\pi$, נגד כיוון השעון
- אליפסה $\frac{x^2}{a^2}+\frac{y^2}{b^2}=1$: $(a\cos t,\ b\sin t)$
- גרף $y=g(x)$: $(t,\ g(t))$
- סליל: $(R\cos t,\ R\sin t,\ ct)$`, "קטע, מעגל, אליפסה, סליל"),
    pitfall("direction", "הכיוון קובע את הסימן", r`
**בסוג שני**, היפוך הכיוון הופך את הסימן:
$$\int_{-C}\underline F\cdot d\underline r=-\int_C\underline F\cdot d\underline r$$
**בסוג ראשון** הכיוון לא משנה. $ds$ הוא אורך, והוא תמיד חיובי.`, "כיוון, סימן, היפוך"),
    formula("properties", "חיבור של מסלולים", r`\int_{C_1\cup C_2}\underline F\cdot d\underline r=\int_{C_1}\!\underline F\cdot d\underline r+\int_{C_2}\!\underline F\cdot d\underline r`, "אדיטיביות, מסלול שבור"),
  ]),
  ...topic("vf.conservative", [
    definition("potential", "שדה משמר ופוטנציאל", r`
**הגדרה.** השדה $\underline F$ **משמר** בתחום $D$ אם יש פונקציה $U$ כך ש-
$$\underline F=\nabla U$$
$U$ נקראת **פונקציית פוטנציאל**. היא נקבעת עד כדי קבוע.`, "גרדיאנט, פוטנציאל, משמר"),
    theorem("ftc", "המשפט היסודי לאינטגרל קווי", r`
**משפט.** אם $\underline F=\nabla U$ רציף, ו-$C$ מסלול מ-$A$ ל-$B$:
$$\int_C\underline F\cdot d\underline r=U(B)-U(A)$$
**הוכחה.** לפי כלל השרשרת $\frac{d}{dt}U(\underline r(t))=\nabla U\cdot\underline r'(t)$. האינטגרל של הנגזרת הוא ההפרש בקצוות.`, "אי תלות במסלול, נוסחת ניוטון לייבניץ"),
    theorem("equivalent", "שלוש תכונות שקולות", r`
**משפט.** לשדה רציף בתחום פתוח וקשיר, התנאים הבאים שקולים:
1. $\underline F$ משמר.
2. $\int_C\underline F\cdot d\underline r$ תלוי רק בנקודות הקצה.
3. $\oint_C\underline F\cdot d\underline r=0$ לכל מסלול סגור.`, "אי תלות במסלול, מסלול סגור"),
    theorem("theorem", "המבחן לשדה משמר", r`
**תנאי הכרחי**, כשהנגזרות החלקיות רציפות:
- במישור: $Q_x=P_y$
- במרחב: $\operatorname{rot}\underline F=\underline0$, כלומר $R_y=Q_z$, $P_z=R_x$, $Q_x=P_y$

**בתחום פשוט קשר** (בלי חורים) התנאי גם מספיק: $\underline F$ משמר.`, "Qx=Py, פשוט קשר, מבחן"),
    method("find", "איך מוצאים פוטנציאל", r`
**דוגמה.** $\underline F=(2xy+3,\ x^2+2y)$
1. בודקים: $Q_x=2x=P_y$.
2. אינטגרל של $P$ לפי $x$: $U=x^2y+3x+g(y)$.
3. גוזרים לפי $y$ ומשווים ל-$Q$: $x^2+g'(y)=x^2+2y$, ולכן $g(y)=y^2$.
4. $U=x^2y+3x+y^2+C$.
במרחב "הקבוע" בשלב 2 הוא $g(y,z)$, וממשיכים לפי $y$ ואז לפי $z$.`, "מציאת פוטנציאל, אינטגרציה חלקית"),
    pitfall("not-enough", "חור בתחום מקלקל את המבחן", r`
**הדוגמה הקלאסית:** $\underline F=\left(\frac{-y}{x^2+y^2},\ \frac{x}{x^2+y^2}\right)$
מתקיים $Q_x=P_y$, אבל השדה לא מוגדר בראשית. על מעגל סביב הראשית:
$$\oint_C\underline F\cdot d\underline r=\int_0^{2\pi}(\sin^2t+\cos^2t)\,dt=2\pi\ne0$$
לכן השדה **לא משמר** בתחום שמקיף את הראשית.`, "מערבולת, לא פשוט קשר, דוגמה נגדית"),
  ]),
  ...topic("vf.green", [
    theorem("green", "משפט גרין", r`
**משפט.** $C$ עקומה סגורה ופשוטה, חלקה למקוטעין, **נגד כיוון השעון**. $D$ התחום שבתוכה, ול-$P,Q$ נגזרות חלקיות רציפות בכל $D$. אז
$$\oint_CP\,dx+Q\,dy=\iint_D\left(Q_x-P_y\right)dA$$`, "Green, מסלול סגור, אינטגרל כפול"),
    formula("area", "שטח בעזרת גרין", r`S(D)=\oint_Cx\,dy=-\oint_Cy\,dx=\frac12\oint_Cx\,dy-y\,dx`, "שטח, אליפסה"),
    method("ellipse", "דוגמה: שטח של אליפסה", r`
$x=a\cos t$, $y=b\sin t$, $0\le t\le2\pi$:
$$S=\frac12\int_0^{2\pi}\left(a\cos t\cdot b\cos t+b\sin t\cdot a\sin t\right)dt=\frac12\int_0^{2\pi}ab\,dt=\pi ab$$`, "אליפסה, שטח"),
    method("close", "מסלול פתוח: סוגרים ומחסרים", r`
1. מוסיפים קטע פשוט $C_1$ שסוגר את המסלול.
2. על המסלול הסגור משתמשים בגרין. בודקים את הכיוון: עם כיוון השעון מוסיפים מינוס.
3. מחשבים ישירות את האינטגרל על $C_1$.
4. מחסרים: $\int_C=\oint_{C\cup C_1}-\int_{C_1}$.
**מתי כדאי:** כשהשדה מסובך אבל $Q_x-P_y$ פשוט.`, "השלמת מסלול, סגירה"),
    method("hole", "תחום עם חור", r`
אם השדה לא מוגדר בנקודה שבתוך $C$, מקיפים אותה במעגל קטן $C_\varepsilon$ **באותו כיוון**:
$$\oint_C\underline F\cdot d\underline r=\oint_{C_\varepsilon}\underline F\cdot d\underline r+\iint_{D_\varepsilon}(Q_x-P_y)\,dA$$
$D_\varepsilon$ הוא התחום שבין העקומות. אם $Q_x=P_y$, שני האינטגרלים הקוויים שווים, ואפשר להחליף את $C$ במעגל נוח.`, "חור, נקודה סינגולרית, טבעת"),
    pitfall("conditions", "מה בודקים לפני גרין", r`
- העקומה **סגורה**? אם לא, סוגרים אותה.
- הכיוון נגד השעון, כשהתחום **משמאל** לכיוון ההליכה? אם לא, מוסיפים מינוס.
- השדה מוגדר וגזיר **בכל** $D$, גם בפנים?`, "תנאים, כיוון חיובי"),
  ]),
  ...topic("vf.surface", [
    formula("element", "אלמנט השטח", r`\begin{gathered}\underline r(u,v):\quad dS=|\underline r_u\times\underline r_v|\,du\,dv\\[4pt] z=g(x,y):\quad dS=\sqrt{1+g_x^2+g_y^2}\,dA\end{gathered}`, "dS, פרמטריזציה, משטח"),
    formula("common", "אלמנט השטח של משטחים נפוצים", r`\begin{gathered}x^2+y^2+z^2=R^2:\\ dS=R^2\sin\varphi\,d\varphi\,d\theta,\quad \hat n=\tfrac1R(x,y,z)\\[6pt] x^2+y^2=R^2:\\ dS=R\,d\theta\,dz,\quad \hat n=\tfrac1R(x,y,0)\end{gathered}`, "ספירה, גליל, נורמל"),
    definition("first", "אינטגרל משטחי מסוג ראשון", r`
**הגדרה.** למשטח $z=g(x,y)$ מעל תחום $D$:
$$\iint_Sf\,dS=\iint_Df(x,y,g(x,y))\sqrt{1+g_x^2+g_y^2}\,dA$$
**המשמעות:** המסה של משטח עם צפיפות $f$. עבור $f=1$ זה **שטח הפנים**.`, "שטח פנים, מסה, סוג ראשון"),
    definition("flux", "שטף: אינטגרל משטחי מסוג שני", r`
**הגדרה.** השטף של $\underline F$ דרך $S$ בכיוון הנורמל $\hat n$:
$$\Phi=\iint_S\underline F\cdot\hat n\,dS$$
**המשמעות:** אם $\underline F$ היא מהירות של נוזל, זו כמות הנוזל שעוברת דרך $S$ ביחידת זמן. למשטח סגור בוחרים נורמל **החוצה**.`, "שטף, נורמל, Flux, סוג שני"),
    formula("graph-flux", "שטף דרך גרף, נורמל כלפי מעלה", r`\begin{gathered}\hat n\,dS=(-g_x,\ -g_y,\ 1)\,dA\\[4pt] \iint_S\underline F\cdot\hat n\,dS=\iint_D\left(-Pg_x-Qg_y+R\right)dA\end{gathered}`, "גרף, נורמל, שטף"),
    method("steps", "איך מחשבים שטף", r`
1. בוחרים הצגה של המשטח: גרף, ספירה או גליל.
2. כותבים את $\hat n\,dS$ ובודקים את **הכיוון**.
3. מציבים את המשטח בשדה, ומחשבים $\underline F\cdot\hat n$.
4. מחשבים אינטגרל כפול על תחום הפרמטרים.
**דוגמה.** $\underline F=(x,y,z)$ על ספירה ברדיוס $R$: $\underline F\cdot\hat n=\frac{x^2+y^2+z^2}R=R$, ולכן $\Phi=R\cdot4\pi R^2=4\pi R^3$.`, "חישוב שטף, ספירה"),
    pitfall("normal", "הנורמל קובע את הסימן", r`
היפוך הנורמל הופך את הסימן של השטף.
בגרף $z=g(x,y)$, הנורמל $(-g_x,-g_y,1)$ פונה **כלפי מעלה**. אם מבקשים כלפי מטה, מכפילים ב-$-1$.
**בתחתית** של גוף סגור הנורמל החוצה פונה כלפי מטה.`, "כיוון, סימן, החוצה"),
    pitfall("root-cancels", "לא להכניס את השורש פעמיים", r`
בשטף דרך גרף השורש **מצטמצם**:
$$\hat n\,dS=\frac{(-g_x,-g_y,1)}{\sqrt{1+g_x^2+g_y^2}}\cdot\sqrt{1+g_x^2+g_y^2}\,dA=(-g_x,-g_y,1)\,dA$$
השורש נשאר רק באינטגרל מסוג ראשון.`, "שורש, טעות, dS"),
  ]),
  ...topic("vf.gauss", [
    formula("div", "דיברגנץ", r`\operatorname{div}\underline F=\nabla\cdot\underline F=P_x+Q_y+R_z`, "דיברגנץ, מקור, divergence"),
    definition("meaning", "המשמעות של הדיברגנץ", r`
הדיברגנץ בנקודה הוא השטף החוצה **ליחידת נפח**, מכדור קטן סביב הנקודה:
$$\operatorname{div}\underline F(P)=\lim_{V\to0}\frac1V\oiint_{\partial V}\underline F\cdot\hat n\,dS$$
- $\operatorname{div}\underline F>0$: מקור, הזרימה מתפזרת.
- $\operatorname{div}\underline F<0$: בור, הזרימה מתכנסת.
- $\operatorname{div}\underline F=0$: הנפח נשמר.`, "מקור, בור, זרימה"),
    theorem("gauss", "משפט גאוס (משפט הדיברגנץ)", r`
**משפט.** $V$ גוף חסום, $\partial V$ השפה הסגורה שלו עם נורמל **החוצה**, ול-$\underline F$ נגזרות חלקיות רציפות בכל $V$. אז
$$\oiint_{\partial V}\underline F\cdot\hat n\,dS=\iiint_V\operatorname{div}\underline F\,dV$$`, "Gauss, אוסטרוגרדסקי, משטח סגור, נפח"),
    method("lid", "משטח פתוח: סוגרים במכסה", r`
**דוגמה.** השטף של $\underline F=(x,y,z)$ דרך $z=x^2+y^2$, $z\le4$, החוצה.
1. סוגרים במכסה $S_1$: העיגול $x^2+y^2\le4$ בגובה $z=4$, עם $\hat n=(0,0,1)$.
2. גאוס: $\iiint_V3\,dV=3\cdot8\pi=24\pi$.
3. המכסה: $\iint_{S_1}z\,dA=4\cdot4\pi=16\pi$.
4. מחסרים: $24\pi-16\pi=8\pi$.`, "מכסה, סגירה, פרבולואיד"),
    formula("volume", "נפח בעזרת גאוס", r`V=\frac13\oiint_{\partial V}(x,y,z)\cdot\hat n\,dS`, "נפח"),
    pitfall("hole", "נקודה שבה השדה לא מוגדר", r`
**הדוגמה הקלאסית:** $\underline F=\frac{(x,y,z)}{(x^2+y^2+z^2)^{3/2}}$
מתקיים $\operatorname{div}\underline F=0$ מחוץ לראשית, אבל השטף דרך ספירה סביב הראשית הוא $4\pi$.
אי אפשר להשתמש בגאוס כשהראשית בתוך הגוף. מחשבים ישירות, או מוציאים ממנו כדור קטן.`, "שדה כוח, מטען, סינגולריות"),
  ]),
  ...topic("vf.stokes", [
    formula("rot", "רוטור", r`\begin{gathered}\operatorname{rot}\underline F=\nabla\times\underline F=\begin{vmatrix}\hat i&\hat j&\hat k\\ \partial_x&\partial_y&\partial_z\\ P&Q&R\end{vmatrix}\\[4pt] =\left(R_y-Q_z,\ P_z-R_x,\ Q_x-P_y\right)\end{gathered}`, "curl, רוטור, סיבוב"),
    definition("meaning", "המשמעות של הרוטור", r`
הרוטור מודד סיבוב. הרכיב שלו בכיוון $\hat n$ הוא הסירקולציה **ליחידת שטח**, על מעגל קטן שמאונך ל-$\hat n$:
$$\operatorname{rot}\underline F\cdot\hat n=\lim_{S\to0}\frac1S\oint_{\partial S}\underline F\cdot d\underline r$$
גלגל כפות קטן בזרימה מסתובב סביב $\hat n$ במהירות זוויתית $\frac12\operatorname{rot}\underline F\cdot\hat n$.`, "סיבוב, סירקולציה, גלגל כפות"),
    theorem("stokes", "משפט סטוקס", r`
**משפט.** $S$ משטח מכוון, $\partial S$ השפה שלו בכיוון לפי כלל יד ימין, ול-$\underline F$ נגזרות חלקיות רציפות. אז
$$\oint_{\partial S}\underline F\cdot d\underline r=\iint_S\operatorname{rot}\underline F\cdot\hat n\,dS$$
כשהמשטח במישור $xy$ והנורמל $(0,0,1)$, זה **משפט גרין**.`, "Stokes, שפה, כלל יד ימין"),
    method("steps", "איך משתמשים בסטוקס", r`
1. מחשבים $\operatorname{rot}\underline F$. אם יצא $\underline0$, האינטגרל על מסלול סגור הוא $0$.
2. בוחרים את המשטח **הפשוט ביותר** שהעקומה היא השפה שלו. לרוב מישור.
3. קובעים את הנורמל לפי כלל יד ימין: נגד כיוון השעון במבט מלמעלה נותן נורמל כלפי מעלה.
4. מחשבים את השטף של $\operatorname{rot}\underline F$.`, "בחירת משטח, כלל יד ימין"),
    theorem("same-boundary", "אותה שפה, אותו שטף", r`
אם ל-$S_1$ ול-$S_2$ אותה שפה ואותו כיוון:
$$\iint_{S_1}\operatorname{rot}\underline F\cdot\hat n\,dS=\iint_{S_2}\operatorname{rot}\underline F\cdot\hat n\,dS$$
לכן אפשר להחליף חצי ספירה בעיגול שמתחתיה. על **משטח סגור** השטף של הרוטור הוא $0$.`, "החלפת משטח, חצי ספירה"),
    formula("identities", "זהויות", r`\begin{gathered}\operatorname{rot}(\nabla U)=\underline0,\qquad \operatorname{div}(\operatorname{rot}\underline F)=0\\[4pt] \operatorname{div}(\nabla U)=U_{xx}+U_{yy}+U_{zz}\end{gathered}`, "זהויות, לפלסיאן"),
    method("choose", "איזה משפט מתאים", r`
- מסלול **סגור** במישור: **גרין**.
- מסלול **סגור** במרחב: **סטוקס**.
- משטח **סגור**: **גאוס**.
- $Q_x=P_y$ או $\operatorname{rot}\underline F=\underline0$, בתחום בלי חורים: **פוטנציאל**.
- מסלול או משטח **פתוח**: מחשבים ישירות, או סוגרים ומחסרים.`, "בחירה, סיכום, גרין, גאוס, סטוקס"),
    pitfall("which", "רוטור או דיברגנץ", r`
- $\operatorname{div}\underline F$ הוא **מספר** בכל נקודה. הוא מופיע בגאוס.
- $\operatorname{rot}\underline F$ הוא **וקטור** בכל נקודה. הוא מופיע בסטוקס.
$\operatorname{rot}$ של מספר ו-$\operatorname{div}$ של מספר לא מוגדרים.`, "בלבול, סקלר, וקטור"),
  ]),
];

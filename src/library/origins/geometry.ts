import { lines, r, type Origins } from "./build";

/** Geometry, trigonometry, analytic geometry, solids and vectors. */
export default {
  "geo.triangles/pythagoras": lines(
    [r`הגובה ליתר מחלק את $c$ לשני קטעים, $p$ ליד $a$ ו-$q$ ליד $b$`, r`c=p+q`],
    ["כל משולש קטן דומה למשולש הגדול (זווית משותפת וזווית ישרה)", r`\frac ac=\frac pa,\qquad \frac bc=\frac qb`],
    ["כופלים בהצלבה", r`a^2=pc,\qquad b^2=qc`],
    ["מחברים", r`a^2+b^2=(p+q)c`],
    [r`ומכיוון ש-$p+q=c$`, r`a^2+b^2=c^2`],
  ),
  "geo.triangles/altitude": lines(
    [r`הגובה $h$ ליתר יוצר שני משולשים שדומים זה לזה`, r`\frac hp=\frac qh`],
    ["כופלים בהצלבה", r`h^2=pq`],
    ["וכל אחד מהם דומה גם למשולש הגדול", r`\frac ac=\frac pa,\qquad \frac bc=\frac qb`],
    ["ולכן", r`a^2=pc,\qquad b^2=qc`],
  ),
  "geo.quads/polygon": lines(
    [r`מקדקוד אחד מעבירים את כל האלכסונים. למצולע עם $n$ צלעות נוצרים`, r`n-2`],
    [r`משולשים, ובכל אחד הסכום הוא $180^{\circ}$. יחד`, r`(n-2)\cdot180^{\circ}`],
  ),
  "geo.quads/diagonals": lines(
    [r`מכל קדקוד יוצאים אלכסונים לכל הקדקודים חוץ מעצמו ומשני השכנים`, r`n-3`],
    [r`יש $n$ קדקודים, ולכן סופרים`, r`n(n-3)`],
    ["כל אלכסון נספר פעמיים, פעם מכל קצה", r`\frac{n(n-3)}2`],
  ),
  "geo.quads/area-trapezoid": lines(
    ["אלכסון מחלק את הטרפז לשני משולשים עם אותו גובה", r`S=\frac{a\cdot h}2+\frac{b\cdot h}2`],
    ["מוציאים גורם משותף", r`S=\frac{(a+b)\cdot h}2`],
  ),
  "trig.identities/pythagorean": lines(
    [r`במשולש ישר זווית עם ניצבים $a$, $b$ ויתר $c$`, r`\sin\alpha=\frac ac,\qquad \cos\alpha=\frac bc`],
    ["מעלים בריבוע ומחברים", r`\sin^2\alpha+\cos^2\alpha=\frac{a^2+b^2}{c^2}`],
    [r`לפי פיתגורס $a^2+b^2=c^2$`, r`\sin^2\alpha+\cos^2\alpha=1`],
  ),
  "trig.identities/tan-square": lines(
    ["מתחילים מהזהות היסודית", r`\sin^2\alpha+\cos^2\alpha=1`],
    [r`מחלקים ב-$\cos^2\alpha$`, r`\frac{\sin^2\alpha}{\cos^2\alpha}+1=\frac1{\cos^2\alpha}`],
    ["השבר הוא טנגנס בריבוע", r`1+\tan^2\alpha=\frac1{\cos^2\alpha}`],
  ),
  "trig.identities/cos-sum": lines(
    [r`שתי נקודות על מעגל היחידה`, r`A(\cos\alpha,\sin\alpha),\qquad B(\cos\beta,\sin\beta)`],
    ["ריבוע המרחק ביניהן, לפי נוסחת המרחק", r`AB^2=(\cos\alpha-\cos\beta)^2+(\sin\alpha-\sin\beta)^2`],
    [r`פותחים סוגריים, ומשתמשים פעמיים ב-$\sin^2+\cos^2=1$`, r`AB^2=2-2(\cos\alpha\cos\beta+\sin\alpha\sin\beta)`],
    [r`ולפי משפט הקוסינוסים במשולש $AOB$, עם צלעות 1 וזווית $\alpha-\beta$`, r`AB^2=2-2\cos(\alpha-\beta)`],
    ["משווים", r`\cos(\alpha-\beta)=\cos\alpha\cos\beta+\sin\alpha\sin\beta`],
    [r`מציבים $-\beta$ במקום $\beta$. הסינוס מחליף סימן והקוסינוס לא`, r`\cos(\alpha+\beta)=\cos\alpha\cos\beta-\sin\alpha\sin\beta`],
  ),
  "trig.identities/sin-sum": lines(
    ["סינוס של זווית הוא קוסינוס של המשלימה", r`\sin(\alpha+\beta)=\cos\left(90^{\circ}-\alpha-\beta\right)`],
    ["זה קוסינוס של הפרש", r`\sin(\alpha+\beta)=\cos\left((90^{\circ}-\alpha)-\beta\right)`],
    ["פותחים לפי הנוסחה של הקוסינוס", r`\sin(\alpha+\beta)=\cos(90^{\circ}-\alpha)\cos\beta+\sin(90^{\circ}-\alpha)\sin\beta`],
    ["חוזרים מהזוויות המשלימות", r`\sin(\alpha+\beta)=\sin\alpha\cos\beta+\cos\alpha\sin\beta`],
    [r`ועם $-\beta$ במקום $\beta$`, r`\sin(\alpha-\beta)=\sin\alpha\cos\beta-\cos\alpha\sin\beta`],
  ),
  "trig.identities/tan-sum": lines(
    ["טנגנס הוא סינוס חלקי קוסינוס", r`\tan(\alpha+\beta)=\frac{\sin\alpha\cos\beta+\cos\alpha\sin\beta}{\cos\alpha\cos\beta-\sin\alpha\sin\beta}`],
    [r`מחלקים מונה ומכנה ב-$\cos\alpha\cos\beta$`, r`\tan(\alpha+\beta)=\frac{\frac{\sin\alpha}{\cos\alpha}+\frac{\sin\beta}{\cos\beta}}{1-\frac{\sin\alpha}{\cos\alpha}\cdot\frac{\sin\beta}{\cos\beta}}`],
    ["ולכן", r`\tan(\alpha+\beta)=\frac{\tan\alpha+\tan\beta}{1-\tan\alpha\tan\beta}`],
  ),
  "trig.identities/sin-double": lines(
    ["זווית כפולה היא סכום של הזווית עם עצמה", r`\sin2\alpha=\sin(\alpha+\alpha)`],
    ["סינוס של סכום", r`\sin2\alpha=\sin\alpha\cos\alpha+\cos\alpha\sin\alpha`],
    ["שני המחוברים שווים", r`\sin2\alpha=2\sin\alpha\cos\alpha`],
  ),
  "trig.identities/cos-double": lines(
    ["קוסינוס של סכום הזווית עם עצמה", r`\cos2\alpha=\cos\alpha\cos\alpha-\sin\alpha\sin\alpha=\cos^2\alpha-\sin^2\alpha`],
    [r`מציבים $\sin^2\alpha=1-\cos^2\alpha$`, r`\cos2\alpha=\cos^2\alpha-(1-\cos^2\alpha)=2\cos^2\alpha-1`],
    [r`או מציבים $\cos^2\alpha=1-\sin^2\alpha$`, r`\cos2\alpha=(1-\sin^2\alpha)-\sin^2\alpha=1-2\sin^2\alpha`],
  ),
  "trig.identities/power-reduction": lines(
    ["קוסינוס של זווית כפולה", r`\cos2\alpha=1-2\sin^2\alpha`],
    [r`מבודדים את $\sin^2\alpha$`, r`\sin^2\alpha=\frac{1-\cos2\alpha}2`],
    ["ומהצורה השנייה", r`\cos2\alpha=2\cos^2\alpha-1\ \Rightarrow\ \cos^2\alpha=\frac{1+\cos2\alpha}2`],
  ),
  "trig.identities/sin-to-product": lines(
    ["סינוס של סכום ושל הפרש", r`\begin{aligned}\sin(x+y)&=\sin x\cos y+\cos x\sin y\\ \sin(x-y)&=\sin x\cos y-\cos x\sin y\end{aligned}`],
    ["מחברים, והאיבר השני מתבטל", r`\sin(x+y)+\sin(x-y)=2\sin x\cos y`],
    [r`בוחרים $x+y=\alpha$ ו-$x-y=\beta$`, r`x=\frac{\alpha+\beta}2,\qquad y=\frac{\alpha-\beta}2`],
    ["ומציבים", r`\sin\alpha+\sin\beta=2\sin\frac{\alpha+\beta}2\cos\frac{\alpha-\beta}2`],
  ),
  "trig.plane/area": lines(
    ["השטח הוא חצי מכפלה של צלע בגובה אליה", r`S=\frac{a\cdot h}2`],
    [r`הגובה ל-$a$ הוא ניצב מול הזווית $\gamma$, במשולש שהיתר שלו $b$`, r`h=b\sin\gamma`],
    ["מציבים", r`S=\frac{ab\sin\gamma}2`],
  ),
  "trig.plane/sine-law": lines(
    [r`מעבירים קוטר $BD$ מקדקוד $B$. הזווית ההיקפית מולו ישרה`, r`BD=2R,\qquad \sphericalangle BCD=90^{\circ}`],
    [r`הזוויות ב-$D$ וב-$A$ נשענות על אותה קשת $BC$`, r`\sphericalangle BDC=\alpha`],
    [r`במשולש הישר זווית $BCD$`, r`\sin\alpha=\frac{BC}{BD}=\frac a{2R}`],
    ["ולכן", r`\frac a{\sin\alpha}=2R`],
    ["אותו דבר נכון לכל צלע", r`\frac a{\sin\alpha}=\frac b{\sin\beta}=\frac c{\sin\gamma}=2R`],
  ),
  "trig.plane/cosine-law": lines(
    [r`מורידים גובה $h$ לצלע $a$. הוא במרחק $b\cos\gamma$ מהקדקוד $C$`, r`h=b\sin\gamma,\qquad CH=b\cos\gamma`],
    [r`החלק השני של $a$ הוא $a-b\cos\gamma$. פיתגורס במשולש שהיתר שלו $c$`, r`c^2=(b\sin\gamma)^2+(a-b\cos\gamma)^2`],
    ["פותחים סוגריים", r`c^2=b^2\sin^2\gamma+a^2-2ab\cos\gamma+b^2\cos^2\gamma`],
    [r`$\sin^2\gamma+\cos^2\gamma=1$`, r`c^2=a^2+b^2-2ab\cos\gamma`],
  ),
  "trig.plane/median": lines(
    [r`$M$ הוא אמצע הצלע $c$. משפט הקוסינוסים בשני המשולשים, עם זווית $\varphi$ ליד $M$`, r`a^2=m_c^2+\frac{c^2}4-m_cc\cos\varphi`],
    [r`הזווית השנייה היא $180^{\circ}-\varphi$, והקוסינוס שלה מחליף סימן`, r`b^2=m_c^2+\frac{c^2}4+m_cc\cos\varphi`],
    ["מחברים, והקוסינוסים מתבטלים", r`a^2+b^2=2m_c^2+\frac{c^2}2`],
    ["מבודדים", r`m_c^2=\frac{2a^2+2b^2-c^2}4`],
  ),
  "ana.line/distance": lines(
    ["הקטע הוא יתר במשולש שהניצבים שלו מקבילים לצירים", r`d^2=(x_1-x_2)^2+(y_1-y_2)^2`],
    ["מוציאים שורש (מרחק הוא חיובי)", r`d=\sqrt{(x_1-x_2)^2+(y_1-y_2)^2}`],
  ),
  "ana.line/parallel": lines(
    [r`השיפוע הוא הטנגנס של הזווית עם ציר $x$. לישרים מקבילים אותה זווית, ולכן אותו שיפוע`, r`m_1=\tan\alpha`],
    [r`ישר מאונך מסתובב ב-$90^{\circ}$`, r`m_2=\tan(\alpha+90^{\circ})`],
    ["טנגנס של זווית כזאת הוא מינוס ההופכי", r`m_2=\frac{\sin(\alpha+90^{\circ})}{\cos(\alpha+90^{\circ})}=\frac{\cos\alpha}{-\sin\alpha}=-\frac1{m_1}`],
    ["ולכן", r`m_1\cdot m_2=-1`],
  ),
  "ana.line/point-line": lines(
    [r`הווקטור $(A,B)$ מאונך לישר. הולכים מהנקודה בכיוונו עד הישר`, r`(x,y)=(x_0+tA,\ y_0+tB)`],
    ["הנקודה הזאת על הישר", r`A(x_0+tA)+B(y_0+tB)+C=0`],
    [r`מבודדים את $t$`, r`t=-\frac{Ax_0+By_0+C}{A^2+B^2}`],
    [r`המרחק הוא $|t|$ כפול האורך של $(A,B)$`, r`d=|t|\sqrt{A^2+B^2}`],
    ["מציבים ומצמצמים", r`d=\frac{|Ax_0+By_0+C|}{\sqrt{A^2+B^2}}`],
  ),
  "ana.circle/equation": lines(
    [r`נקודה $(x,y)$ על המעגל נמצאת במרחק $R$ מהמרכז $(a,b)$`, r`\sqrt{(x-a)^2+(y-b)^2}=R`],
    ["מעלים בריבוע (שני האגפים חיוביים)", r`(x-a)^2+(y-b)^2=R^2`],
  ),
  "ana.circle/general": lines(
    ["מתחילים מהצורה הכללית", r`x^2+y^2+Dx+Ey+F=0`],
    [r`משלימים לריבוע ב-$x$ וב-$y$`, r`\left(x+\frac D2\right)^2-\frac{D^2}4+\left(y+\frac E2\right)^2-\frac{E^2}4+F=0`],
    ["מעבירים את המספרים", r`\left(x+\frac D2\right)^2+\left(y+\frac E2\right)^2=\frac{D^2+E^2}4-F`],
    ["משווים למשוואת מעגל", r`M\left(-\frac D2,-\frac E2\right),\qquad R^2=\frac{D^2+E^2}4-F`],
  ),
  "ana.circle/tangent": lines(
    ["המשיק מאונך לרדיוס לנקודת ההשקה, ולכן המכפלה הסקלרית היא 0", r`(x_0-a)(x-x_0)+(y_0-b)(y-y_0)=0`],
    [r`כותבים $x-x_0=(x-a)-(x_0-a)$, וכך גם ב-$y$`, r`(x_0-a)(x-a)+(y_0-b)(y-b)=(x_0-a)^2+(y_0-b)^2`],
    ["הנקודה על המעגל, ולכן באגף ימין", r`(x_0-a)(x-a)+(y_0-b)(y-b)=R^2`],
  ),
  "ana.circle/tangency": lines(
    [r`משיק הוא ישר שמרחקו ממרכז המעגל שווה ל-$R$. כותבים את הישר בצורה כללית`, r`mx-y+n=0`],
    [r`המרחק מהראשית`, r`R=\frac{|n|}{\sqrt{m^2+1}}`],
    ["מעלים בריבוע", r`n^2=R^2(1+m^2)`],
  ),
  "ana.parabola/equation": lines(
    [r`נקודה על הפרבולה נמצאת במרחק שווה מהמוקד $\left(\frac p2,0\right)$ ומהמדריך $x=-\frac p2$`, r`\sqrt{\left(x-\frac p2\right)^2+y^2}=x+\frac p2`],
    ["מעלים בריבוע ופותחים סוגריים", r`x^2-px+\frac{p^2}4+y^2=x^2+px+\frac{p^2}4`],
    ["מצמצמים", r`y^2=2px`],
  ),
  "ana.parabola/tangency": lines(
    [r`מציבים את הישר $y=mx+n$ בפרבולה $y^2=2px$`, r`(mx+n)^2=2px`],
    ["מסדרים כמשוואה ריבועית", r`m^2x^2+(2mn-2p)x+n^2=0`],
    ["ישר משיק פוגש את הפרבולה בנקודה אחת, ולכן הדיסקרימיננטה 0", r`(2mn-2p)^2-4m^2n^2=0`],
    ["פותחים סוגריים", r`4p^2-8mnp=0`],
    [r`מחלקים ב-$4p$`, r`p=2mn`],
  ),
  "ana.ellipse/equation": lines(
    [r`סכום המרחקים מהמוקדים $(\pm c,0)$ הוא $2a$`, r`\sqrt{(x+c)^2+y^2}+\sqrt{(x-c)^2+y^2}=2a`],
    ["מעבירים שורש אחד ומעלים בריבוע", r`(x+c)^2+y^2=4a^2-4a\sqrt{(x-c)^2+y^2}+(x-c)^2+y^2`],
    ["מצמצמים ומבודדים את השורש", r`a\sqrt{(x-c)^2+y^2}=a^2-cx`],
    ["מעלים שוב בריבוע ומסדרים", r`(a^2-c^2)x^2+a^2y^2=a^2(a^2-c^2)`],
    [r`מסמנים $b^2=a^2-c^2$ ומחלקים ב-$a^2b^2$`, r`\frac{x^2}{a^2}+\frac{y^2}{b^2}=1`],
  ),
  "space.solids/equilateral": lines(
    ["הגובה חוצה את הבסיס. פיתגורס בחצי המשולש", r`h^2=a^2-\left(\frac a2\right)^2=\frac{3a^2}4`],
    ["מוציאים שורש", r`h=\frac{a\sqrt3}2`],
    ["השטח", r`S=\frac{a\cdot h}2=\frac{a^2\sqrt3}4`],
    [r`מפגש הגבהים הוא גם מפגש התיכונים, ולכן מחלק את הגובה ביחס $2:1$`, r`R=\frac23h=\frac a{\sqrt3},\qquad r=\frac13h=\frac a{2\sqrt3}`],
  ),
  "space.round/cone": lines(
    [r`חרוט נוצר מסיבוב הישר $y=\frac Rhx$ סביב ציר $x$`, r`V=\pi\int_0^h\left(\frac Rhx\right)^2dx`],
    ["מוציאים את הקבועים", r`V=\frac{\pi R^2}{h^2}\int_0^hx^2\,dx=\frac{\pi R^2}{h^2}\cdot\frac{h^3}3`],
    ["מצמצמים: שליש מהגליל", r`V=\frac{\pi R^2h}3`],
    [r`המעטפת הפרושה היא גזרה ברדיוס $\ell$ שהקשת שלה היא היקף הבסיס`, r`M=\pi\ell^2\cdot\frac{2\pi R}{2\pi\ell}=\pi R\ell`],
  ),
  "space.round/sphere": lines(
    [r`כדור נוצר מסיבוב $y=\sqrt{R^2-x^2}$ סביב ציר $x$`, r`V=\pi\int_{-R}^R\left(R^2-x^2\right)dx`],
    ["מחשבים את האינטגרל", r`V=\pi\left[R^2x-\frac{x^3}3\right]_{-R}^R=\pi\left(2R^3-\frac{2R^3}3\right)`],
    ["ולכן", r`V=\frac{4\pi R^3}3`],
    [r`קליפה דקה בעובי $dR$ היא בערך $P\cdot dR$, ולכן שטח הפנים הוא הנגזרת של הנפח`, r`P=\frac{dV}{dR}=4\pi R^2`],
  ),
  "vec.basics/dot": lines(
    [r`משפט הקוסינוסים במשולש שהצלעות שלו $\underline a$, $\underline b$ ו-$\underline a-\underline b$`, r`|\underline a-\underline b|^2=|\underline a|^2+|\underline b|^2-2|\underline a||\underline b|\cos\alpha`],
    ["אותו דבר לפי הרכיבים", r`|\underline a-\underline b|^2=(a_1-b_1)^2+(a_2-b_2)^2+(a_3-b_3)^2`],
    ["פותחים סוגריים", r`|\underline a-\underline b|^2=|\underline a|^2+|\underline b|^2-2(a_1b_1+a_2b_2+a_3b_3)`],
    ["משווים בין השורה הראשונה לאחרונה", r`a_1b_1+a_2b_2+a_3b_3=|\underline a||\underline b|\cos\alpha`],
  ),
  "vec.basics/centroid": lines(
    [r`$M$ הוא אמצע $BC$`, r`\overrightarrow{OM}=\tfrac12\left(\overrightarrow{OB}+\overrightarrow{OC}\right)`],
    [r`מפגש התיכונים מחלק את $AM$ ביחס $2:1$ מהקדקוד`, r`\overrightarrow{OG}=\overrightarrow{OA}+\tfrac23\left(\overrightarrow{OM}-\overrightarrow{OA}\right)=\tfrac13\overrightarrow{OA}+\tfrac23\overrightarrow{OM}`],
    ["מציבים", r`\overrightarrow{OG}=\tfrac13\left(\overrightarrow{OA}+\overrightarrow{OB}+\overrightarrow{OC}\right)`],
  ),
  "vec.planes/point-plane": lines(
    [r`הולכים מהנקודה בכיוון הנורמל $(A,B,C)$ עד המישור`, r`(x,y,z)=(x_0+tA,\ y_0+tB,\ z_0+tC)`],
    ["הנקודה הזאת על המישור", r`Ax_0+By_0+Cz_0+D+t(A^2+B^2+C^2)=0`],
    [r`מבודדים את $t$`, r`t=-\frac{Ax_0+By_0+Cz_0+D}{A^2+B^2+C^2}`],
    [r`המרחק הוא $|t|$ כפול אורך הנורמל`, r`d=|t|\sqrt{A^2+B^2+C^2}=\frac{|Ax_0+By_0+Cz_0+D|}{\sqrt{A^2+B^2+C^2}}`],
  ),
} satisfies Origins as Origins;

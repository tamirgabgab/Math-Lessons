import { formula, method, pitfall, r, theorem, topic } from "./build";

export default [
  ...topic("vec.basics", [
    formula("between", "וקטור בין שתי נקודות", r`\overrightarrow{AB}=(x_B-x_A,\ y_B-y_A,\ z_B-z_A)`),
    formula("length", "אורך וקטור", r`|\underline a|=\sqrt{a_1^2+a_2^2+a_3^2}`, "נורמה, גודל"),
    formula("dot", "מכפלה סקלרית", r`\underline a\cdot\underline b=a_1b_1+a_2b_2+a_3b_3=|\underline a||\underline b|\cos\alpha`),
    formula("angle", "זווית בין וקטורים", r`\cos\alpha=\frac{\underline a\cdot\underline b}{|\underline a||\underline b|}`),
    formula("perpendicular", "תנאי ניצבות", r`\underline a\perp\underline b\iff\underline a\cdot\underline b=0`, "מאונכים"),
    formula("square", "ריבוע של וקטור", r`|\underline a|^2=\underline a\cdot\underline a\qquad |\underline a+\underline b|^2=|\underline a|^2+2\,\underline a\cdot\underline b+|\underline b|^2`),
    formula("division", "נקודה שמחלקת קטע", r`\overrightarrow{AP}=\frac{k}{k+l}\,\overrightarrow{AB}\qquad (AP:PB=k:l)`, "יחס"),
    formula("midpoint", "וקטור לאמצע קטע", r`\overrightarrow{OM}=\frac12\left(\overrightarrow{OA}+\overrightarrow{OB}\right)`, "אמצע, תיכון"),
    formula("centroid", "וקטור למפגש התיכונים", r`\overrightarrow{OG}=\frac13\left(\overrightarrow{OA}+\overrightarrow{OB}+\overrightarrow{OC}\right)`),
    formula("cross", "מכפלה וקטורית", r`\underline a\times\underline b=\begin{vmatrix}\underline i&\underline j&\underline k\\a_1&a_2&a_3\\b_1&b_2&b_3\end{vmatrix}=\begin{pmatrix}a_2b_3-a_3b_2\\a_3b_1-a_1b_3\\a_1b_2-a_2b_1\end{pmatrix}`, "נורמל, דטרמיננטה"),
    formula("cross-area", "שטח לפי מכפלה וקטורית", r`S_{\triangle}=\frac12\left|\underline a\times\underline b\right|`, "שטח משולש, מקבילית"),
    formula("triple", "נפח לפי מכפלה מעורבת", r`V_{\text{box}}=\left|\underline c\cdot(\underline a\times\underline b)\right|\qquad V_{\text{tetra}}=\frac16\left|\underline c\cdot(\underline a\times\underline b)\right|`, "מקבילון, פירמידה"),
    method("decompose", "פירוק לפי שלושה וקטורים", r`
**ביטוי וקטור לפי** $\underline u,\underline v,\underline w$
1. בוחרים מסלול על מקצועות הגוף מתחילת הווקטור לסופו.
2. מחליפים כל קטע בכפולה של אחד משלושת הווקטורים. נגד הכיוון: מינוס.
3. מכנסים איברים דומים.`, "u v w, צירוף לינארי, בסיס"),
    theorem("coplanar", "שוויון של צירופים", r`**משפט.** אם $\underline u,\underline v,\underline w$ אינם באותו מישור ו-$\alpha\underline u+\beta\underline v+\gamma\underline w=\alpha'\underline u+\beta'\underline v+\gamma'\underline w$ אז $\alpha=\alpha'$, $\beta=\beta'$, $\gamma=\gamma'$.`, "השוואת מקדמים, תלות לינארית"),
    method("collinear", "שלוש נקודות על ישר", r`**הנקודות** $A,B,C$ **על ישר אחד** אם ורק אם $\overrightarrow{AB}=t\,\overrightarrow{AC}$ עבור מספר $t$.`, "קווית"),
  ]),
  ...topic("vec.lines", [
    formula("parametric", "הצגה פרמטרית של ישר", r`\underline x=\underline a+t\,\underline u=(x_0,y_0,z_0)+t(u_1,u_2,u_3)`, "כיוון, פרמטר"),
    method("two-lines", "מצב הדדי של שני ישרים", r`
**הישרים** $\underline a+t\underline u$ **ו-**$\underline b+s\underline v$
1. $\underline u$ ו-$\underline v$ פרופורציוניים: הישרים מקבילים או מתלכדים. מציבים נקודה של אחד בשני כדי להכריע.
2. אחרת משווים שיעורים ופותרים לפי $t,s$ מתוך שתי משוואות.
3. בודקים במשוואה השלישית: מתקיימת, הישרים נחתכים. לא מתקיימת, הם מצטלבים.`, "מקבילים, נחתכים, מצטלבים, מתלכדים"),
    formula("angle", "זווית בין ישרים", r`\cos\alpha=\frac{\left|\underline u\cdot\underline v\right|}{|\underline u||\underline v|}`),
    method("point-line", "מרחק נקודה מישר", r`
**מרחק הנקודה** $P$ **מהישר** $\underline a+t\underline u$
1. נקודה כללית על הישר: $Q(t)$.
2. דורשים $\overrightarrow{PQ}\cdot\underline u=0$ ומוצאים את $t$.
3. מציבים ומחשבים את $|\overrightarrow{PQ}|$. הנקודה $Q$ היא רגל האנך.`, "רגל האנך, היטל"),
    formula("point-line-f", "מרחק נקודה מישר לפי מכפלה וקטורית", r`d=\frac{\left|\overrightarrow{AP}\times\underline u\right|}{|\underline u|}`),
    formula("skew", "מרחק בין ישרים מצטלבים", r`d=\frac{\left|\overrightarrow{AB}\cdot(\underline u\times\underline v)\right|}{\left|\underline u\times\underline v\right|}`, "מצטלבים"),
    method("skew-steps", "מרחק בין ישרים מצטלבים בלי נוסחה", r`**דרך נוספת:** בונים מישור שמכיל את הישר האחד ומקביל לשני, ומחשבים מרחק של נקודה על הישר השני מהמישור.`),
  ]),
  ...topic("vec.planes", [
    formula("general", "משוואת מישור", r`Ax+By+Cz+D=0\qquad \underline n=(A,B,C)`, "נורמל, אנך"),
    formula("parametric", "הצגה פרמטרית של מישור", r`\underline x=\underline a+t\,\underline u+s\,\underline v`),
    formula("point-normal", "מישור לפי נקודה ונורמל", r`\underline n\cdot(\underline x-\underline a)=0`),
    formula("intercepts", "מישור לפי חיתוך עם הצירים", r`\frac xa+\frac yb+\frac zc=1`, "צירים"),
    formula("point-plane", "מרחק נקודה ממישור", r`d=\frac{\left|Ax_0+By_0+Cz_0+D\right|}{\sqrt{A^2+B^2+C^2}}`),
    formula("parallel-planes", "מרחק בין מישורים מקבילים", r`d=\frac{\left|D_1-D_2\right|}{\sqrt{A^2+B^2+C^2}}`),
    formula("line-plane-angle", "זווית בין ישר למישור", r`\sin\alpha=\frac{\left|\underline u\cdot\underline n\right|}{|\underline u||\underline n|}`),
    formula("planes-angle", "זווית בין מישורים", r`\cos\alpha=\frac{\left|\underline n_1\cdot\underline n_2\right|}{|\underline n_1||\underline n_2|}`),
    method("three-points", "מישור דרך שלוש נקודות", r`
**מישור דרך** $A,B,C$
1. מחשבים $\underline u=\overrightarrow{AB}$ ו-$\underline v=\overrightarrow{AC}$.
2. מוצאים נורמל: $\underline n=\underline u\times\underline v$, או פותרים $\underline n\cdot\underline u=0$, $\underline n\cdot\underline v=0$.
3. מציבים את $A$ ומוצאים את $D$.
4. בודקים ש-$B$ ו-$C$ מקיימות את המשוואה.`, "נורמל"),
    method("line-plane", "מצב הדדי של ישר ומישור", r`
**ישר** $\underline a+t\underline u$ **ומישור עם נורמל** $\underline n$
- $\underline u\cdot\underline n\ne 0$: נחתכים. מציבים את הישר במשוואת המישור ומוצאים את $t$.
- $\underline u\cdot\underline n=0$ ונקודה של הישר במישור: הישר מוכל במישור.
- $\underline u\cdot\underline n=0$ והנקודה לא במישור: הישר מקביל למישור.
- $\underline u$ ו-$\underline n$ פרופורציוניים: הישר מאונך למישור.`, "מוכל, מקביל, נחתך"),
    method("intersection", "ישר חיתוך של שני מישורים", r`
**ישר החיתוך**
1. פותרים את שתי המשוואות יחד. בוחרים נעלם אחד כפרמטר, למשל $z=t$.
2. מבטאים את $x$ ו-$y$ לפי $t$.
3. בדיקה: כיוון הישר מאונך לשני הנורמלים.`, "חיתוך מישורים"),
    method("foot", "רגל האנך ונקודה משתקפת", r`
**רגל האנך מ-**$P$ **למישור**
1. ישר דרך $P$ בכיוון הנורמל: $\underline p+t\,\underline n$.
2. מציבים במשוואת המישור ומוצאים את $t_0$. רגל האנך: $\underline p+t_0\underline n$.
3. השיקוף של $P$ במישור: $\underline p+2t_0\underline n$.`, "היטל, שיקוף"),
    pitfall("sin-cos", "סינוס או קוסינוס", r`**שים לב:** בזווית בין ישר למישור משתמשים ב-$\sin$, כי הנורמל נותן את הזווית המשלימה ל-$90^\circ$.`),
  ]),
];

import { definition, formula, method, pitfall, r, theorem, topic } from "./build";

export default [
  ...topic("cx.algebra", [
    formula("i", "היחידה המדומה", r`i^2=-1\qquad i^3=-i\qquad i^4=1`, "חזקות של i"),
    formula("product", "כפל", r`(a+bi)(c+di)=(ac-bd)+(ad+bc)i`),
    formula("conjugate", "צמוד", r`z=a+bi\ \Rightarrow\ \overline z=a-bi\qquad z\cdot\overline z=a^2+b^2=|z|^2`, "מספר צמוד"),
    formula("modulus", "ערך מוחלט", r`|z|=\sqrt{a^2+b^2}`, "מודול"),
    formula("division", "חילוק", r`\frac{z_1}{z_2}=\frac{z_1\cdot\overline{z_2}}{|z_2|^2}`, "כפל בצמוד"),
    formula("conjugate-rules", "כללי הצמוד", r`\overline{z_1\pm z_2}=\overline{z_1}\pm\overline{z_2}\qquad \overline{z_1z_2}=\overline{z_1}\cdot\overline{z_2}\qquad \overline{\left(\frac{z_1}{z_2}\right)}=\frac{\overline{z_1}}{\overline{z_2}}`),
    formula("parts", "חלק ממשי וחלק מדומה", r`\operatorname{Re}(z)=\frac{z+\overline z}2\qquad \operatorname{Im}(z)=\frac{z-\overline z}{2i}`),
    theorem("equality", "שוויון מספרים מרוכבים", r`**משפט.** $a+bi=c+di$ (עם $a,b,c,d$ ממשיים) אם ורק אם $a=c$ וגם $b=d$.`, "השוואה"),
    method("solve", "משוואה עם z וצמוד", r`
**משוואה שמופיע בה** $\overline z$ **או** $|z|$
1. מציבים $z=x+yi$ כאשר $x,y$ ממשיים.
2. מפרידים חלק ממשי וחלק מדומה.
3. פותרים שתי משוואות ממשיות.`, "x+yi"),
    method("sqrt", "שורש ריבועי של מספר מרוכב", r`
**מציאת** $\sqrt{a+bi}$
1. מסמנים $(x+yi)^2=a+bi$.
2. משווים: $x^2-y^2=a$ וגם $2xy=b$.
3. נוח להוסיף: $x^2+y^2=\sqrt{a^2+b^2}$.
4. מקבלים שני שורשים נגדיים. בוחרים סימנים לפי הסימן של $b=2xy$.`, "שורש"),
    theorem("real-coefficients", "שורשים צמודים", r`**משפט.** אם $z_0$ הוא שורש של פולינום עם מקדמים **ממשיים**, גם $\overline{z_0}$ הוא שורש.`, "פולינום, צמוד"),
  ]),
  ...topic("cx.polar", [
    formula("polar", "הצגה קוטבית", r`z=r(\cos\theta+i\sin\theta)=r\operatorname{cis}\theta`, "טריגונומטרית, cis"),
    formula("convert", "מעבר בין ההצגות", r`r=\sqrt{a^2+b^2}\qquad \tan\theta=\frac ba\qquad a=r\cos\theta\qquad b=r\sin\theta`, "ארגומנט"),
    formula("product", "כפל וחילוק", r`z_1z_2=r_1r_2\operatorname{cis}(\theta_1+\theta_2)\qquad \frac{z_1}{z_2}=\frac{r_1}{r_2}\operatorname{cis}(\theta_1-\theta_2)`),
    formula("de-moivre", "משפט דה-מואבר", r`z^n=r^n\operatorname{cis}(n\theta)`, "חזקה, מואבר"),
    formula("roots", "שורשים מסדר n", r`z^n=r\operatorname{cis}\theta\ \Rightarrow\ z_k=\sqrt[n]r\operatorname{cis}\left(\frac{\theta+360^{\circ}k}{n}\right)\quad k=0,1,\dots,n-1`, "שורשי יחידה, פתרונות"),
    formula("conjugate", "צמוד והופכי", r`\overline z=r\operatorname{cis}(-\theta)\qquad \frac1z=\frac1r\operatorname{cis}(-\theta)`),
    formula("negative", "מספר נגדי", r`-z=r\operatorname{cis}(\theta+180^{\circ})`),
    theorem("sum-roots", "סכום השורשים", r`**משפט.** עבור $n\ge 2$, סכום כל הפתרונות של $z^n=w$ הוא 0. הפתרונות הם קדקודים של מצולע משוכלל בן $n$ צלעות שמרכזו בראשית.`, "שורשי יחידה, מצולע"),
    formula("polygon-area", "שטח המצולע של השורשים", r`S=\frac{n R^2}{2}\sin\frac{360^{\circ}}{n}\qquad R=\sqrt[n]{r}`, "מצולע משוכלל"),
    method("sequence", "סדרה של מספרים מרוכבים", r`
**סדרה הנדסית של מרוכבים** עם מנה $q=r\operatorname{cis}\theta$
- כל נוסחאות הסדרה נכונות גם כאן.
- $a_n$ ממשי כאשר הזווית הכוללת היא כפולה של $180^\circ$, ומדומה טהור כאשר היא $90^\circ+180^\circ k$.
- לחישוב $S_n$ מחשבים קודם את $q^n$ לפי דה-מואבר.`, "הנדסית, חשבונית"),
    pitfall("quadrant", "הרביע של הזווית", r`**שים לב:** $\tan\theta=\frac ba$ נותן שתי זוויות. קובעים את הזווית לפי הרביע שבו נמצא המספר.`, "ארגומנט, רביע"),
  ]),
  ...topic("cx.locus", [
    formula("circle", "מעגל", r`|z-z_0|=R`, "מרכז, רדיוס"),
    formula("bisector", "אנך אמצעי", r`|z-z_1|=|z-z_2|`, "מרחק שווה"),
    formula("ellipse", "אליפסה", r`|z-z_1|+|z-z_2|=2a\qquad (2a>|z_1-z_2|)`),
    formula("distance", "מרחק בין מספרים", r`d=|z_1-z_2|`),
    formula("rotation", "סיבוב סביב הראשית", r`w=z\cdot\operatorname{cis}\alpha`, "סיבוב, 90"),
    definition("geometry", "משמעות גאומטרית", r`
**במישור גאוס**
- $\overline z$: שיקוף בציר הממשי
- $-z$: שיקוף בראשית
- $iz$: סיבוב ב-$90^\circ$ נגד כיוון השעון
- $z+w$: הקדקוד הרביעי במקבילית שקדקודיה $0,z,w$`, "שיקוף, מקבילית"),
    method("steps", "מקום גאומטרי של z", r`
**מקום גאומטרי**
1. מציבים $z=x+yi$.
2. $|z-(a+bi)|^2=(x-a)^2+(y-b)^2$.
3. "$w$ ממשי": משווים את החלק המדומה לאפס. "$w$ מדומה טהור": משווים את החלק הממשי לאפס.
4. מזהים ישר, מעגל או אליפסה, ומורידים נקודות שמאפסות מכנה.`, "ישר, מעגל"),
    method("triangles", "סוג המשולש", r`**משולש עם קדקוד בראשית** וקדקודים $z_1,z_2$: מחשבים $\frac{z_2}{z_1}=k\operatorname{cis}\alpha$. הזווית בראשית היא $\alpha$, ויחס הצלעות הוא $k$. למשל $\frac{z_2}{z_1}=\pm i$ נותן משולש ישר זווית ושווה שוקיים.`, "ישר זווית, שווה צלעות"),
  ]),
];

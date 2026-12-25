import { definition, formula, method, pitfall, r, theorem, topic } from "./build";

export default [
  ...topic("trig.identities", [
    formula("pythagorean", "הזהות היסודית", r`\sin^2\alpha+\cos^2\alpha=1`, "sin, cos"),
    formula("tan", "הגדרת הטנגנס", r`\tan\alpha=\frac{\sin\alpha}{\cos\alpha}`),
    formula("tan-square", "טנגנס וקוסינוס", r`1+\tan^2\alpha=\frac1{\cos^2\alpha}`),
    formula("sin-sum", "סינוס של סכום והפרש", r`\sin(\alpha\pm\beta)=\sin\alpha\cos\beta\pm\cos\alpha\sin\beta`),
    formula("cos-sum", "קוסינוס של סכום והפרש", r`\cos(\alpha\pm\beta)=\cos\alpha\cos\beta\mp\sin\alpha\sin\beta`),
    formula("tan-sum", "טנגנס של סכום והפרש", r`\tan(\alpha\pm\beta)=\frac{\tan\alpha\pm\tan\beta}{1\mp\tan\alpha\tan\beta}`),
    formula("sin-double", "סינוס של זווית כפולה", r`\sin 2\alpha=2\sin\alpha\cos\alpha`),
    formula("cos-double", "קוסינוס של זווית כפולה", r`\cos 2\alpha=\cos^2\alpha-\sin^2\alpha=2\cos^2\alpha-1=1-2\sin^2\alpha`),
    formula("tan-double", "טנגנס של זווית כפולה", r`\tan 2\alpha=\frac{2\tan\alpha}{1-\tan^2\alpha}`),
    formula("power-reduction", "הורדת חזקה", r`\sin^2\alpha=\frac{1-\cos 2\alpha}{2}\qquad \cos^2\alpha=\frac{1+\cos 2\alpha}{2}`, "חצי זווית, אינטגרל"),
    formula("sin-to-product", "סכום והפרש סינוסים", r`\sin\alpha\pm\sin\beta=2\sin\frac{\alpha\pm\beta}2\cos\frac{\alpha\mp\beta}2`, "סכום למכפלה"),
    formula("cos-plus", "סכום קוסינוסים", r`\cos\alpha+\cos\beta=2\cos\frac{\alpha+\beta}2\cos\frac{\alpha-\beta}2`, "סכום למכפלה"),
    formula("cos-minus", "הפרש קוסינוסים", r`\cos\alpha-\cos\beta=-2\sin\frac{\alpha+\beta}2\sin\frac{\alpha-\beta}2`, "סכום למכפלה"),
    formula("complement", "זווית משלימה ל-90", r`\sin(90^{\circ}-\alpha)=\cos\alpha\qquad \cos(90^{\circ}-\alpha)=\sin\alpha`),
    formula("supplement", "זווית משלימה ל-180", r`\sin(180^{\circ}-\alpha)=\sin\alpha\qquad \cos(180^{\circ}-\alpha)=-\cos\alpha`),
    formula("negative", "זווית שלילית", r`\sin(-\alpha)=-\sin\alpha\qquad \cos(-\alpha)=\cos\alpha\qquad \tan(-\alpha)=-\tan\alpha`, "זוגית, אי זוגית"),
    formula("radians", "מעבר בין מעלות לרדיאנים", r`180^{\circ}=\pi\ \text{rad}\qquad x_{rad}=\frac{\pi}{180}\cdot x^{\circ}`, "רדיאן"),
    formula("values", "ערכים של זוויות מיוחדות", r`\begin{array}{c|ccccc}\alpha&0^{\circ}&30^{\circ}&45^{\circ}&60^{\circ}&90^{\circ}\\\hline \sin\alpha&0&\frac12&\frac{\sqrt2}2&\frac{\sqrt3}2&1\\ \cos\alpha&1&\frac{\sqrt3}2&\frac{\sqrt2}2&\frac12&0\\ \tan\alpha&0&\frac{\sqrt3}3&1&\sqrt3&-\end{array}`, "טבלה, 30, 45, 60"),
    method("prove", "הוכחת זהות", r`
**הוכחת זהות**
1. מתחילים מהאגף המסובך ומגיעים לאגף הפשוט.
2. עוברים ל-$\sin$ ול-$\cos$ ולזווית אחת.
3. עושים מכנה משותף, מפרקים לגורמים ומצמצמים.
4. רושמים מתי הזהות מוגדרת.`),
  ]),
  ...topic("trig.equations", [
    formula("sin", "פתרון כללי לסינוס", r`\sin x=\sin\alpha\ \Rightarrow\ x=\alpha+2\pi k\ \lor\ x=\pi-\alpha+2\pi k`, "משוואה טריגונומטרית"),
    formula("cos", "פתרון כללי לקוסינוס", r`\cos x=\cos\alpha\ \Rightarrow\ x=\pm\alpha+2\pi k`, "משוואה טריגונומטרית"),
    formula("tan", "פתרון כללי לטנגנס", r`\tan x=\tan\alpha\ \Rightarrow\ x=\alpha+\pi k`, "משוואה טריגונומטרית"),
    formula("zeros", "נקודות האפס", r`\sin x=0\Rightarrow x=\pi k\qquad \cos x=0\Rightarrow x=\frac{\pi}{2}+\pi k`),
    formula("ones", "ערכי קיצון", r`\sin x=1\Rightarrow x=\frac{\pi}2+2\pi k\qquad \cos x=1\Rightarrow x=2\pi k`),
    method("domain", "פתרונות בתחום נתון", r`
**פתרונות בתחום**
1. כותבים פתרון כללי עם $k$ שלם.
2. מציבים $k=0,\pm1,\pm2,\dots$ בכל משפחת פתרונות עד שיוצאים מהתחום.
3. בזווית כפולה, למשל $\sin 3x$, מחלקים ב-3 גם את המחזור לפני שמציבים ערכי $k$.`, "תחום, k"),
    method("types", "סוגי משוואות", r`
**איך ניגשים למשוואה**
- פונקציה אחת בחזקה שנייה: הצבה $t=\sin x$ ובדיקה ש-$-1\le t\le 1$
- גם $\sin^2x$ וגם $\cos x$: מחליפים $\sin^2x=1-\cos^2x$
- הומוגנית, $a\sin x=b\cos x$: מחלקים ב-$\cos x$ ומקבלים $\tan x$
- $\sin x=\cos y$: כותבים $\cos y=\sin\left(\frac\pi2-y\right)$
- מכפלה ששווה לאפס: כל גורם לחוד`, "הומוגנית, ריבועית, הצבה"),
    pitfall("divide-cos", "חילוק בקוסינוס", r`**שים לב:** לפני שמחלקים ב-$\cos x$ בודקים אם $\cos x=0$ הוא פתרון. ב-$\sin x\cos x=\cos x$ חילוק מאבד פתרונות.`, "איבוד פתרונות"),
    pitfall("radians", "רדיאנים בחדו״א", r`**שים לב:** בנגזרות ובאינטגרלים הזווית תמיד ברדיאנים. בדוק את מצב המחשבון.`),
  ]),
  ...topic("trig.plane", [
    formula("right", "הגדרות במשולש ישר זווית", r`\sin\alpha=\frac{a}{c}\qquad \cos\alpha=\frac{b}{c}\qquad \tan\alpha=\frac{a}{b}`, "ניצב, יתר"),
    formula("sine-law", "משפט הסינוסים", r`\frac{a}{\sin\alpha}=\frac{b}{\sin\beta}=\frac{c}{\sin\gamma}=2R`, "רדיוס מעגל חוסם"),
    formula("cosine-law", "משפט הקוסינוסים", r`c^2=a^2+b^2-2ab\cos\gamma`),
    formula("cosine-angle", "זווית לפי שלוש צלעות", r`\cos\gamma=\frac{a^2+b^2-c^2}{2ab}`, "משפט הקוסינוסים"),
    formula("area", "שטח משולש לפי שתי צלעות וזווית", r`S=\frac{ab\sin\gamma}{2}`),
    formula("area-angles", "שטח לפי צלע ושלוש הזוויות", r`S=\frac{a^2\sin\beta\sin\gamma}{2\sin\alpha}`),
    formula("area-r", "שטח לפי רדיוס המעגל החוסם", r`S=\frac{abc}{4R}=2R^2\sin\alpha\sin\beta\sin\gamma`),
    formula("area-quad", "שטח מרובע לפי אלכסונים", r`S=\frac{d_1d_2\sin\varphi}{2}`, "זווית בין אלכסונים"),
    formula("median", "אורך תיכון", r`m_c^2=\frac{2a^2+2b^2-c^2}{4}`, "תיכון"),
    formula("chord", "אורך מיתר", r`AB=2R\sin\frac{\alpha}{2}\qquad (\alpha=\sphericalangle AOB)`, "מעגל, זווית מרכזית"),
    method("choose", "סינוסים או קוסינוסים", r`
**איזה משפט לבחור?**
- שתי צלעות והזווית שביניהן, או שלוש צלעות: משפט הקוסינוסים
- צלע והזווית שמולה, ועוד גודל אחד: משפט הסינוסים
- מוזכר רדיוס של מעגל חוסם: משפט הסינוסים עם $2R$
- אין מספיק נתונים במשולש אחד: מסמנים זווית או צלע בנעלם ומחפשים צלע משותפת לשני משולשים`),
    theorem("ambiguous", "שני משולשים אפשריים", r`**שתי צלעות וזווית שמול אחת מהן.** משפט הסינוסים נותן $\sin\beta$, ולזה מתאימות גם $\beta$ וגם $180^\circ-\beta$. בודקים שכל אפשרות משאירה זווית שלישית חיובית.`, "דו משמעות"),
    definition("expression", "שאלות עם פרמטר", r`**כשהתשובה היא ביטוי:** מסמנים צלע אחת ב-$a$ וזווית ב-$\alpha$, ומבטאים בעזרתן כל גודל נוסף. בסוף בודקים את תחום $\alpha$.`),
  ]),
];

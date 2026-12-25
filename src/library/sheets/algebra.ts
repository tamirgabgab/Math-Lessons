import { group, sheet } from "./types";

const r = String.raw;

export default [
  sheet("quadratic", "משוואה ריבועית", ["u5", "calc1"], "נוסחת השורשים, ויאטה, דיסקרימיננטה, פרבולה, טרינום, ריבועית", [
    group("הפתרון", [
      ["המשוואה", r`ax^2+bx+c=0,\quad a\ne0`],
      ["נוסחת השורשים", r`x_{1,2}=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`],
      ["הדיסקרימיננטה", r`\Delta=b^2-4ac`],
    ]),
    group("כמה פתרונות", [
      ["שני פתרונות", r`\Delta>0`],
      ["פתרון אחד", r`\Delta=0,\quad x=-\frac b{2a}`],
      ["אין פתרון ממשי", r`\Delta<0`],
    ]),
    group("ויאטה ופירוק", [
      ["סכום השורשים", r`x_1+x_2=-\frac ba`],
      ["מכפלת השורשים", r`x_1\cdot x_2=\frac ca`],
      ["פירוק לגורמים", r`ax^2+bx+c=a(x-x_1)(x-x_2)`],
    ]),
    group("הפרבולה", [
      ["קדקוד", r`x=-\frac b{2a},\quad y=c-\frac{b^2}{4a}`],
      ["השלמה לריבוע", r`x^2+px=\left(x+\frac p2\right)^2-\frac{p^2}4`],
    ]),
  ]),
  sheet("short-products", "כפל מקוצר", ["u5", "calc1"], "נוסחאות הכפל המקוצר, פירוק לגורמים, הפרש ריבועים, קוביות", [
    group("ריבועים", [
      r`(a+b)^2=a^2+2ab+b^2`,
      r`(a-b)^2=a^2-2ab+b^2`,
      r`a^2-b^2=(a-b)(a+b)`,
      r`(a+b+c)^2=a^2+b^2+c^2+2ab+2ac+2bc`,
    ]),
    group("חזקה שלישית", [
      r`(a+b)^3=a^3+3a^2b+3ab^2+b^3`,
      r`(a-b)^3=a^3-3a^2b+3ab^2-b^3`,
      r`a^3+b^3=(a+b)(a^2-ab+b^2)`,
      r`a^3-b^3=(a-b)(a^2+ab+b^2)`,
    ]),
    group("הבינום של ניוטון", [r`(a+b)^n=\sum_{k=0}^n\binom nk a^{n-k}b^k`]),
  ]),
  sheet("powers", "חוקי חזקות ושורשים", ["u5", "calc1"], "חזקה, שורש, מעריך שלילי, מעריך שבור", [
    group("חזקות", [
      r`a^m\cdot a^n=a^{m+n}`,
      r`\frac{a^m}{a^n}=a^{m-n}`,
      r`\left(a^m\right)^n=a^{mn}`,
      r`(ab)^n=a^nb^n`,
      r`\left(\frac ab\right)^n=\frac{a^n}{b^n}`,
      r`a^0=1\quad(a\ne0)`,
      r`a^{-n}=\frac1{a^n}`,
      r`\left(\frac ab\right)^{-n}=\left(\frac ba\right)^n`,
    ], 2),
    group("שורשים", [
      r`\sqrt[n]{a}=a^{\frac1n}`,
      r`\sqrt[n]{a^m}=a^{\frac mn}`,
      r`\sqrt a\cdot\sqrt b=\sqrt{ab}`,
      r`\frac{\sqrt a}{\sqrt b}=\sqrt{\frac ab}`,
      r`\sqrt{a^2}=|a|`,
      r`\frac1{\sqrt a-\sqrt b}=\frac{\sqrt a+\sqrt b}{a-b}`,
    ], 2),
    group("משוואה מעריכית", [["בסיסים שווים", r`a^x=a^y\iff x=y\quad(a>0,\ a\ne1)`]]),
  ]),
  sheet("logs", "חוקי לוגריתמים", ["u5", "calc1"], "לוג, ln, לן, בסיס, מעבר בסיס, לוגריתם", [
    group("הגדרה", [
      r`\log_ab=x\iff a^x=b`,
      ["תחום", r`a>0,\ a\ne1,\ b>0`],
    ]),
    group("החוקים", [
      r`\log_a(xy)=\log_ax+\log_ay`,
      r`\log_a\frac xy=\log_ax-\log_ay`,
      r`\log_ax^n=n\log_ax`,
      r`\log_{a^n}x=\frac1n\log_ax`,
      ["מעבר בסיס", r`\log_ab=\frac{\log_cb}{\log_ca}`],
      ["היפוך", r`\log_ab=\frac1{\log_ba}`],
    ]),
    group("ערכים וזהויות", [
      r`\log_a1=0`,
      r`\log_aa=1`,
      r`a^{\log_ab}=b`,
      r`\log_aa^x=x`,
      r`\ln x=\log_ex`,
      r`a^x=e^{x\ln a}`,
    ], 2),
  ]),
  sheet("abs", "ערך מוחלט ואי-שוויונות", ["u5", "calc1"], "אי שוויון ריבועי, משולש, ממוצעים, ברנולי", [
    group("ערך מוחלט", [
      r`|x|<a\iff-a<x<a\quad(a>0)`,
      r`|x|>a\iff x<-a\ \lor\ x>a\quad(a>0)`,
      r`|xy|=|x|\cdot|y|`,
      r`\left|\frac xy\right|=\frac{|x|}{|y|}`,
    ]),
    group("אי-שוויון ריבועי, a חיובי ושורשים x₁ קטן מ-x₂", [
      r`ax^2+bx+c>0\iff x<x_1\ \lor\ x>x_2`,
      r`ax^2+bx+c<0\iff x_1<x<x_2`,
    ]),
    group("אי-שוויונות מוכרים", [
      ["אי-שוויון המשולש", r`|x+y|\le|x|+|y|`],
      ["המשולש ההפוך", r`\bigl||x|-|y|\bigr|\le|x-y|`],
      ["הממוצעים", r`\sqrt{ab}\le\frac{a+b}2\quad(a,b\ge0)`],
      ["ברנולי", r`(1+x)^n\ge1+nx\quad(x\ge-1,\ n\in\mathbb N)`],
    ]),
  ]),
  sheet("sequences", "סדרות", ["u5"], "חשבונית, הנדסית, סכום, איבר כללי, הנדסית אינסופית", [
    group("סדרה חשבונית", [
      ["האיבר הכללי", r`a_n=a_1+(n-1)d`],
      ["סכום", r`S_n=\frac{n(a_1+a_n)}2=\frac{n\bigl(2a_1+(n-1)d\bigr)}2`],
      ["איבר אמצעי", r`a_n=\frac{a_{n-1}+a_{n+1}}2`],
    ]),
    group("סדרה הנדסית", [
      ["האיבר הכללי", r`a_n=a_1q^{n-1}`],
      ["סכום", r`S_n=\frac{a_1(q^n-1)}{q-1}\quad(q\ne1)`],
      ["איבר אמצעי", r`a_n^2=a_{n-1}\cdot a_{n+1}`],
      ["סכום אינסופי", r`S=\frac{a_1}{1-q}\quad(|q|<1)`],
    ]),
    group("כל סדרה", [
      r`a_1=S_1`,
      r`a_n=S_n-S_{n-1}\quad(n\ge2)`,
    ]),
    group("סכומים מוכרים", [
      r`1+2+\dots+n=\frac{n(n+1)}2`,
      r`1^2+2^2+\dots+n^2=\frac{n(n+1)(2n+1)}6`,
      r`1^3+2^3+\dots+n^3=\left(\frac{n(n+1)}2\right)^2`,
    ]),
  ]),
  sheet("trig", "זהויות טריגונומטריות", ["u5", "calc1"], "סינוס, קוסינוס, טנגנס, זווית כפולה, סכום זוויות, טריגו", [
    group("בסיס", [
      r`\sin^2x+\cos^2x=1`,
      r`\tan x=\frac{\sin x}{\cos x}`,
      r`1+\tan^2x=\frac1{\cos^2x}`,
      r`1+\cot^2x=\frac1{\sin^2x}`,
    ], 2),
    group("זווית כפולה וחצי זווית", [
      r`\sin2x=2\sin x\cos x`,
      r`\cos2x=\cos^2x-\sin^2x=1-2\sin^2x=2\cos^2x-1`,
      r`\tan2x=\frac{2\tan x}{1-\tan^2x}`,
      r`\sin^2x=\frac{1-\cos2x}2`,
      r`\cos^2x=\frac{1+\cos2x}2`,
    ]),
    group("סכום והפרש של זוויות", [
      r`\sin(x\pm y)=\sin x\cos y\pm\cos x\sin y`,
      r`\cos(x\pm y)=\cos x\cos y\mp\sin x\sin y`,
      r`\tan(x\pm y)=\frac{\tan x\pm\tan y}{1\mp\tan x\tan y}`,
    ]),
    group("מסכום למכפלה", [
      r`\sin x+\sin y=2\sin\frac{x+y}2\cos\frac{x-y}2`,
      r`\sin x-\sin y=2\sin\frac{x-y}2\cos\frac{x+y}2`,
      r`\cos x+\cos y=2\cos\frac{x+y}2\cos\frac{x-y}2`,
      r`\cos x-\cos y=-2\sin\frac{x+y}2\sin\frac{x-y}2`,
    ]),
    group("ממכפלה לסכום", [
      r`\sin x\cos y=\tfrac12\bigl(\sin(x+y)+\sin(x-y)\bigr)`,
      r`\cos x\cos y=\tfrac12\bigl(\cos(x+y)+\cos(x-y)\bigr)`,
      r`\sin x\sin y=\tfrac12\bigl(\cos(x-y)-\cos(x+y)\bigr)`,
    ]),
  ]),
  sheet("trig-values", "ערכים ומשוואות טריגונומטריות", ["u5", "calc1"], "זוויות מיוחדות, 30, 45, 60, רדיאנים, פתרון כללי", [
    group("זוויות מיוחדות", [
      r`\begin{array}{c|ccccc}x&0&\frac\pi6&\frac\pi4&\frac\pi3&\frac\pi2\\[3pt]\hline\sin x&0&\frac12&\frac{\sqrt2}2&\frac{\sqrt3}2&1\\[3pt]\cos x&1&\frac{\sqrt3}2&\frac{\sqrt2}2&\frac12&0\\[3pt]\tan x&0&\frac{\sqrt3}3&1&\sqrt3&-\end{array}`,
      ["רדיאנים", r`180^\circ=\pi`],
    ]),
    group("פתרון כללי, k שלם", [
      r`\sin x=\sin\alpha\iff x=\alpha+2\pi k\ \lor\ x=\pi-\alpha+2\pi k`,
      r`\cos x=\cos\alpha\iff x=\pm\alpha+2\pi k`,
      r`\tan x=\tan\alpha\iff x=\alpha+\pi k`,
    ]),
    group("מעברים", [
      r`\sin(-x)=-\sin x`,
      r`\cos(-x)=\cos x`,
      r`\sin(\pi-x)=\sin x`,
      r`\cos(\pi-x)=-\cos x`,
      r`\sin\left(\tfrac\pi2-x\right)=\cos x`,
      r`\cos\left(\tfrac\pi2-x\right)=\sin x`,
    ], 2),
  ]),
  sheet("triangle", "משולש ומעגל", ["u5"], "משפט הסינוסים, משפט הקוסינוסים, שטח משולש, פיתגורס, גזרה", [
    group("משולש", [
      ["פיתגורס", r`a^2+b^2=c^2\quad(\gamma=90^\circ)`],
      ["משפט הסינוסים", r`\frac a{\sin\alpha}=\frac b{\sin\beta}=\frac c{\sin\gamma}=2R`],
      ["משפט הקוסינוסים", r`c^2=a^2+b^2-2ab\cos\gamma`],
      ["שטח", r`S=\frac{a\cdot h_a}2=\frac{ab\sin\gamma}2`],
      ["רדיוס המעגל החסום", r`r=\frac{2S}{a+b+c}`],
    ]),
    group("מעגל וגזרה, הזווית ברדיאנים", [
      ["היקף ושטח", r`P=2\pi R,\quad S=\pi R^2`],
      ["אורך קשת", r`\ell=R\theta`],
      ["שטח גזרה", r`S=\frac{R^2\theta}2`],
      ["מיתר", r`a=2R\sin\frac\theta2`],
    ]),
  ]),
  sheet("analytic", "גאומטריה אנליטית", ["u5"], "ישר, שיפוע, מרחק, מעגל, פרבולה, אליפסה, אנליטית", [
    group("נקודות וישרים", [
      ["מרחק", r`d=\sqrt{(x_2-x_1)^2+(y_2-y_1)^2}`],
      ["אמצע קטע", r`\left(\frac{x_1+x_2}2,\ \frac{y_1+y_2}2\right)`],
      ["שיפוע", r`m=\frac{y_2-y_1}{x_2-x_1}`],
      ["ישר לפי נקודה ושיפוע", r`y-y_1=m(x-x_1)`],
      ["מקבילים", r`m_1=m_2`],
      ["מאונכים", r`m_1\cdot m_2=-1`],
      ["מרחק נקודה מישר", r`d=\frac{|Ax_0+By_0+C|}{\sqrt{A^2+B^2}}`],
    ]),
    group("מעגל", [
      ["המשוואה", r`(x-a)^2+(y-b)^2=R^2`],
      ["משיק למעגל", r`(x_0-a)(x-a)+(y_0-b)(y-b)=R^2`],
    ]),
    group("פרבולה ואליפסה", [
      ["פרבולה", r`y^2=2px`],
      ["מוקד ומדריך", r`F\left(\tfrac p2,0\right),\quad x=-\tfrac p2`],
      ["משיק לפרבולה", r`yy_0=p(x+x_0)`],
      ["אליפסה", r`\frac{x^2}{a^2}+\frac{y^2}{b^2}=1`],
      ["מוקדי האליפסה", r`F(\pm c,0),\quad c^2=a^2-b^2\quad(a>b)`],
      ["משיק לאליפסה", r`\frac{xx_0}{a^2}+\frac{yy_0}{b^2}=1`],
    ]),
  ]),
  sheet("complex", "מספרים מרוכבים", ["u5", "al"], "מרוכבים, דה מואבר, הצגה קוטבית, צמוד, שורשי יחידה", [
    group("צורה אלגברית", [
      ["הגדרה", r`z=a+bi,\quad i^2=-1`],
      ["צמוד", r`\overline z=a-bi`],
      ["ערך מוחלט", r`|z|=\sqrt{a^2+b^2},\quad z\overline z=|z|^2`],
      ["חילוק", r`\frac{z_1}{z_2}=\frac{z_1\overline{z_2}}{|z_2|^2}`],
    ]),
    group("צורה קוטבית", [
      ["הצגה", r`z=r(\cos\theta+i\sin\theta)=re^{i\theta}`],
      ["כפל", r`z_1z_2=r_1r_2\,e^{i(\theta_1+\theta_2)}`],
      ["דה מואבר", r`z^n=r^n(\cos n\theta+i\sin n\theta)`],
      ["שורשים", r`w_k=\sqrt[n]r\,e^{i\frac{\theta+2\pi k}n},\quad k=0,\dots,n-1`],
    ]),
  ]),
];

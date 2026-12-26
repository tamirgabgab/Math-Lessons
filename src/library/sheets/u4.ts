import { group, sheet } from "./types";

const r = String.raw;

/** 4 units: what is on the official formula sheet of 471 and 472, and a few lines that make it easier to use. */
export default [
  sheet("four-algebra", "אלגברה, חזקות ולוגריתמים (4 יח״ל)", ["u4"], "כפל מקוצר, נוסחת השורשים, חזקה, שורש, לוג, ln", [
    group("כפל מקוצר ומשוואה ריבועית", [
      r`(a\pm b)^2=a^2\pm 2ab+b^2`,
      r`a^2-b^2=(a-b)(a+b)`,
      r`x_{1,2}=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`,
      ["קדקוד הפרבולה", r`x=-\frac{b}{2a}`],
    ]),
    group("חזקות", [
      r`a^m\cdot a^n=a^{m+n}`, r`\frac{a^m}{a^n}=a^{m-n}`,
      r`\left(a^m\right)^n=a^{mn}`, r`(ab)^n=a^nb^n`,
      r`a^{-n}=\frac{1}{a^n}`, r`a^{\frac mn}=\sqrt[n]{a^m}`,
    ], 2),
    group("לוגריתמים", [
      ["הגדרה", r`\log_ab=c\iff a^c=b`],
      ["מכפלה", r`\log_a(xy)=\log_ax+\log_ay`],
      ["מנה", r`\log_a\frac xy=\log_ax-\log_ay`],
      ["חזקה", r`\log_ax^n=n\log_ax`],
      ["בסיס e", r`\ln e^x=x\qquad e^{\ln x}=x`],
    ]),
  ]),
  sheet("four-sequences", "סדרות, גדילה ודעיכה (4 יח״ל)", ["u4"], "חשבונית, הנדסית, סכום, מחצית חיים, אחוזים", [
    group("סדרה חשבונית", [
      ["איבר כללי", r`a_n=a_1+(n-1)d`],
      ["סכום", r`S_n=\frac{n\left(2a_1+(n-1)d\right)}{2}`],
      ["לפי האיבר האחרון", r`S_n=\frac{n(a_1+a_n)}{2}`],
    ]),
    group("סדרה הנדסית", [
      ["איבר כללי", r`a_n=a_1q^{n-1}`],
      ["סכום", r`S_n=\frac{a_1\left(q^n-1\right)}{q-1}`],
      ["סכום אינסופי", r`S=\frac{a_1}{1-q}\quad(-1<q<1)`],
    ]),
    group("כל סדרה", [
      ["איבר לפי הסכום", r`a_n=S_n-S_{n-1}\quad(n\ge 2)`],
    ]),
    group("גדילה ודעיכה", [
      ["הכמות אחרי זמן t", r`f(t)=f(0)\cdot q^t`],
      ["גדילה ב-p אחוזים", r`q=1+\frac{p}{100}`],
      ["דעיכה ב-p אחוזים", r`q=1-\frac{p}{100}`],
      ["זמן מחצית חיים", r`q^T=\frac12`],
      ["זמן הכפלה", r`q^T=2`],
    ]),
  ]),
  sheet("four-analytic", "גאומטריה אנליטית (4 יח״ל)", ["u4"], "ישר, שיפוע, מרחק, אמצע קטע, מעגל", [
    group("נקודות וישרים", [
      ["שיפוע", r`m=\frac{y_2-y_1}{x_2-x_1}`],
      ["משוואת ישר", r`y-y_1=m(x-x_1)`],
      ["אמצע קטע", r`\left(\frac{x_1+x_2}{2},\ \frac{y_1+y_2}{2}\right)`],
      ["מרחק", r`d=\sqrt{(x_2-x_1)^2+(y_2-y_1)^2}`],
      ["ישרים מאונכים", r`m_1\cdot m_2=-1`],
      ["זווית עם ציר x", r`\tan\alpha=|m|`],
    ]),
    group("מעגל", [
      ["מרכז (a, b) ורדיוס R", r`(x-a)^2+(y-b)^2=R^2`],
      ["משיק", r`m_{t}\cdot m_{R}=-1`],
    ]),
  ]),
  sheet("four-plane", "משולשים, מרובעים ומעגל (4 יח״ל)", ["u4"], "משפט הסינוסים, שטח משולש, פיתגורס, טרפז, מקבילית, סינוס, קוסינוס", [
    group("משולש ישר זווית", [
      ["פיתגורס", r`a^2+b^2=c^2`],
      ["סינוס", r`\sin\alpha=\frac{a}{c}`],
      ["קוסינוס", r`\cos\alpha=\frac{b}{c}`],
      ["טנגנס", r`\tan\alpha=\frac{a}{b}`],
    ]),
    group("זהויות", [
      r`\sin(90^{\circ}-\alpha)=\cos\alpha`, r`\cos(90^{\circ}-\alpha)=\sin\alpha`,
      r`\sin(180^{\circ}-\alpha)=\sin\alpha`, r`\cos(180^{\circ}-\alpha)=-\cos\alpha`,
    ]),
    group("כל משולש", [
      ["משפט הסינוסים", r`\frac{a}{\sin\alpha}=\frac{b}{\sin\beta}=\frac{c}{\sin\gamma}=2R`],
      ["שטח", r`S=\frac{a\cdot h_a}{2}=\frac{bc\sin\alpha}{2}`],
    ]),
    group("מרובעים ומעגל", [
      ["שטח מקבילית", r`S=a\cdot h_a=ab\sin\alpha`],
      ["שטח טרפז", r`S=\frac{(a+b)h}{2}`],
      ["שטח לפי אלכסונים מאונכים", r`S=\frac{d_1d_2}{2}`],
      ["היקף מעגל", r`P=2\pi R`],
      ["שטח עיגול", r`S=\pi R^2`],
    ]),
  ]),
  sheet("four-vectors", "וקטורים וגופים (4 יח״ל)", ["u4"], "מכפלה סקלרית, אורך, זווית, נפח, מנסרה, פירמידה", [
    group("וקטורים", [
      ["וקטור בין נקודות", r`\overrightarrow{AB}=(x_B-x_A,\ y_B-y_A,\ z_B-z_A)`],
      ["אורך", r`|\underline a|=\sqrt{a_1^2+a_2^2+a_3^2}`],
      ["מכפלה סקלרית", r`\underline a\cdot\underline b=a_1b_1+a_2b_2+a_3b_3`],
      ["לפי הזווית", r`\underline a\cdot\underline b=|\underline a||\underline b|\cos\alpha`],
      ["זווית", r`\cos\alpha=\frac{\underline a\cdot\underline b}{|\underline a||\underline b|}`],
      ["מאונכים", r`\underline a\cdot\underline b=0`],
    ]),
    group("גופים", [
      ["נפח מנסרה ישרה", r`V=S_B\cdot h`],
      ["מעטפת של מנסרה ישרה", r`M=P_B\cdot h`],
      ["נפח פירמידה", r`V=\frac{S_B\cdot h}{3}`],
    ]),
  ]),
  sheet("four-derivatives", "נגזרות (4 יח״ל)", ["u4"], "כללי גזירה, מכפלה, מנה, שורש, פונקציה מורכבת, משיק, אסימפטוטה", [
    group("נגזרות", [
      r`\left(x^n\right)'=nx^{n-1}`, r`\left(\frac{1}{x}\right)'=-\frac{1}{x^2}`,
      r`\left(\sqrt x\right)'=\frac{1}{2\sqrt x}`, r`\left(e^x\right)'=e^x`,
      r`(\ln x)'=\frac1x`,
    ], 2),
    group("פונקציה מורכבת", [
      r`\left(f^n\right)'=nf^{n-1}\cdot f'`, r`\left(\sqrt f\right)'=\frac{f'}{2\sqrt f}`,
      r`\left(e^f\right)'=f'\cdot e^f`, r`(\ln f)'=\frac{f'}{f}`,
    ], 2),
    group("כללים", [
      ["מכפלה", r`(f\cdot g)'=f'g+fg'`],
      ["מנה", r`\left(\frac fg\right)'=\frac{f'g-fg'}{g^2}`],
      ["משיק בנקודה", r`y-f(x_0)=f'(x_0)(x-x_0)`],
    ]),
    group("אסימפטוטות של פונקציה רציונלית", [
      ["אנכית", r`x=a`],
      ["אופקית, דרגות שוות", r`y=\frac{a_n}{b_n}`],
      ["אופקית, דרגת המכנה גדולה", r`y=0`],
    ]),
  ]),
  sheet("four-integrals", "אינטגרלים ושטחים (4 יח״ל)", ["u4"], "פונקציה קדומה, שטח בין גרפים, אינטגרל מסוים", [
    group("אינטגרלים", [
      r`\int x^n\,dx=\frac{x^{n+1}}{n+1}+C`,
      r`\int(ax+b)^n\,dx=\frac{(ax+b)^{n+1}}{a(n+1)}+C`,
      r`\int\frac{c}{(ax+b)^2}\,dx=-\frac{c}{a(ax+b)}+C`,
      r`\int e^{ax+b}\,dx=\frac1ae^{ax+b}+C`,
      r`\int\frac{1}{x}\,dx=\ln|x|+C`,
      r`\int\frac{1}{ax+b}\,dx=\frac1a\ln|ax+b|+C`,
    ]),
    group("אינטגרל מסוים", [
      ["ערך האינטגרל", r`\int_a^bf(x)\,dx=F(b)-F(a)`],
      ["שטח בין גרפים", r`S=\int_a^b\left(f(x)-g(x)\right)dx`],
      ["לפי הנגזרת", r`\int_a^bf'(x)\,dx=f(b)-f(a)`],
    ]),
  ]),
  sheet("four-statistics", "סטטיסטיקה והסתברות (4 יח״ל)", ["u4"], "ממוצע, סטיית תקן, ציון תקן, נורמלית, מתאם, רגרסיה, מותנית, בדיקת השערות", [
    group("הסתברות", [
      ["משלים", r`P(\overline A)=1-P(A)`],
      ["מותנית", r`P(A\mid B)=\frac{P(A\cap B)}{P(B)}`],
      ["בלתי תלויים", r`P(A\cap B)=P(A)\cdot P(B)`],
      ["איחוד", r`P(A\cup B)=P(A)+P(B)-P(A\cap B)`],
    ]),
    group("ממוצע וסטיית תקן", [
      ["ממוצע", r`\overline x=\frac{x_1+x_2+\dots+x_N}{N}`],
      ["סטיית תקן", r`S=\sqrt{\frac{(x_1-\overline x)^2+\dots+(x_N-\overline x)^2}{N}}`],
    ]),
    group("מתאם ורגרסיה", [
      r`r=\frac{(x_1-\overline x)(y_1-\overline y)+\dots+(x_N-\overline x)(y_N-\overline y)}{N\cdot S_x\cdot S_y}`,
      ["שיפוע", r`m=r\cdot\frac{S_y}{S_x}`],
      ["קו הרגרסיה", r`y-\overline y=m(x-\overline x)`],
    ]),
    group("התפלגות נורמלית", [
      ["ציון תקן", r`z=\frac{x-\overline x}{S}`],
      ["מימין", r`P(z>z_0)=1-P(z<z_0)`],
      ["סימטריה", r`P(z>z_0)=P(z<-z_0)`],
      ["בין שני ערכים", r`P(z_1<z<z_2)=P(z<z_2)-P(z<z_1)`],
    ]),
    group("בדיקת השערות", [
      ["ציון התקן של ממוצע המדגם", r`z=\frac{\overline x-\mu_0}{\sigma/\sqrt n}`],
    ]),
  ]),
];

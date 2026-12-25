import { group, sheet } from "./types";

const r = String.raw;

export default [
  sheet("derivatives", "נגזרות ידועות", ["u5", "calc1", "calc2", "ode"], "כללי גזירה, כלל השרשרת, מכפלה, מנה, נגזרת", [
    group("כללים", [
      ["כפל בקבוע", r`(c\cdot f)'=c\cdot f'`],
      ["סכום", r`(f\pm g)'=f'\pm g'`],
      ["מכפלה", r`(f\cdot g)'=f'g+fg'`],
      ["מנה", r`\left(\frac fg\right)'=\frac{f'g-fg'}{g^2}`],
      ["שרשרת", r`\bigl(f(g(x))\bigr)'=f'(g(x))\cdot g'(x)`],
      ["פונקציה הפוכה", r`\left(f^{-1}\right)'(y)=\frac1{f'(x)},\quad y=f(x)`],
    ]),
    group("חזקות, מעריכית ולוגריתם", [
      r`\left(x^n\right)'=nx^{n-1}`,
      r`\left(\sqrt x\right)'=\frac1{2\sqrt x}`,
      r`\left(\frac1x\right)'=-\frac1{x^2}`,
      r`\left(e^x\right)'=e^x`,
      r`\left(a^x\right)'=a^x\ln a`,
      r`\left(\ln x\right)'=\frac1x`,
      r`\left(\log_ax\right)'=\frac1{x\ln a}`,
    ], 2),
    group("טריגונומטריות", [
      r`\left(\sin x\right)'=\cos x`,
      r`\left(\cos x\right)'=-\sin x`,
      r`\left(\tan x\right)'=\frac1{\cos^2x}`,
      r`\left(\cot x\right)'=-\frac1{\sin^2x}`,
    ], 2),
    group("טריגונומטריות הפוכות", [
      r`\left(\arcsin x\right)'=\frac1{\sqrt{1-x^2}}`,
      r`\left(\arccos x\right)'=-\frac1{\sqrt{1-x^2}}`,
      r`\left(\arctan x\right)'=\frac1{1+x^2}`,
    ], 2),
  ]),
  sheet("integrals", "אינטגרלים ידועים", ["u5", "calc1", "calc2", "ode"], "אינטגרל מיידי, פונקציה קדומה, טבלת אינטגרלים", [
    group("חזקות, מעריכית ולוגריתם", [
      r`\int x^n\,dx=\frac{x^{n+1}}{n+1}+C\quad(n\ne-1)`,
      r`\int\frac1x\,dx=\ln|x|+C`,
      r`\int e^x\,dx=e^x+C`,
      r`\int a^x\,dx=\frac{a^x}{\ln a}+C`,
      r`\int\ln x\,dx=x\ln x-x+C`,
    ]),
    group("טריגונומטריים", [
      r`\int\sin x\,dx=-\cos x+C`,
      r`\int\cos x\,dx=\sin x+C`,
      r`\int\tan x\,dx=-\ln|\cos x|+C`,
      r`\int\frac1{\cos^2x}\,dx=\tan x+C`,
      r`\int\frac1{\sin^2x}\,dx=-\cot x+C`,
    ]),
    group("שברים ושורשים, a חיובי", [
      r`\int\frac1{x^2+a^2}\,dx=\frac1a\arctan\frac xa+C`,
      r`\int\frac1{x^2-a^2}\,dx=\frac1{2a}\ln\left|\frac{x-a}{x+a}\right|+C`,
      r`\int\frac1{\sqrt{a^2-x^2}}\,dx=\arcsin\frac xa+C`,
      r`\int\frac1{\sqrt{x^2+a^2}}\,dx=\ln\left(x+\sqrt{x^2+a^2}\right)+C`,
      r`\int\frac1{\sqrt{x^2-a^2}}\,dx=\ln\left|x+\sqrt{x^2-a^2}\right|+C`,
    ]),
    group("פנימית לינארית ונגזרת פנימית", [
      r`\int f(ax+b)\,dx=\frac1aF(ax+b)+C`,
      r`\int\frac{f'(x)}{f(x)}\,dx=\ln|f(x)|+C`,
      r`\int f'(x)e^{f(x)}\,dx=e^{f(x)}+C`,
    ]),
  ]),
  sheet("integration", "שיטות אינטגרציה ושימושים", ["u5", "calc1", "calc2", "ode"], "חלקים, הצבה, שטח, נפח, אורך קשת, ניוטון לייבניץ, המשפט היסודי", [
    group("שיטות", [
      ["בחלקים", r`\int u\,v'\,dx=uv-\int u'v\,dx`],
      ["הצבה", r`\int f(g(x))g'(x)\,dx=\int f(t)\,dt,\quad t=g(x)`],
      ["ניוטון-לייבניץ", r`\int_a^bf(x)\,dx=F(b)-F(a)`],
      ["המשפט היסודי", r`\left(\int_a^xf(t)\,dt\right)'=f(x)`],
    ]),
    group("הצבות לשורש", [
      [r`עבור $\sqrt{a^2-x^2}$`, r`x=a\sin t`],
      [r`עבור $\sqrt{a^2+x^2}$`, r`x=a\tan t`],
      [r`עבור $\sqrt{x^2-a^2}$`, r`x=\frac a{\cos t}`],
      ["האוניברסלית", r`t=\tan\frac x2,\quad dx=\frac{2\,dt}{1+t^2}`],
      ["ואז", r`\sin x=\frac{2t}{1+t^2},\quad\cos x=\frac{1-t^2}{1+t^2}`],
    ]),
    group("שימושים", [
      ["שטח בין גרפים", r`S=\int_a^b|f(x)-g(x)|\,dx`],
      ["נפח סביב ציר x", r`V=\pi\int_a^bf^2(x)\,dx`],
      ["נפח סביב ציר y", r`V=2\pi\int_a^bx\,|f(x)|\,dx\quad(0\le a)`],
      ["אורך עקומה", r`L=\int_a^b\sqrt{1+\left(f'(x)\right)^2}\,dx`],
    ]),
  ]),
  sheet("limits", "גבולות ידועים", ["calc1"], "גבול, לופיטל, סינוס, המספר e, סדר גודל", [
    group("בנקודה 0", [
      r`\lim_{x\to0}\frac{\sin x}x=1`,
      r`\lim_{x\to0}\frac{\tan x}x=1`,
      r`\lim_{x\to0}\frac{1-\cos x}{x^2}=\frac12`,
      r`\lim_{x\to0}\frac{e^x-1}x=1`,
      r`\lim_{x\to0}\frac{\ln(1+x)}x=1`,
      r`\lim_{x\to0}\frac{(1+x)^a-1}x=a`,
      r`\lim_{x\to0}(1+x)^{\frac1x}=e`,
      r`\lim_{x\to0^+}x\ln x=0`,
    ], 2),
    group("באינסוף", [
      r`\lim_{x\to\infty}\left(1+\frac ax\right)^x=e^a`,
      r`\lim_{x\to\infty}\frac{\ln x}{x^a}=0\quad(a>0)`,
      r`\lim_{x\to\infty}\frac{x^a}{e^x}=0`,
      r`\lim_{x\to\infty}\arctan x=\frac\pi2`,
    ], 2),
    group("סדרות", [
      r`\lim_{n\to\infty}\sqrt[n]n=1`,
      r`\lim_{n\to\infty}\sqrt[n]a=1\quad(a>0)`,
      r`\lim_{n\to\infty}q^n=0\quad(|q|<1)`,
      r`\lim_{n\to\infty}\frac{a^n}{n!}=0`,
      ["סדרי גודל", r`\ln n\ll n^a\ll b^n\ll n!\ll n^n\quad(a>0,\ b>1)`],
    ], 2),
    group("לופיטל", [
      ["בצורה 0/0 או ∞/∞", r`\lim\frac{f(x)}{g(x)}=\lim\frac{f'(x)}{g'(x)}`],
    ]),
  ]),
  sheet("taylor", "טורי טיילור", ["calc1", "calc2"], "מקלורן, פיתוח, שארית לגרנז, טור חזקות", [
    group("הנוסחה", [
      ["פולינום טיילור", r`P_n(x)=\sum_{k=0}^n\frac{f^{(k)}(a)}{k!}(x-a)^k`],
      ["שארית לגרנז'", r`R_n(x)=\frac{f^{(n+1)}(c)}{(n+1)!}(x-a)^{n+1}`],
    ]),
    group("טורי מקלורן", [
      r`e^x=\sum_{n=0}^\infty\frac{x^n}{n!}=1+x+\frac{x^2}2+\frac{x^3}6+\cdots`,
      r`\sin x=\sum_{n=0}^\infty\frac{(-1)^nx^{2n+1}}{(2n+1)!}=x-\frac{x^3}6+\frac{x^5}{120}-\cdots`,
      r`\cos x=\sum_{n=0}^\infty\frac{(-1)^nx^{2n}}{(2n)!}=1-\frac{x^2}2+\frac{x^4}{24}-\cdots`,
      r`\frac1{1-x}=\sum_{n=0}^\infty x^n\quad(|x|<1)`,
      r`\ln(1+x)=\sum_{n=1}^\infty\frac{(-1)^{n+1}x^n}n\quad(-1<x\le1)`,
      r`\arctan x=\sum_{n=0}^\infty\frac{(-1)^nx^{2n+1}}{2n+1}\quad(|x|\le1)`,
      r`(1+x)^a=1+ax+\frac{a(a-1)}2x^2+\cdots\quad(|x|<1)`,
    ]),
  ]),
  sheet("series", "מבחני התכנסות לטורים", ["calc1", "calc2"], "טור, מנה, שורש, השוואה, לייבניץ, דלמבר, קושי, הנדסי", [
    group("טורים מוכרים", [
      ["הנדסי", r`\sum_{n=0}^\infty q^n=\frac1{1-q}\iff|q|<1`],
      ["טור p", r`\sum_{n=1}^\infty\frac1{n^p}<\infty\iff p>1`],
      ["עם לוגריתם", r`\sum_{n=2}^\infty\frac1{n\ln^pn}<\infty\iff p>1`],
    ]),
    group("מבחנים", [
      ["תנאי הכרחי", r`\sum a_n<\infty\ \Rightarrow\ a_n\to0`],
      ["מנה", r`L=\lim\left|\frac{a_{n+1}}{a_n}\right|`],
      ["שורש", r`L=\lim\sqrt[n]{|a_n|}`],
      ["במנה ובשורש, מתכנס בהחלט", r`L<1`],
      ["במנה ובשורש, מתבדר", r`L>1`],
      ["השוואה גבולית לחיוביים, שני הטורים מתנהגים אותו דבר", r`0<\lim\frac{a_n}{b_n}<\infty`],
      ["לייבניץ", r`a_n\searrow0\ \Rightarrow\ \sum(-1)^na_n<\infty`],
      ["אינטגרל, f יורדת וחיובית", r`\sum_{n=1}^\infty f(n)<\infty\iff\int_1^\infty f(x)\,dx<\infty`],
    ]),
    group("שגיאה בטור לייבניץ", [r`|S-S_n|\le a_{n+1}`]),
  ]),
  sheet("function", "חקירת פונקציה", ["u5", "calc1"], "אסימפטוטה, קיצון, פיתול, משיק, קעירות, לגרנז", [
    group("משיק ונורמל", [
      ["נגזרת לפי ההגדרה", r`f'(a)=\lim_{h\to0}\frac{f(a+h)-f(a)}h`],
      ["משיק", r`y-f(a)=f'(a)(x-a)`],
      ["שיפוע הנורמל", r`m=-\frac1{f'(a)}`],
    ]),
    group("קיצון ופיתול", [
      ["מינימום", r`f'(a)=0,\quad f''(a)>0`],
      ["מקסימום", r`f'(a)=0,\quad f''(a)<0`],
      ["קעורה כלפי מעלה", r`f''(x)>0`],
      ["קעורה כלפי מטה", r`f''(x)<0`],
    ]),
    group("אסימפטוטות", [
      ["אנכית", r`\lim_{x\to a^\pm}f(x)=\pm\infty`],
      ["אופקית", r`\lim_{x\to\pm\infty}f(x)=b`],
      ["משופעת", r`m=\lim_{x\to\infty}\frac{f(x)}x,\quad n=\lim_{x\to\infty}\bigl(f(x)-mx\bigr)`],
    ]),
    group("משפט לגרנז'", [r`f'(c)=\frac{f(b)-f(a)}{b-a},\quad a<c<b`]),
  ]),
];

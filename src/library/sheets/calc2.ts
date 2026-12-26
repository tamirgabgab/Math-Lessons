import { group, sheet } from "./types";

const r = String.raw;

export default [
  sheet("partials", "נגזרות חלקיות וגרדיאנט", ["calc2"], "נגזרת חלקית, מישור משיק, נגזרת כיוונית, כלל השרשרת, דיפרנציאל, פונקציה סתומה", [
    group("נגזרות חלקיות", [
      ["לפי ההגדרה", r`f_x(a,b)=\lim_{h\to0}\frac{f(a+h,b)-f(a,b)}h`],
      ["כשהנגזרות רציפות", r`f_{xy}=f_{yx}`],
      ["דיפרנציאל", r`df=f_x\,dx+f_y\,dy`],
    ]),
    group("כלל השרשרת", [
      ["משתנה אחד", r`\frac{df}{dt}=f_xx'(t)+f_yy'(t)`],
      ["שני משתנים", r`f_u=f_xx_u+f_yy_u,\quad f_v=f_xx_v+f_yy_v`],
      ["פונקציה סתומה", r`F(x,y)=0\ \Rightarrow\ y'=-\frac{F_x}{F_y}`],
    ]),
    group("גרדיאנט", [
      r`\nabla f=(f_x,\ f_y)`,
      ["נגזרת כיוונית, עם וקטור יחידה", r`D_{\underline u}f=\nabla f\cdot\underline u`],
      ["הגדולה ביותר, בכיוון הגרדיאנט", r`\max D_{\underline u}f=|\nabla f|`],
      ["מאונך לקו הגובה", r`\nabla f\perp\{f=c\}`],
    ]),
    group("מישור משיק", [
      ["לגרף", r`z=f(a,b)+f_x\cdot(x-a)+f_y\cdot(y-b)`],
      ["למשטח רמה", r`\nabla F(P)\cdot(X-P)=0`],
    ]),
  ]),
  sheet("extrema2", "קיצון וכופלי לגרנז'", ["calc2"], "הסיאן, אוכף, נקודה קריטית, אילוץ, Lagrange", [
    group("קיצון מקומי", [
      ["נקודה קריטית", r`f_x=0,\quad f_y=0`],
      ["הדטרמיננטה", r`D=f_{xx}f_{yy}-f_{xy}^2`],
      ["מינימום", r`D>0,\quad f_{xx}>0`],
      ["מקסימום", r`D>0,\quad f_{xx}<0`],
      ["אוכף", r`D<0`],
      ["לא מכריע", r`D=0`],
    ]),
    group("כופלי לגרנז'", [
      ["תחת אילוץ", r`\nabla f=\lambda\nabla g,\quad g(x,y)=c`],
      ["בלי למדא", r`f_xg_y=f_yg_x`],
      ["חשודה נוספת על האילוץ", r`\nabla g=0`],
      ["שני אילוצים", r`\nabla f=\lambda\nabla g+\mu\nabla h`],
    ]),
    group("טיילור מסדר שני, בנקודה קריטית", [
      r`\Delta f\approx\tfrac12\left(f_{xx}h^2+2f_{xy}hk+f_{yy}k^2\right)`,
    ]),
  ]),
  sheet("multiple", "אינטגרל כפול ומשולש", ["calc2"], "קוטביות, גליליות, כדוריות, יעקוביאן, פוביני, נפח, החלפת סדר", [
    group("אינטגרל כפול", [
      ["גבולות מספריים ל-x", r`\int_a^b\int_{g_1(x)}^{g_2(x)}f\,dy\,dx`],
      ["גבולות מספריים ל-y", r`\int_c^d\int_{h_1(y)}^{h_2(y)}f\,dx\,dy`],
      ["מכפלה על מלבן", r`\int_a^bg(x)\,dx\cdot\int_c^dh(y)\,dy`],
      ["שטח", r`S(D)=\iint_D1\,dA`],
    ]),
    group("קוטביות", [
      r`x=r\cos\theta,\quad y=r\sin\theta`,
      r`x^2+y^2=r^2,\quad dA=r\,dr\,d\theta`,
      ["עיגול שעובר בראשית", r`x^2+y^2\le2ax\iff r\le2a\cos\theta`],
    ]),
    group("גליליות", [r`x=r\cos\theta,\quad y=r\sin\theta,\quad z=z`, r`dV=r\,dz\,dr\,d\theta`]),
    group("כדוריות", [
      r`x=\rho\sin\varphi\cos\theta,\quad y=\rho\sin\varphi\sin\theta,\quad z=\rho\cos\varphi`,
      r`x^2+y^2+z^2=\rho^2,\quad 0\le\varphi\le\pi`,
      r`dV=\rho^2\sin\varphi\,d\rho\,d\varphi\,d\theta`,
    ]),
    group("החלפת משתנים", [
      ["יעקוביאן", r`J=x_uy_v-x_vy_u`],
      ["האינטגרל", r`\iint_Df\,dx\,dy=\iint_Ef\,|J|\,du\,dv`],
      ["ההפוכה", r`\frac{\partial(x,y)}{\partial(u,v)}=1\Big/\frac{\partial(u,v)}{\partial(x,y)}`],
    ]),
  ]),
  sheet("line-integrals", "אינטגרל קווי ומשפט גרין", ["calc2"], "עבודה, שדה משמר, פוטנציאל, אורך עקומה, מסלול סגור, Green", [
    group("אינטגרל קווי", [
      ["סוג ראשון", r`\int_Cf\,ds=\int_a^bf(\underline r(t))|\underline r'(t)|\,dt`],
      ["אורך", r`L=\int_a^b|\underline r'(t)|\,dt`],
      ["סוג שני, עבודה", r`\int_C\underline F\cdot d\underline r=\int_a^b\underline F(\underline r(t))\cdot\underline r'(t)\,dt`],
      ["היפוך הכיוון, בסוג שני", r`\int_{-C}=-\int_C`],
    ]),
    group("שדה משמר", [
      ["פוטנציאל", r`\underline F=\nabla U`],
      ["המשפט היסודי", r`\int_C\underline F\cdot d\underline r=U(B)-U(A)`],
      ["מבחן במישור, בלי חורים", r`Q_x=P_y`],
      ["מבחן במרחב, בלי חורים", r`\operatorname{rot}\underline F=\underline0`],
    ]),
    group("גרין, נגד כיוון השעון", [
      r`\oint_CP\,dx+Q\,dy=\iint_D(Q_x-P_y)\,dA`,
      ["שטח", r`S=\frac12\oint_Cx\,dy-y\,dx`],
    ]),
  ]),
  sheet("surface-integrals", "משטחים, גאוס וסטוקס", ["calc2"], "שטף, דיברגנץ, רוטור, נורמל, שטח פנים, Gauss, Stokes", [
    group("אלמנט השטח", [
      ["גרף", r`dS=\sqrt{1+g_x^2+g_y^2}\,dA`],
      ["ספירה", r`dS=R^2\sin\varphi\,d\varphi\,d\theta`],
      ["גליל", r`dS=R\,d\theta\,dz`],
    ]),
    group("שטף", [
      ["ההגדרה", r`\Phi=\iint_S\underline F\cdot\hat n\,dS`],
      ["גרף, כלפי מעלה", r`\hat n\,dS=(-g_x,-g_y,1)\,dA`],
      ["ספירה, החוצה", r`\hat n=\tfrac1R(x,y,z)`],
      ["גליל, החוצה", r`\hat n=\tfrac1R(x,y,0)`],
    ]),
    group("דיברגנץ ורוטור", [
      r`\operatorname{div}\underline F=P_x+Q_y+R_z`,
      r`\operatorname{rot}\underline F=(R_y-Q_z,\ P_z-R_x,\ Q_x-P_y)`,
      r`\operatorname{rot}(\nabla U)=\underline0,\quad \operatorname{div}(\operatorname{rot}\underline F)=0`,
    ]),
    group("המשפטים", [
      ["גאוס, משטח סגור, החוצה", r`\oiint_{\partial V}\underline F\cdot\hat n\,dS=\iiint_V\operatorname{div}\underline F\,dV`],
      ["סטוקס, כלל יד ימין", r`\oint_{\partial S}\underline F\cdot d\underline r=\iint_S\operatorname{rot}\underline F\cdot\hat n\,dS`],
    ]),
  ]),
  sheet("function-series", "טורי פונקציות וטורי חזקות", ["calc2"], "במידה שווה, רדיוס התכנסות, מבחן M, גזירה איבר איבר, סכום של טור", [
    group("התכנסות", [
      ["נקודתית", r`\forall x:\ \lim_{n\to\infty}f_n(x)=f(x)`],
      ["במידה שווה", r`\sup_{x\in I}|f_n(x)-f(x)|\to0`],
      ["מבחן M", r`|u_n(x)|\le M_n,\quad\sum M_n<\infty`],
    ]),
    group("רדיוס התכנסות", [
      ["מנה", r`R=\lim\left|\frac{a_n}{a_{n+1}}\right|`],
      ["שורש", r`\frac1R=\limsup\sqrt[n]{|a_n|}`],
    ]),
    group("בתוך הרדיוס", [
      ["נגזרת", r`\left(\sum_{n=0}^\infty a_nx^n\right)'=\sum_{n=1}^\infty na_nx^{n-1}`],
      ["אינטגרל", r`\int_0^x\sum_{n=0}^\infty a_nt^n\,dt=\sum_{n=0}^\infty\frac{a_nx^{n+1}}{n+1}`],
    ]),
    group("סכומים שימושיים, עבור איקס בין -1 ל-1", [
      r`\sum_{n=0}^\infty x^n=\frac1{1-x}`,
      r`\sum_{n=1}^\infty nx^n=\frac x{(1-x)^2}`,
      r`\sum_{n=1}^\infty\frac{x^n}n=-\ln(1-x)`,
    ]),
  ]),
  sheet("fourier", "טורי פורייה", ["calc2"], "Fourier, פרסבל, מקדמים, מחזורית, דיריכלה", [
    group("הטור, במחזור של שני פאי", [
      r`f(x)\sim\frac{a_0}2+\sum_{n=1}^\infty(a_n\cos nx+b_n\sin nx)`,
      r`a_n=\frac1\pi\int_{-\pi}^\pi f(x)\cos nx\,dx`,
      r`b_n=\frac1\pi\int_{-\pi}^\pi f(x)\sin nx\,dx`,
    ]),
    group("סימטריה", [
      ["זוגית", r`b_n=0,\quad a_n=\frac2\pi\int_0^\pi f(x)\cos nx\,dx`],
      ["אי-זוגית", r`a_n=0,\quad b_n=\frac2\pi\int_0^\pi f(x)\sin nx\,dx`],
      ["בכל n שלם", r`\cos n\pi=(-1)^n,\quad\sin n\pi=0`],
    ]),
    group("התכנסות", [
      ["סכום הטור בכל נקודה", r`\frac{f(x^+)+f(x^-)}2`],
      ["פרסבל", r`\frac1\pi\int_{-\pi}^\pi f^2\,dx=\frac{a_0^2}2+\sum_{n=1}^\infty(a_n^2+b_n^2)`],
    ]),
  ]),
];

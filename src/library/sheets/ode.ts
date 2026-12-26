import { group, sheet } from "./types";

const r = String.raw;

export default [
  sheet("ode-first", "משוואות מסדר ראשון", ["ode"], "הפרדת משתנים, לינארית, גורם אינטגרציה, ברנולי, הומוגנית, מדויקת, מדר", [
    group("הפרדת משתנים", [
      ["הצורה", r`y'=g(x)h(y)`],
      ["הפתרון", r`\int\frac{dy}{h(y)}=\int g(x)\,dx+C`],
      ["וגם הפתרונות הקבועים", r`h(y)=0`],
    ]),
    group("לינארית", [
      ["הצורה", r`y'+p(x)y=q(x)`],
      ["גורם אינטגרציה", r`\mu=e^{\int p\,dx},\quad(\mu y)'=\mu q`],
      ["הפתרון", r`y=\frac1\mu\left(\int\mu q\,dx+C\right)`],
    ]),
    group("ברנולי", [
      ["הצורה", r`y'+p(x)y=q(x)y^n`],
      ["ההצבה", r`z=y^{1-n}`],
      ["אחרי ההצבה", r`z'+(1-n)pz=(1-n)q`],
    ]),
    group("הומוגנית", [
      ["הצורה", r`y'=\varphi\left(\tfrac yx\right)`],
      ["ההצבה", r`y=ux,\quad y'=u+xu'`],
      ["אחרי ההצבה", r`\int\frac{du}{\varphi(u)-u}=\ln|x|+C`],
    ]),
    group("מדויקת", [
      ["הצורה", r`M\,dx+N\,dy=0`],
      ["התנאי", r`M_y=N_x`],
      ["הפתרון", r`F(x,y)=C,\quad F_x=M,\ F_y=N`],
      ["גורם שתלוי ב-x", r`\mu=e^{\int\frac{M_y-N_x}N\,dx}`],
      ["גורם שתלוי ב-y", r`\mu=e^{\int\frac{N_x-M_y}M\,dy}`],
    ]),
  ]),
  sheet("ode-second", "משוואות לינאריות מסדר שני", ["ode"], "משוואה אופיינית, מקדמים קבועים, וורונסקיאן, וריאציית הפרמטרים, אוילר, מדר", [
    group("מקדמים קבועים", [
      ["המשוואה האופיינית", r`ay''+by'+cy=0\ \Rightarrow\ ar^2+br+c=0`],
      ["שני שורשים ממשיים", r`y=C_1e^{r_1x}+C_2e^{r_2x}`],
      ["שורש כפול", r`y=(C_1+C_2x)e^{rx}`],
      ["שורשים מרוכבים", r`y=e^{\alpha x}(C_1\cos\beta x+C_2\sin\beta x)`],
    ]),
    group("לא הומוגנית", [
      ["הפתרון הכללי", r`y=C_1y_1+C_2y_2+y_p`],
      ["וורונסקיאן", r`W=y_1y_2'-y_2y_1'`],
      ["וריאציית הפרמטרים", r`y_p=-y_1\int\frac{y_2f}W\,dx+y_2\int\frac{y_1f}W\,dx`],
      ["נוסחת אבל", r`W=Ce^{-\int p\,dx}`],
      ["פתרון שני", r`y_2=y_1\int\frac{e^{-\int p\,dx}}{y_1^2}\,dx`],
    ]),
    group("משוואת אוילר, כש-x חיובי", [
      ["המשוואה ל-r", r`x^2y''+bxy'+cy=0\ \Rightarrow\ r^2+(b-1)r+c=0`],
      ["שני שורשים", r`y=C_1x^{r_1}+C_2x^{r_2}`],
      ["כפול", r`y=(C_1+C_2\ln x)x^r`],
    ]),
  ]),
  sheet("ode-guess", "ניחוש הפתרון הפרטי", ["ode"], "מקדמים לא ידועים, תהודה, השוואת מקדמים, מדר", [
    group("אגף ימין והניחוש", [
      ["פולינום ממעלה n", r`P_n(x)\ \to\ Q_n(x)`],
      ["מעריכית", r`e^{kx}\ \to\ Ae^{kx}`],
      ["סינוס או קוסינוס", r`\cos\beta x\ \to\ A\cos\beta x+B\sin\beta x`],
      ["מכפלה", r`P_n(x)e^{kx}\ \to\ Q_n(x)e^{kx}`],
    ]),
    group("כשהניחוש פותר את ההומוגנית", [
      ["שורש פשוט", r`y_p\ \to\ x\,y_p`],
      ["שורש כפול", r`y_p\ \to\ x^2y_p`],
    ]),
  ]),
  sheet("ode-models", "מודלים וקירוב", ["ode"], "גדילה ודעיכה, קירור, לוגיסטית, קפיץ, תהודה, אוילר, מדר", [
    group("מודלים", [
      ["גדילה ודעיכה", r`y'=ky\ \Rightarrow\ y=y_0e^{kt}`],
      ["קירור", r`T=T_s+(T_0-T_s)e^{-kt}`],
      ["לוגיסטית", r`y'=ry\left(1-\tfrac yK\right)\ \Rightarrow\ y=\frac K{1+Ae^{-rt}}`],
      ["תערובת", r`y'=rc-\frac{r}{V}y`],
    ]),
    group("קפיץ", [
      ["המשוואה", r`my''+cy'+ky=F(t)`],
      ["תדירות עצמית", r`\omega_0=\sqrt{\frac km}`],
      ["ריסון קריטי", r`c^2=4mk`],
      ["תהודה", r`y''+\omega_0^2y=F\cos\omega_0t\ \Rightarrow\ y_p=\frac{F}{2\omega_0}t\sin\omega_0t`],
    ]),
    group("שיטת אוילר", [r`x_{n+1}=x_n+h`, r`y_{n+1}=y_n+h\,f(x_n,y_n)`]),
  ]),
  sheet("laplace", "התמרת לפלס", ["ode"], "טבלת התמרות, הזזה, קונבולוציה, תנאי התחלה, מדר", [
    group("הטבלה", [
      ["קבוע וחזקה", r`\mathcal{L}\{1\}=\frac1s,\quad\mathcal{L}\{t^n\}=\frac{n!}{s^{n+1}}`],
      ["אקספוננט", r`\mathcal{L}\{e^{at}\}=\frac1{s-a}`],
      ["קוסינוס", r`\mathcal{L}\{\cos bt\}=\frac s{s^2+b^2}`],
      ["סינוס", r`\mathcal{L}\{\sin bt\}=\frac b{s^2+b^2}`],
    ]),
    group("כללים", [
      ["הזזה", r`\mathcal{L}\{e^{at}f(t)\}=F(s-a)`],
      ["כפל ב-t", r`\mathcal{L}\{t^nf(t)\}=(-1)^nF^{(n)}(s)`],
      ["נגזרת", r`\mathcal{L}\{y'\}=sY-y(0)`],
      ["נגזרת שנייה", r`\mathcal{L}\{y''\}=s^2Y-sy(0)-y'(0)`],
      ["אינטגרל", r`\mathcal{L}\left\{\int_0^tf(\tau)\,d\tau\right\}=\frac{F(s)}s`],
      ["קונבולוציה", r`\mathcal{L}\{f*g\}=F(s)\,G(s)`],
    ]),
    group("התמרה הפוכה", [
      r`\frac1{(s-a)^n}\ \to\ \frac{t^{n-1}}{(n-1)!}e^{at}`,
      r`\frac{s-a}{(s-a)^2+b^2}\ \to\ e^{at}\cos bt`,
      r`\frac1{(s-a)^2+b^2}\ \to\ \tfrac1be^{at}\sin bt`,
      r`\frac s{(s^2+b^2)^2}\ \to\ \tfrac1{2b}t\sin bt`,
      r`\frac1{(s^2+b^2)^2}\ \to\ \tfrac1{2b^3}(\sin bt-bt\cos bt)`,
    ]),
  ]),
  sheet("ode-systems", "מערכות ומישור הפאזות", ["ode"], "ערכים עצמיים, אוכף, צומת, מוקד, מרכז, יעקובי, לינאריזציה, מדר", [
    group("מערכת לינארית", [
      ["המשוואה האופיינית", r`\lambda^2-(\operatorname{tr}A)\lambda+\det A=0`],
      ["ממשיים שונים", r`\underline{x}=C_1e^{\lambda_1t}\underline{v}_1+C_2e^{\lambda_2t}\underline{v}_2`],
      ["מרוכבים, פתרון ראשון", r`e^{\alpha t}(\underline{p}\cos\beta t-\underline{q}\sin\beta t)`],
      ["מרוכבים, פתרון שני", r`e^{\alpha t}(\underline{p}\sin\beta t+\underline{q}\cos\beta t)`],
      ["ערך כפול, פתרון שני", r`e^{\lambda t}(t\underline{v}+\underline{w}),\ (A-\lambda I)\underline{w}=\underline{v}`],
      ["פתרון פרטי", r`\underline{x}_p=\Phi\int\Phi^{-1}\underline{F}\,dt`],
      ["אקספוננט", r`\underline{x}(t)=e^{At}\underline{x}(0)`],
    ]),
    group("סיווג לפי T העקבה ו-D הדטרמיננטה", [
      ["אוכף", r`D<0`],
      ["צומת", r`D>0,\ T^2>4D`],
      ["מוקד", r`T^2<4D,\ T\ne0`],
      ["מרכז", r`D>0,\ T=0`],
      ["יציב אסימפטוטית", r`D>0,\ T<0`],
    ]),
    group("מערכת לא לינארית", [
      ["שיווי משקל", r`f(x,y)=0,\ g(x,y)=0`],
      ["לינאריזציה", r`J=\begin{pmatrix}f_x&f_y\\g_x&g_y\end{pmatrix}`],
      ["גודל שנשמר", r`E_y=f,\ E_x=-g\quad(f_x+g_y=0)`],
    ]),
  ]),
];

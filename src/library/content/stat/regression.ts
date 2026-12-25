import { definition, formula, method, pitfall, r, theorem, topic } from "../build";

/** Statistics, tab 4: a line through points, and one-way analysis of variance. */
export default [
  ...topic("stat.regression", [
    definition("model", "המודל הליניארי", r`
**הגדרה.** $Y_i=\beta_0+\beta_1x_i+\varepsilon_i$, כאשר $\varepsilon_i\sim N(0,\sigma^2)$ בלתי תלויים.
- $\beta_0,\beta_1$ פרמטרים לא ידועים. $b_0,b_1$ האומדים שלהם מהנתונים.
- ישר הרגרסיה: $\hat y=b_0+b_1x$.
- **השארית** של נקודה: $e_i=y_i-\hat y_i$, המרחק **האנכי** מהישר.`, "רגרסיה, מודל, שארית"),
    formula("sums", "הסכומים", r`\begin{aligned}S_{xx}&=\sum(x_i-\overline x)^2=\sum x_i^2-n\overline x^2\\S_{xy}&=\sum(x_i-\overline x)(y_i-\overline y)=\sum x_iy_i-n\overline x\,\overline y\\S_{yy}&=\sum(y_i-\overline y)^2=\sum y_i^2-n\overline y^2\end{aligned}`, "sxx, sxy, סכומי ריבועים"),
    formula("line", "ישר הריבועים הפחותים", r`\hat y=b_0+b_1x\qquad b_1=\frac{S_{xy}}{S_{xx}}\qquad b_0=\overline y-b_1\overline x`, "שיפוע, חותך, ריבועים פחותים"),
    theorem("least-squares", "למה דווקא הישר הזה", r`
**משפט.** מכל הישרים, $b_0,b_1$ שלמעלה נותנים את $\sum(y_i-b_0-b_1x_i)^2$ הקטן ביותר.
**הוכחה.** מאפסים את הנגזרות החלקיות:
$$\sum(y_i-b_0-b_1x_i)=0$$
$$\sum x_i(y_i-b_0-b_1x_i)=0$$
מהראשונה $b_0=\overline y-b_1\overline x$. מציבים בשנייה ומקבלים $b_1=\frac{S_{xy}}{S_{xx}}$. הפונקציה ריבועית וקמורה, ולכן זה מינימום. $\blacksquare$
**מסקנות:** הישר עובר דרך $(\overline x,\overline y)$, וסכום השאריות הוא $0$.`, "ריבועים פחותים, הוכחה, משוואות נורמליות"),
    formula("r", "מקדם המתאם המדגמי", r`r=\frac{S_{xy}}{\sqrt{S_{xx}S_{yy}}}\qquad-1\le r\le1\qquad b_1=r\cdot\frac{S_y}{S_x}`, "מתאם, פירסון"),
    formula("r2", "R², החלק המוסבר", r`\begin{gathered}R^2=1-\frac{SSE}{SST}=r^2\qquad SST=S_{yy}\\[6pt]SSE=\sum(y_i-\hat y_i)^2=S_{yy}-b_1S_{xy}\end{gathered}`, "r בריבוע, שונות מוסברת"),
    method("steps", "רגרסיה בצעדים", r`
**מנקודות לישר**
1. מחשבים $\overline x$, $\overline y$, $S_{xx}$, $S_{xy}$, $S_{yy}$.
2. $b_1=\frac{S_{xy}}{S_{xx}}$ ואז $b_0=\overline y-b_1\overline x$.
3. $R^2=\frac{S_{xy}^2}{S_{xx}S_{yy}}$.
**דוגמה.** $(1,2),(2,3),(3,5),(4,6)$: $\overline x=2.5$, $\overline y=4$, $S_{xx}=5$, $S_{xy}=7$, $S_{yy}=10$. לכן $b_1=1.4$, $b_0=0.5$, $\hat y=0.5+1.4x$ ו-$R^2=\frac{49}{50}=0.98$.`, "דוגמה, צעדים, חישוב"),
    formula("slope-test", "מבחן ורווח סמך לשיפוע", r`\begin{gathered}T=\frac{b_1}{S_e/\sqrt{S_{xx}}}\sim t_{n-2}\qquad S_e^2=\frac{SSE}{n-2}\\[6pt]b_1\pm t_{n-2,\,1-\alpha/2}\cdot\frac{S_e}{\sqrt{S_{xx}}}\end{gathered}`, "מובהקות, שיפוע, t"),
    method("slope-steps", "האם יש קשר ליניארי", r`
**מבחן לשיפוע**
1. $H_0:\ \beta_1=0$ (אין קשר ליניארי), $H_1:\ \beta_1\ne0$.
2. $S_e^2=\frac{SSE}{n-2}$. מחלקים ב-$n-2$, כי נאמדו שני פרמטרים.
3. $T=\frac{b_1}{S_e/\sqrt{S_{xx}}}$ מול $t_{n-2,\,1-\alpha/2}$.
**דוגמה.** בנתונים $(1,2),(2,3),(3,5),(4,6)$: $SSE=10-1.4\cdot7=0.2$, $S_e^2=0.1$, $T=\frac{1.4}{\sqrt{0.1/5}}=9.90$. זה גדול מ-$t_{2,0.975}=4.303$, ולכן הקשר מובהק.`, "מבחן, שיפוע, בטא"),
    pitfall("causation", "מתאם הוא לא סיבתיות", r`**שים לב:** $R^2$ גבוה לא אומר ש-$x$ גורם ל-$y$. אולי הכיוון הפוך, ואולי יש גורם שלישי. וגם: $r=0$ אומר שאין קשר **ליניארי**. בנקודות $(-1,1),(0,0),(1,1)$ יש קשר מלא, $y=x^2$, ו-$r=0$.`, "סיבתיות, מתאם, גורם שלישי"),
    pitfall("extrapolation", "ניבוי מחוץ לתחום הנתונים", r`**שים לב:** את הישר בנינו רק מהתחום שנמדד. להציב $x$ רחוק ממנו זה ניחוש. גם אסור להחליף תפקידים: כדי לנבא את $x$ מ-$y$ צריך ישר רגרסיה אחר, ולא היפוך של $\hat y=b_0+b_1x$.`, "אקסטרפולציה, ניבוי"),
  ]),
  ...topic("stat.anova", [
    definition("model", "ניתוח שונות חד-כיווני", r`
**הגדרה.** משווים תוחלות של $k$ קבוצות בלתי תלויות: $H_0:\ \mu_1=\mu_2=\dots=\mu_k$ מול $H_1$: לפחות שתיים שונות.
**הנחות:** בכל קבוצה התפלגות נורמלית, ואותה שונות $\sigma^2$ בכולן.
**הרעיון:** אם הפיזור **בין** ממוצעי הקבוצות גדול ביחס לפיזור **בתוך** הקבוצות, התוחלות כנראה שונות.`, "anova, אנובה, השוואת קבוצות"),
    formula("squares", "פירוק סכום הריבועים", r`\begin{gathered}SST=SSB+SSW\\[4pt]SSB=\sum_in_i\left(\overline x_i-\overline x\right)^2\qquad SSW=\sum_i(n_i-1)S_i^2\end{gathered}`, "ssb, ssw, sst, סכום ריבועים"),
    formula("table", "טבלת ניתוח השונות", r`\begin{array}{c|cccc}&SS&df&MS&F\\\hline\text{between}&SSB&k-1&\frac{SSB}{k-1}&\frac{MSB}{MSW}\\\text{within}&SSW&n-k&\frac{SSW}{n-k}&\\\hline\text{total}&SST&n-1&&\end{array}`, "טבלה, f, דרגות חופש"),
    method("steps", "ניתוח שונות בצעדים", r`
**מבחן F**
1. מחשבים את ממוצע כל קבוצה ואת הממוצע הכללי.
2. מחשבים $SSB$ ו-$SSW$, וממלאים את הטבלה.
3. $F=\frac{MSB}{MSW}\sim F_{k-1,\,n-k}$. דוחים רק בזנב הימני: $F>F_{k-1,\,n-k,\,1-\alpha}$.
**דוגמה.** שלוש קבוצות של $5$: $(6,8,4,5,3)$, $(8,12,9,11,6)$, $(13,9,11,8,7)$. $SSB=59.2$, $SSW=60.8$, ולכן $F=\frac{59.2/2}{60.8/12}=5.84$. זה גדול מ-$F_{2,12,0.95}=3.885$, ודוחים.`, "דוגמה, מבחן f"),
    pitfall("many-t", "למה לא הרבה מבחני t", r`**שים לב:** בשלוש קבוצות יש $3$ השוואות של זוגות. אם כל אחת ב-$\alpha=0.05$, הסיכוי לטעות לפחות פעם אחת עולה עד בערך $14\%$. מבחן $F$ אחד שומר על $\alpha$. ואם דחינו, הוא לא אומר **אילו** קבוצות שונות.`, "השוואות מרובות, אלפא"),
  ]),
];

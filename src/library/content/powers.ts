import { definition, formula, method, pitfall, r, topic } from "./build";

export default [
  ...topic("exp.powers", [
    formula("product", "כפל וחילוק חזקות", r`a^m\cdot a^n=a^{m+n}\qquad \frac{a^m}{a^n}=a^{m-n}`, "חוקי חזקות"),
    formula("power", "חזקה של חזקה", r`\left(a^m\right)^n=a^{mn}`, "חוקי חזקות"),
    formula("same-exponent", "חזקה של מכפלה ומנה", r`(ab)^n=a^nb^n\qquad \left(\frac ab\right)^n=\frac{a^n}{b^n}`, "חוקי חזקות"),
    formula("negative", "חזקה שלילית וחזקת אפס", r`a^{-n}=\frac1{a^n}\qquad a^0=1\qquad (a\ne 0)`, "חוקי חזקות"),
    formula("rational", "חזקה עם מעריך רציונלי", r`a^{\frac mn}=\sqrt[n]{a^m}\qquad (a>0)`, "שורש"),
    formula("roots", "חוקי שורשים", r`\sqrt[n]{ab}=\sqrt[n]a\cdot\sqrt[n]b\qquad \sqrt[n]{\sqrt[m]a}=\sqrt[nm]a`, "שורש"),
    method("equations", "משוואה מעריכית", r`
**משוואה מעריכית**
- אפשר להגיע לאותו בסיס: משווים מעריכים, $a^{f}=a^{g}\Rightarrow f=g$
- מופיעים $a^{2x}$ ו-$a^x$: הצבה $t=a^x$, $t>0$
- בסיסים שונים עם אותו מעריך: מחלקים ומקבלים $\left(\frac ab\right)^x$
- אחרת: מפעילים לוגריתם על שני האגפים`, "מעריכית, הצבה"),
    method("inequalities", "אי-שוויון מעריכי", r`
**אי-שוויון מעריכי**
- בסיס $a>1$: כיוון הסימן נשמר, $a^f>a^g\Rightarrow f>g$
- בסיס $0<a<1$: כיוון הסימן מתהפך, $a^f>a^g\Rightarrow f<g$`),
    pitfall("sum", "סכום חזקות", r`**שים לב:** $a^m+a^n\ne a^{m+n}$. בסכום מוציאים גורם משותף: $2^{x+3}+2^x=2^x(8+1)$.`),
  ]),
  ...topic("exp.logs", [
    definition("definition", "הגדרת הלוגריתם", r`**הגדרה.** $\log_a b=c$ פירושו $a^c=b$, כאשר $a>0$, $a\ne 1$, $b>0$.`, "log"),
    formula("product", "לוגריתם של מכפלה ומנה", r`\log_a(xy)=\log_ax+\log_ay\qquad \log_a\frac xy=\log_ax-\log_ay`, "חוקי לוגריתמים"),
    formula("power", "לוגריתם של חזקה", r`\log_a x^n=n\log_a x\qquad (x>0)`, "חוקי לוגריתמים"),
    formula("change-base", "מעבר בסיס", r`\log_a b=\frac{\log_c b}{\log_c a}\qquad \log_a b=\frac1{\log_b a}`, "החלפת בסיס"),
    formula("inverse", "חזקה ולוגריתם מבטלים זה את זה", r`a^{\log_a b}=b\qquad \log_a a^x=x`),
    formula("ln", "לוגריתם טבעי", r`\ln x=\log_e x\qquad e^{\ln x}=x\qquad \ln e=1\qquad \ln 1=0`, "ln, e"),
    formula("base-power", "בסיס שהוא חזקה", r`\log_{a^n}b=\frac1n\log_a b`),
    method("equations", "משוואה לוגריתמית", r`
**משוואה לוגריתמית**
1. רושמים תחום הגדרה: כל ביטוי בתוך לוגריתם חיובי, והבסיס חיובי ושונה מ-1.
2. מעבירים לאותו בסיס ומאחדים ללוגריתם אחד בכל אגף.
3. מורידים לוגריתם, או מציבים $t=\log_a x$.
4. בודקים כל פתרון מול תחום ההגדרה.`, "תחום הגדרה"),
    method("inequalities", "אי-שוויון לוגריתמי", r`
**אי-שוויון לוגריתמי**
- בסיס $a>1$: $\log_af>\log_ag\iff f>g>0$
- בסיס $0<a<1$: $\log_af>\log_ag\iff 0<f<g$`),
    pitfall("square", "לוגריתם של ריבוע", r`**שים לב:** $\log_a x^2=2\log_a|x|$. בלי הערך המוחלט מאבדים את הפתרונות השליליים.`, "ערך מוחלט"),
    pitfall("sum", "לוגריתם של סכום", r`**שים לב:** אין נוסחה ל-$\log_a(x+y)$.`),
  ]),
  ...topic("exp.growth", [
    formula("model", "גדילה ודעיכה מעריכית", r`M_t=M_0\cdot q^{\,t}`, "כמות, זמן, גורם"),
    formula("factor", "גורם הגדילה לפי אחוז", r`q=1\pm\frac p{100}`, "אחוזים, q"),
    formula("continuous", "גדילה רציפה", r`M(t)=M_0\cdot e^{kt}\qquad q=e^k`, "e, קצב"),
    formula("find-factor", "מציאת גורם הגדילה", r`q=\sqrt[t]{\frac{M_t}{M_0}}`, "q"),
    formula("find-time", "מציאת הזמן", r`t=\frac{\ln\frac{M_t}{M_0}}{\ln q}`, "לוגריתם"),
    formula("half-life", "זמן מחצית חיים", r`q^{T}=\frac12\qquad T=\frac{\ln\frac12}{\ln q}\qquad M_t=M_0\left(\frac12\right)^{t/T}`, "רדיואקטיבי, דעיכה"),
    formula("doubling", "זמן הכפלה", r`q^{T}=2\qquad T=\frac{\ln 2}{\ln q}`, "חיידקים"),
    method("steps", "שאלת גדילה ודעיכה", r`
**שאלת גדילה ודעיכה**
1. קובעים את יחידת הזמן ואת רגע ההתחלה $t=0$.
2. רושמים $M_0$, $M_t$, $q$, $t$ ומסמנים מה חסר.
3. שני תהליכים: כותבים נוסחה לכל אחד ומשווים.
4. אם יחידת הזמן של $q$ שונה, ממירים: $q_{\text{hour}}=\sqrt[24]{q_{\text{day}}}$.
5. מתרגמים בסוף מ-$q$ לאחוזים.`, "אוכלוסייה, ריבית"),
    pitfall("percent-chain", "אחוזים לא מצטברים בחיבור", r`**שים לב:** גדילה של $10\%$ בשנה במשך שנתיים היא $1.1^2=1.21$, כלומר $21\%$ ולא $20\%$.`),
  ]),
];

import { about, easy, hard, medium, r } from "../types";

export default [
  ...about("trig.identities", [
    easy("from-sin", r`$\alpha$ זווית חדה, ו-$\sin\alpha=\frac35$. מצא את $\cos\alpha$ ואת $\tan\alpha$ בלי מחשבון, בעזרת משולש ישר זווית.`, [
      r`משרטטים משולש ישר זווית שבו הניצב שמול $\alpha$ הוא $3$ והיתר $5$.`,
      r`לפי פיתגורס הניצב השני הוא $\sqrt{25-9}=4$.`,
      r`**תשובה:** $\cos\alpha=\frac45$, $\tan\alpha=\frac34$.`,
    ]),
    easy("values", r`חשב בלי מחשבון: $2\sin30^\circ+\tan45^\circ-4\cos^260^\circ$.`, [
      r`$\sin30^\circ=\frac12$, $\tan45^\circ=1$, $\cos60^\circ=\frac12$.`,
      r`$2\cdot\frac12+1-4\cdot\frac14=1+1-1$.`,
      r`**תשובה:** $1$.`,
    ]),
    medium("complement", r`פשט: $\frac{\sin(90^\circ-\alpha)}{\sin(180^\circ-\alpha)}\cdot\tan\alpha$.`, [
      r`$\sin(90^\circ-\alpha)=\cos\alpha$, ו-$\sin(180^\circ-\alpha)=\sin\alpha$.`,
      r`$\frac{\cos\alpha}{\sin\alpha}\cdot\frac{\sin\alpha}{\cos\alpha}$, והכול מצטמצם.`,
      r`**תשובה:** $1$.`,
    ]),
    medium("obtuse", r`$\alpha$ זווית קהה, ו-$\sin\alpha=\frac{5}{13}$. מצא את $\cos\alpha$.`, [
      r`הזווית $180^\circ-\alpha$ חדה, והסינוס שלה זהה: $\frac5{13}$.`,
      r`במשולש ישר זווית עם ניצב $5$ ויתר $13$ הניצב השני הוא $12$, ולכן $\cos(180^\circ-\alpha)=\frac{12}{13}$.`,
      r`$\cos\alpha=-\cos(180^\circ-\alpha)$.`,
      r`**תשובה:** $\cos\alpha=-\frac{12}{13}$.`,
    ]),
    hard("tan-expression", r`נתון $\tan\alpha=2$. חשב את $\frac{3\sin\alpha+\cos\alpha}{\sin\alpha-\cos\alpha}$.`, [
      r`$\cos\alpha\neq0$, כי $\tan\alpha$ מוגדר. לכן מותר לחלק בו את המונה ואת המכנה.`,
      r`$$\frac{3\tan\alpha+1}{\tan\alpha-1}=\frac{3\cdot2+1}{2-1}$$`,
      r`**תשובה:** $7$.`,
    ]),
    medium("prove-one", r`הוכח את הזהות: $(\sin x+\cos x)^2=1+\sin2x$.`, [
      r`פותחים סוגריים: $\sin^2x+2\sin x\cos x+\cos^2x$.`,
      r`$\sin^2x+\cos^2x=1$, ו-$2\sin x\cos x=\sin2x$.`,
      r`**מסקנה:** אגף שמאל שווה ל-$1+\sin2x$. מ.ש.ל`,
    ], "u5"),
    hard("prove-half", r`הוכח את הזהות: $\frac{1-\cos2x}{\sin2x}=\tan x$, בתחום ההגדרה.`, [
      r`$1-\cos2x=1-(1-2\sin^2x)=2\sin^2x$, ו-$\sin2x=2\sin x\cos x$.`,
      r`$$\frac{2\sin^2x}{2\sin x\cos x}=\frac{\sin x}{\cos x}=\tan x$$`,
      r`הצמצום מותר, כי בתחום ההגדרה $\sin2x\neq0$ ולכן $\sin x\neq0$.`,
      r`**מסקנה:** הזהות נכונה. מ.ש.ל`,
    ], "u5"),
    hard("sum", r`חשב בלי מחשבון את הערך המדויק של $\cos75^\circ$.`, [
      r`$75^\circ=45^\circ+30^\circ$, ומשתמשים בנוסחת הקוסינוס של סכום.`,
      r`$$\cos45^\circ\cos30^\circ-\sin45^\circ\sin30^\circ=\frac{\sqrt2}{2}\cdot\frac{\sqrt3}{2}-\frac{\sqrt2}{2}\cdot\frac12$$`,
      r`**תשובה:** $\cos75^\circ=\frac{\sqrt6-\sqrt2}{4}$.`,
    ], "u5"),
  ]),
  ...about("trig.equations", [
    easy("basic", r`פתור: $2\sin x=1$ בתחום $0^\circ\le x\le360^\circ$.`, [
      r`$\sin x=\frac12$, ולכן $x=30^\circ+360^\circ k$ או $x=150^\circ+360^\circ k$.`,
      r`**תשובה:** $x=30^\circ$ או $x=150^\circ$.`,
    ], "u5"),
    easy("double", r`פתור: $\cos2x=\frac12$ בתחום $0^\circ\le x\le180^\circ$.`, [
      r`$2x=\pm60^\circ+360^\circ k$, ולכן $x=\pm30^\circ+180^\circ k$.`,
      r`**תשובה:** $x=30^\circ$ או $x=150^\circ$.`,
    ], "u5"),
    medium("quadratic", r`פתור: $2\cos^2x-3\cos x+1=0$ בתחום $0^\circ\le x<360^\circ$.`, [
      r`מציבים $t=\cos x$: $2t^2-3t+1=0$, ולכן $t=1$ או $t=\frac12$.`,
      r`$\cos x=1$ נותן $x=0^\circ$. $\cos x=\frac12$ נותן $x=60^\circ$ או $x=300^\circ$.`,
      r`**תשובה:** $x=0^\circ,\ 60^\circ,\ 300^\circ$.`,
    ], "u5"),
    medium("factor", r`פתור: $\sin2x=\cos x$ בתחום $0^\circ\le x\le180^\circ$.`, [
      r`$2\sin x\cos x-\cos x=0$, כלומר $\cos x(2\sin x-1)=0$. לא מחלקים ב-$\cos x$, כי אז מאבדים פתרון.`,
      r`$\cos x=0$ נותן $x=90^\circ$. $\sin x=\frac12$ נותן $x=30^\circ$ או $x=150^\circ$.`,
      r`**תשובה:** $x=30^\circ,\ 90^\circ,\ 150^\circ$.`,
    ], "u5"),
    hard("to-tan", r`פתור: $\sin x=\sqrt3\cos x$, ומצא את כל הפתרונות. אחר כך כתוב את אלה שבתחום $-180^\circ\le x\le180^\circ$.`, [
      r`אם $\cos x=0$ אז גם $\sin x=0$, וזה בלתי אפשרי. לכן מותר לחלק ב-$\cos x$.`,
      r`$\tan x=\sqrt3$, ולכן $x=60^\circ+180^\circ k$.`,
      r`בתחום: עבור $k=0$ מתקבל $60^\circ$, ועבור $k=-1$ מתקבל $-120^\circ$.`,
      r`**תשובה:** $x=60^\circ+180^\circ k$, ובתחום $x=60^\circ$ או $x=-120^\circ$.`,
    ], "u5"),
    hard("identity-first", r`פתור: $2\sin^2x+3\cos x=3$ בתחום $0^\circ\le x<360^\circ$.`, [
      r`$\sin^2x=1-\cos^2x$, ולכן $2-2\cos^2x+3\cos x=3$.`,
      r`$2\cos^2x-3\cos x+1=0$, ולכן $\cos x=1$ או $\cos x=\frac12$.`,
      r`**תשובה:** $x=0^\circ,\ 60^\circ,\ 300^\circ$.`,
    ], "u5"),
  ]),
  ...about("trig.plane", [
    easy("right", r`במשולש ישר זווית היתר הוא $12$ ס״מ, ואחת הזוויות החדות $35^\circ$. מצא את הניצבים.`, [
      r`הניצב שמול הזווית: $12\sin35^\circ\approx6.88$.`,
      r`הניצב שליד הזווית: $12\cos35^\circ\approx9.83$.`,
      r`**תשובה:** בערך $6.88$ ס״מ ו-$9.83$ ס״מ.`,
    ]),
    easy("elevation", r`אדם עומד במרחק $40$ מטר מבסיס מגדל, ורואה את ראש המגדל בזווית של $32^\circ$ מעל האופק. גובה עיניו $1.6$ מטר. מה גובה המגדל?`, [
      r`הגובה מעל העיניים: $40\tan32^\circ\approx24.99$.`,
      r`מוסיפים את גובה העיניים.`,
      r`**תשובה:** $40\tan32^\circ+1.6\approx26.59$ מטר.`,
    ]),
    medium("sine-law", r`במשולש $ABC$ נתון $\sphericalangle A=50^\circ$, $\sphericalangle B=60^\circ$ ו-$BC=10$. מצא את $AC$ ואת רדיוס המעגל החוסם.`, [
      r`משפט הסינוסים: $\frac{BC}{\sin A}=\frac{AC}{\sin B}=2R$.`,
      r`$AC=\frac{10\sin60^\circ}{\sin50^\circ}\approx11.31$.`,
      r`$R=\frac{10}{2\sin50^\circ}\approx6.53$.`,
      r`**תשובה:** $AC\approx11.31$, $R\approx6.53$.`,
    ]),
    medium("area", r`שטח משולש הוא $30$ סמ״ר, ושתיים מצלעותיו הן $8$ ס״מ ו-$15$ ס״מ. מצא את הזווית שביניהן.`, [
      r`$S=\frac{ab\sin\gamma}{2}$, ולכן $30=\frac{8\cdot15\sin\gamma}{2}=60\sin\gamma$.`,
      r`$\sin\gamma=\frac12$. הזווית במשולש יכולה להיות חדה או קהה.`,
      r`**תשובה:** $\gamma=30^\circ$ או $\gamma=150^\circ$.`,
    ]),
    hard("two-triangles", r`במשולש $ABC$ הנקודה $D$ על $BC$. נתון $\sphericalangle B=40^\circ$, $\sphericalangle BAD=30^\circ$, $\sphericalangle C=55^\circ$ ו-$BD=6$. מצא את $AD$ ואת $DC$.`, [
      r`במשולש $ABD$: $\frac{AD}{\sin40^\circ}=\frac{6}{\sin30^\circ}$, ולכן $AD=\frac{6\sin40^\circ}{\sin30^\circ}\approx7.71$.`,
      r`$\sphericalangle ADC=40^\circ+30^\circ=70^\circ$, זווית חיצונית. לכן $\sphericalangle DAC=180^\circ-70^\circ-55^\circ=55^\circ$.`,
      r`במשולש $ADC$ שתי זוויות של $55^\circ$, ולכן הוא שווה שוקיים: $DC=AD$.`,
      r`**תשובה:** $AD=DC\approx7.71$.`,
    ]),
    hard("general", r`במשולש שווה שוקיים $ABC$ ($AB=AC=b$) זווית הבסיס היא $\alpha$. הבע בעזרת $b$ ו-$\alpha$ את הבסיס $BC$, את הגובה לבסיס ואת שטח המשולש. אחר כך חשב את השטח עבור $b=10$ ו-$\alpha=30^\circ$.`, [
      r`הגובה $AH$ לבסיס הוא גם תיכון. במשולש $ABH$: $AH=b\sin\alpha$ ו-$BH=b\cos\alpha$.`,
      r`$BC=2b\cos\alpha$.`,
      r`$S=\frac{BC\cdot AH}{2}=b^2\sin\alpha\cos\alpha$.`,
      r`עבור הנתונים: $100\cdot\frac12\cdot\frac{\sqrt3}{2}=25\sqrt3$.`,
      r`**תשובה:** $BC=2b\cos\alpha$, $AH=b\sin\alpha$, $S=b^2\sin\alpha\cos\alpha$, ובמקרה הנתון $25\sqrt3\approx43.3$.`,
    ]),
    medium("cosine-law", r`במשולש שתי צלעות הן $7$ ו-$8$, והזווית שביניהן $60^\circ$. מצא את הצלע השלישית, ואת הזווית שמול הצלע $7$.`, [
      r`משפט הקוסינוסים: $c^2=49+64-2\cdot7\cdot8\cos60^\circ=57$, ולכן $c=\sqrt{57}\approx7.55$.`,
      r`משפט הסינוסים: $\sin\alpha=\frac{7\sin60^\circ}{\sqrt{57}}\approx0.803$. הצלע $7$ היא הקטנה, ולכן הזווית שמולה חדה.`,
      r`**תשובה:** $c\approx7.55$ והזווית $\alpha\approx53.41^\circ$.`,
    ], "u5"),
    hard("median-length", r`במשולש $ABC$ נתון $AB=6$, $AC=10$, $BC=14$. מצא את $\sphericalangle A$ ואת אורך התיכון $AM$.`, [
      r`$\cos A=\frac{36+100-196}{2\cdot6\cdot10}=-\frac12$, ולכן $\sphericalangle A=120^\circ$.`,
      r`$\cos B=\frac{36+196-100}{2\cdot6\cdot14}=\frac{11}{14}$.`,
      r`במשולש $ABM$, שבו $BM=7$: $AM^2=36+49-2\cdot6\cdot7\cdot\frac{11}{14}=19$.`,
      r`**תשובה:** $\sphericalangle A=120^\circ$, $AM=\sqrt{19}\approx4.36$.`,
    ], "u5"),
  ]),
];

import { about, easy, hard, medium, r } from "../types";

export default [
  ...about("vec.basics", [
    easy("length-angle", r`נתונים הווקטורים $\underline a=(1,2,2)$ ו-$\underline b=(4,0,3)$. מצא את אורכיהם, את המכפלה הסקלרית ואת הזווית ביניהם.`, [
      r`$|\underline a|=\sqrt{1+4+4}=3$, $|\underline b|=\sqrt{16+9}=5$.`,
      r`$\underline a\cdot\underline b=4+0+6=10$.`,
      r`$\cos\alpha=\frac{10}{3\cdot5}=\frac23$.`,
      r`**תשובה:** אורכים $3$ ו-$5$, מכפלה $10$, וזווית $\alpha\approx48.19^\circ$.`,
    ]),
    easy("perpendicular", r`מצא את $k$ שעבורו הווקטורים $(k,2,-1)$ ו-$(3,k,10)$ מאונכים.`, [
      r`וקטורים מאונכים כשהמכפלה הסקלרית היא אפס: $3k+2k-10=0$.`,
      r`**תשובה:** $k=2$.`,
    ]),
    medium("right-triangle", r`קדקודי משולש הם $A(1,0,2)$, $B(3,2,1)$, $C(2,2,8)$. הוכח שהמשולש ישר זווית, ומצא את שטחו.`, [
      r`$\overrightarrow{AB}=(2,2,-1)$, $\overrightarrow{AC}=(1,2,6)$.`,
      r`$\overrightarrow{AB}\cdot\overrightarrow{AC}=2+4-6=0$, ולכן הזווית ב-$A$ ישרה. מ.ש.ל`,
      r`$|\overrightarrow{AB}|=3$, $|\overrightarrow{AC}|=\sqrt{41}$.`,
      r`**תשובה:** $S=\frac{3\sqrt{41}}{2}\approx9.60$.`,
    ]),
    medium("parallelogram", r`שלושה קדקודים של מקבילית $ABCD$ הם $A(1,2,0)$, $B(3,-1,4)$, $C(6,1,5)$. מצא את $D$ ואת נקודת החיתוך של האלכסונים.`, [
      r`במקבילית $\overrightarrow{AD}=\overrightarrow{BC}=(3,2,1)$.`,
      r`$D=A+(3,2,1)=(4,4,1)$.`,
      r`האלכסונים חוצים זה את זה, ולכן הנקודה היא אמצע $AC$.`,
      r`**תשובה:** $D(4,4,1)$, והחיתוך $\left(3.5,\ 1.5,\ 2.5\right)$.`,
    ]),
    hard("in-solid", r`בתיבה $ABCDA'B'C'D'$ מסמנים $\overrightarrow{AB}=\underline u$, $\overrightarrow{AD}=\underline v$, $\overrightarrow{AA'}=\underline w$. $M$ אמצע $CC'$, ו-$N$ על $BC$ כך ש-$BN:NC=1:2$. הבע את $\overrightarrow{AM}$ ואת $\overrightarrow{NM}$, וחשב את $|\overrightarrow{NM}|$ אם $|\underline v|=6$ ו-$|\underline w|=6$.`, [
      r`$\overrightarrow{AM}=\overrightarrow{AB}+\overrightarrow{BC}+\overrightarrow{CM}=\underline u+\underline v+\frac12\underline w$.`,
      r`$\overrightarrow{NC}=\frac23\underline v$, ולכן $\overrightarrow{NM}=\frac23\underline v+\frac12\underline w$.`,
      r`$\underline v\perp\underline w$ בתיבה, ולכן $|\overrightarrow{NM}|^2=\frac49\cdot36+\frac14\cdot36=25$.`,
      r`**תשובה:** $\overrightarrow{AM}=\underline u+\underline v+\frac12\underline w$, $\overrightarrow{NM}=\frac23\underline v+\frac12\underline w$, והאורך $5$.`,
    ]),
    hard("point-on-segment", r`נתונות הנקודות $A(0,0,6)$, $B(6,3,0)$. הנקודה $P$ על הקטע $AB$ מקיימת $\overrightarrow{AP}=t\cdot\overrightarrow{AB}$. מצא את $t$ שעבורו $OP$ מאונך ל-$AB$, כאשר $O$ ראשית הצירים, ואת אורך $OP$.`, [
      r`$\overrightarrow{AB}=(6,3,-6)$, ולכן $P(6t,3t,6-6t)$.`,
      r`$\overrightarrow{OP}\cdot\overrightarrow{AB}=36t+9t-36+36t=0$, ולכן $81t=36$ ו-$t=\frac49$.`,
      r`$P\left(\frac83,\frac43,\frac{10}3\right)$, ו-$|OP|=\frac{\sqrt{64+16+100}}{3}=\frac{\sqrt{180}}3$.`,
      r`**תשובה:** $t=\frac49$, והאורך $2\sqrt5\approx4.47$.`,
    ]),
  ]),
  ...about("vec.lines", [
    easy("two-points", r`כתוב הצגה פרמטרית של הישר שעובר בנקודות $A(1,2,3)$ ו-$B(3,1,7)$, ובדוק אם $C(7,-1,15)$ עליו.`, [
      r`וקטור כיוון: $\overrightarrow{AB}=(2,-1,4)$.`,
      r`$\underline x=(1,2,3)+t(2,-1,4)$.`,
      r`$1+2t=7$ נותן $t=3$. בודקים: $2-3=-1$ ו-$3+12=15$. מתאים.`,
      r`**תשובה:** $\underline x=(1,2,3)+t(2,-1,4)$, והנקודה $C$ על הישר.`,
    ], "u5"),
    easy("mutual", r`קבע את המצב ההדדי של הישרים $\underline x=(1,0,2)+t(1,2,-1)$ ו-$\underline x=(3,4,1)+s(2,4,-2)$.`, [
      r`$(2,4,-2)=2(1,2,-1)$, ולכן הכיוונים מקבילים.`,
      r`בודקים אם $(3,4,1)$ על הישר הראשון: $1+t=3$ נותן $t=2$, אבל $2-t=0\neq1$.`,
      r`**תשובה:** הישרים מקבילים ולא מתלכדים.`,
    ], "u5"),
    medium("skew", r`קבע את המצב ההדדי של הישרים $\underline x=(1,1,0)+t(1,2,1)$ ו-$\underline x=(4,1,5)+s(1,-2,2)$.`, [
      r`משווים שיעורים: $1+t=4+s$, $1+2t=1-2s$, $t=5+2s$.`,
      r`מהשנייה $t=-s$. מציבים בראשונה: $1-s=4+s$, ולכן $s=-1.5$ ו-$t=1.5$.`,
      r`בודקים בשלישית: $5+2\cdot(-1.5)=2\neq1.5$. אין פתרון משותף.`,
      r`הכיוונים $(1,2,1)$ ו-$(1,-2,2)$ לא מקבילים.`,
      r`**תשובה:** הישרים מצטלבים, ואין להם נקודת חיתוך.`,
    ], "u5"),
    medium("meet", r`הישרים $\underline x=(2,0,1)+t(1,1,2)$ ו-$\underline x=(0,4,m)+s(2,-1,1)$ נחתכים. מצא את $m$ ואת נקודת החיתוך.`, [
      r`$2+t=2s$ ו-$t=4-s$.`,
      r`$6-s=2s$, ולכן $s=2$ ו-$t=2$.`,
      r`שיעור $z$: $1+4=m+2$, ולכן $m=3$.`,
      r`**תשובה:** $m=3$, והנקודה $(4,2,5)$.`,
    ], "u5"),
    hard("distance-point", r`מצא את המרחק של הנקודה $P(4,1,4)$ מהישר $\underline x=(1,0,0)+t(1,2,2)$, ואת הנקודה על הישר שהכי קרובה אליה.`, [
      r`נקודה על הישר: $Q(1+t,2t,2t)$. $\overrightarrow{PQ}=(t-3,2t-1,2t-4)$.`,
      r`$PQ$ מאונך לישר: $(t-3)+2(2t-1)+2(2t-4)=0$, ולכן $9t=13$ ו-$t=\frac{13}9$.`,
      r`$\overrightarrow{PQ}=\left(-\frac{14}9,\frac{17}9,-\frac{10}9\right)$, ואורכו $\frac{\sqrt{196+289+100}}9=\frac{\sqrt{585}}9$.`,
      r`**תשובה:** $Q\left(\frac{22}9,\frac{26}9,\frac{26}9\right)$, והמרחק $\frac{\sqrt{65}}{3}\approx2.69$.`,
    ], "u5"),
  ]),
  ...about("vec.planes", [
    easy("normal", r`מצא את משוואת המישור שעובר בנקודה $(1,2,-1)$ ומאונך לווקטור $(3,-1,2)$.`, [
      r`הווקטור הוא הנורמל, ולכן המישור הוא $3x-y+2z+d=0$.`,
      r`מציבים את הנקודה: $3-2-2+d=0$, ולכן $d=1$.`,
      r`**תשובה:** $3x-y+2z+1=0$.`,
    ], "u5"),
    easy("distance", r`מצא את המרחק של הנקודה $(3,1,2)$ מהמישור $2x-y+2z-3=0$.`, [
      r`$$d=\frac{|6-1+4-3|}{\sqrt{4+1+4}}=\frac63$$`,
      r`**תשובה:** $2$.`,
    ], "u5"),
    medium("three-points", r`מצא את משוואת המישור שעובר בנקודות $A(1,0,0)$, $B(0,2,0)$, $C(0,0,3)$, ואת נפח הפירמידה $OABC$.`, [
      r`המישור $ax+by+cz=1$, והנקודות על הצירים נותנות $a=1$, $b=\frac12$, $c=\frac13$.`,
      r`כופלים ב-$6$: $6x+3y+2z=6$.`,
      r`$OA,OB,OC$ מאונכים זה לזה, ולכן $V=\frac13\cdot\frac{1\cdot2}{2}\cdot3=1$.`,
      r`**תשובה:** $6x+3y+2z-6=0$, והנפח $1$.`,
    ], "u5"),
    medium("line-plane", r`מצא את נקודת החיתוך של הישר $\underline x=(1,-1,2)+t(2,1,1)$ עם המישור $x+2y-z+5=0$, ואת הזווית ביניהם.`, [
      r`מציבים: $(1+2t)+2(-1+t)-(2+t)+5=0$, כלומר $3t+2=0$ ו-$t=-\frac23$.`,
      r`הנקודה: $\left(-\frac13,-\frac53,\frac43\right)$.`,
      r`$\sin\alpha=\frac{|2+2-1|}{\sqrt6\cdot\sqrt6}=\frac12$.`,
      r`**תשובה:** $\left(-\frac13,-\frac53,\frac43\right)$, והזווית $30^\circ$.`,
    ], "u5"),
    hard("two-planes", r`מצא את הזווית בין המישורים $x+y+z=3$ ו-$x-y+2z=2$, ואת ישר החיתוך שלהם.`, [
      r`$\cos\alpha=\frac{|1-1+2|}{\sqrt3\cdot\sqrt6}=\frac{2}{3\sqrt2}$, ולכן $\alpha\approx61.87^\circ$.`,
      r`מחברים את המשוואות: $2x+3z=5$. נסמן $z=2t+1$: $x=1-3t$.`,
      r`$y=3-x-z=1+t$.`,
      r`**תשובה:** $61.87^\circ$, והישר $\underline x=(1,1,1)+t(-3,1,2)$.`,
    ], "u5"),
    hard("contains-line", r`מצא את משוואת המישור שמכיל את הישר $\underline x=(1,0,2)+t(1,1,0)$ ואת הנקודה $(2,3,4)$, ואת מרחקו מהראשית.`, [
      r`שני כיוונים במישור: $(1,1,0)$ ו-$(2,3,4)-(1,0,2)=(1,3,2)$.`,
      r`הנורמל $(a,b,c)$ מאונך לשניהם: $a+b=0$ ו-$a+3b+2c=0$. עבור $a=1$: $b=-1$, $c=1$.`,
      r`$x-y+z+d=0$, ומציבים $(1,0,2)$: $d=-3$.`,
      r`**תשובה:** $x-y+z-3=0$, והמרחק $\frac{3}{\sqrt3}=\sqrt3$.`,
    ], "u5"),
  ]),
];

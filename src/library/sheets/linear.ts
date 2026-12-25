import { group, sheet } from "./types";

const r = String.raw;

export default [
  sheet("determinants", "דטרמיננטות", ["al"], "דטרמיננטה, קרמר, פיתוח לפי שורה, מינור", [
    group("חישוב", [
      ["מסדר 2", r`\begin{vmatrix}a&b\\c&d\end{vmatrix}=ad-bc`],
      ["פיתוח לפי שורה i", r`\det A=\sum_{j=1}^n(-1)^{i+j}a_{ij}M_{ij}`],
      ["משולשית", r`\det A=a_{11}a_{22}\cdots a_{nn}`],
    ]),
    group("פעולות שורה", [
      ["החלפת שורות", r`\det\to-\det`],
      ["כפל שורה בסקלר", r`\det\to\lambda\det`],
      ["הוספת כפולה של שורה אחרת", r`\det\to\det`],
    ]),
    group("תכונות", [
      r`\det(AB)=\det A\cdot\det B`,
      r`\det A^T=\det A`,
      r`\det A^{-1}=\frac1{\det A}`,
      r`\det(\lambda A)=\lambda^n\det A`,
      ["קרמר", r`x_i=\frac{\det A_i}{\det A}\quad(\det A\ne0)`],
    ]),
  ]),
  sheet("matrices", "מטריצות והופכית", ["al"], "הופכית, שחלוף, עקבה, הפיכה, תנאים שקולים, דרגה", [
    group("הופכית", [
      ["מסדר 2", r`\begin{pmatrix}a&b\\c&d\end{pmatrix}^{-1}=\frac1{ad-bc}\begin{pmatrix}d&-b\\-c&a\end{pmatrix}`],
      ["בדירוג", r`(A\mid I)\to(I\mid A^{-1})`],
      ["דרך המצורפת", r`A^{-1}=\frac1{\det A}\operatorname{adj}A`],
      ["של מכפלה", r`(AB)^{-1}=B^{-1}A^{-1}`],
    ]),
    group("שחלוף ועקבה", [
      r`(AB)^T=B^TA^T`,
      r`(A^{-1})^T=(A^T)^{-1}`,
      r`\operatorname{tr}(AB)=\operatorname{tr}(BA)`,
      r`\operatorname{tr}(A+B)=\operatorname{tr}A+\operatorname{tr}B`,
    ]),
    group("תנאים שקולים להפיכות של A מסדר n", [
      r`\det A\ne0`,
      r`\operatorname{rank}A=n`,
      ["למערכת ההומוגנית רק הפתרון הטריוויאלי", r`Ax=0\Rightarrow x=0`],
      ["לכל b פתרון יחיד", r`Ax=b`],
      ["0 אינו ערך עצמי", r`\lambda\ne0`],
    ]),
    group("מספר הפתרונות של Ax=b עם n נעלמים", [
      ["אין פתרון", r`\operatorname{rank}A<\operatorname{rank}(A\mid b)`],
      ["פתרון יחיד", r`\operatorname{rank}A=\operatorname{rank}(A\mid b)=n`],
      ["אינסוף, מעל שדה אינסופי", r`\operatorname{rank}A=\operatorname{rank}(A\mid b)<n`],
    ]),
  ]),
  sheet("spaces", "מרחבים והעתקות", ["al"], "ממד, בסיס, גרעין, תמונה, משפט הממדים, מטריצה מייצגת", [
    group("ממדים", [
      ["משפט הממדים", r`\dim(U+W)=\dim U+\dim W-\dim(U\cap W)`],
      ["גרעין ותמונה", r`\dim V=\dim\ker T+\dim\operatorname{Im}T`],
      ["מטריצה עם n עמודות", r`n=\operatorname{rank}A+\dim\ker A`],
    ]),
    group("העתקות", [
      ["לינאריות", r`T(\alpha u+\beta v)=\alpha T(u)+\beta T(v)`],
      ["חד-חד ערכית", r`\ker T=\{0\}`],
      ["על", r`\operatorname{Im}T=W`],
      ["מטריצה מייצגת", r`[T(v)]_C=[T]^B_C\,[v]_B`],
      ["מעבר בסיס", r`[T]_{B'}=P^{-1}[T]_BP`],
    ]),
  ]),
  sheet("eigen", "ערכים עצמיים ולכסון", ["al"], "ערך עצמי, וקטור עצמי, פולינום אופייני, דמיון, ז'ורדן, קיילי המילטון", [
    group("ערכים עצמיים", [
      ["הגדרה", r`Av=\lambda v,\quad v\ne0`],
      ["הפולינום האופייני", r`p_A(\lambda)=\det(A-\lambda I)`],
      ["מרחב עצמי", r`V_\lambda=\ker(A-\lambda I)`],
      ["סכום ומכפלה", r`\operatorname{tr}A=\sum\lambda_i,\quad\det A=\prod\lambda_i`],
      ["מסדר 2", r`p_A(\lambda)=\lambda^2-\operatorname{tr}(A)\lambda+\det A`],
    ]),
    group("לכסון", [
      ["הצורה", r`A=PDP^{-1}`],
      ["חזקה", r`A^n=PD^nP^{-1}`],
      ["הריבויים", r`1\le\dim V_\lambda\le m_\lambda`],
      ["לכסינה כשהפולינום מתפרק לגורמים לינאריים, ולכל ערך עצמי", r`\dim V_\lambda=m_\lambda`],
      ["קיילי-המילטון", r`p_A(A)=0`],
    ]),
    group("ז'ורדן", [
      ["מספר הבלוקים של λ", r`\dim\ker(A-\lambda I)`],
      ["מספר הבלוקים בגודל k ומעלה", r`\operatorname{rank}(A-\lambda I)^{k-1}-\operatorname{rank}(A-\lambda I)^k`],
    ]),
  ]),
  sheet("inner", "מכפלה פנימית", ["al"], "גרם שמידט, נורמה, קושי שוורץ, היטל, אורתוגונלי, אורתונורמלי, אוניטרית", [
    group("הגדרות", [
      ["נורמה", r`\|v\|=\sqrt{\langle v,v\rangle}`],
      ["זווית, מעל הממשיים", r`\cos\theta=\frac{\langle u,v\rangle}{\|u\|\,\|v\|}`],
      ["אורתוגונליים", r`\langle u,v\rangle=0`],
    ]),
    group("אי-שוויונות", [
      ["קושי-שוורץ", r`|\langle u,v\rangle|\le\|u\|\,\|v\|`],
      ["המשולש", r`\|u+v\|\le\|u\|+\|v\|`],
      ["פיתגורס, כשהם אורתוגונליים", r`\|u+v\|^2=\|u\|^2+\|v\|^2`],
    ]),
    group("היטל וגרם-שמידט", [
      ["היטל על וקטור", r`\operatorname{proj}_uv=\frac{\langle v,u\rangle}{\langle u,u\rangle}u`],
      ["גרם-שמידט", r`w_k=v_k-\sum_{i=1}^{k-1}\frac{\langle v_k,w_i\rangle}{\langle w_i,w_i\rangle}w_i`],
      ["נרמול בסוף", r`e_k=\frac{w_k}{\|w_k\|}`],
      ["משלים אורתוגונלי", r`\dim U+\dim U^\perp=\dim V`],
    ]),
    group("מטריצות", [
      ["אורתוגונלית", r`Q^TQ=I`],
      ["סימטרית ממשית", r`A=QDQ^T`],
    ]),
  ]),
  sheet("vectors", "וקטורים, ישר ומישור", ["u5", "al"], "מכפלה סקלרית, מכפלה וקטורית, מרחק, זווית, הצגה פרמטרית, מישור", [
    group("מכפלות", [
      ["סקלרית", r`\underline u\cdot\underline v=u_1v_1+u_2v_2+u_3v_3=|\underline u||\underline v|\cos\alpha`],
      ["אורך", r`|\underline u|=\sqrt{u_1^2+u_2^2+u_3^2}`],
      ["וקטורית", r`\underline u\times\underline v=\begin{vmatrix}\hat x&\hat y&\hat z\\u_1&u_2&u_3\\v_1&v_2&v_3\end{vmatrix}`],
      ["שטח מקבילית", r`S=|\underline u\times\underline v|`],
      ["נפח מקבילון", r`V=|(\underline u\times\underline v)\cdot\underline w|`],
    ]),
    group("הצגות", [
      ["ישר דרך A", r`\underline x=\underline a+t\,\underline u`],
      ["מישור דרך A", r`\underline x=\underline a+t\,\underline u+s\,\underline v`],
      ["משוואת מישור", r`ax+by+cz+d=0,\quad\underline n=(a,b,c)`],
    ]),
    group("זוויות", [
      ["בין ישרים", r`\cos\alpha=\frac{|\underline u\cdot\underline v|}{|\underline u||\underline v|}`],
      ["בין ישר למישור", r`\sin\alpha=\frac{|\underline u\cdot\underline n|}{|\underline u||\underline n|}`],
      ["בין מישורים", r`\cos\alpha=\frac{|\underline{n_1}\cdot\underline{n_2}|}{|\underline{n_1}||\underline{n_2}|}`],
    ]),
    group("מרחקים", [
      ["נקודה ממישור", r`d=\frac{|ax_0+by_0+cz_0+d|}{\sqrt{a^2+b^2+c^2}}`],
      ["נקודה P מישר דרך A", r`d=\frac{|\overrightarrow{AP}\times\underline u|}{|\underline u|}`],
      ["ישרים מצטלבים דרך A ו-B", r`d=\frac{|\overrightarrow{AB}\cdot(\underline u\times\underline v)|}{|\underline u\times\underline v|}`],
    ]),
  ]),
];

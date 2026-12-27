/** The "/" menu of the paragraph editor: symbols, structures and ready-made sentences. */
export interface SlashCommand {
  id: string;
  label: string;
  keywords: string[];
  group: "text" | "calc" | "sets" | "greek" | "vectors" | "formulas";
  /** Inserted outside $…$ as is; without it, `latex` is wrapped in $…$. "|" marks the caret. */
  text?: string;
  /** Inserted inside $…$. "|" marks the caret (use \vert for a bar). */
  latex?: string;
}

export const SLASH_GROUPS: Record<SlashCommand["group"], string> = {
  text: "תבניות",
  calc: "חדו״א ומבנה",
  sets: "קבוצות ולוגיקה",
  greek: "אותיות יווניות",
  vectors: "וקטורים ומטריצות",
  formulas: "נוסחאות מהפאנל",
};

const r = String.raw;

const GREEK: [string, string, string][] = [
  ["alpha", "אלפא", "α"], ["beta", "בטא", "β"], ["gamma", "גמא", "γ"], ["delta", "דלתא", "δ"], ["varepsilon", "אפסילון", "ε"],
  ["theta", "תטא", "θ"], ["lambda", "למבדא", "λ"], ["mu", "מיו", "μ"], ["pi", "פאי", "π"], ["rho", "רו", "ρ"], ["sigma", "סיגמא", "σ"],
  ["varphi", "פי", "φ"], ["omega", "אומגה", "ω"], ["Delta", "דלתא גדולה", "Δ"], ["Sigma", "סיגמא גדולה", "Σ"], ["Omega", "אומגה גדולה", "Ω"],
];

const SETS: [string, string, string, string][] = [
  ["in", "שייך", r`\in`, "∈"], ["notin", "לא שייך", r`\notin`, "∉"], ["forall", "לכל", r`\forall`, "∀"], ["exists", "קיים", r`\exists`, "∃"],
  ["cup", "איחוד", r`\cup`, "∪"], ["cap", "חיתוך", r`\cap`, "∩"], ["subset", "מוכל", r`\subseteq`, "⊆"], ["subsetneq", "מוכל ממש", r`\subset`, "⊂"], ["setminus", "הפרש קבוצות", r`\setminus`, "∖"], ["empty", "קבוצה ריקה", r`\emptyset`, "∅"],
  ["RR", "ממשיים", r`\mathbb{R}`, "ℝ"], ["NN", "טבעיים", r`\mathbb{N}`, "ℕ"], ["ZZ", "שלמים", r`\mathbb{Z}`, "ℤ"], ["QQ", "רציונליים", r`\mathbb{Q}`, "ℚ"], ["CC", "מרוכבים", r`\mathbb{C}`, "ℂ"],
  ["implies", "גורר", r`\Rightarrow`, "⇒"], ["iff", "אם ורק אם", r`\Leftrightarrow`, "⇔"], ["ne", "שונה", r`\neq`, "≠"], ["le", "קטן שווה", r`\le`, "≤"],
  ["ge", "גדול שווה", r`\ge`, "≥"], ["approx", "בערך", r`\approx`, "≈"], ["pm", "פלוס מינוס", r`\pm`, "±"], ["infty", "אינסוף", r`\infty`, "∞"],
  ["perp", "מאונך", r`\perp`, "⟂"], ["parallel", "מקביל", r`\parallel`, "∥"], ["angle", "זווית", r`\sphericalangle`, "∢"], ["triangle", "משולש", r`\triangle`, "△"],
  ["deg", "מעלות", r`^{\circ}`, "°"],
];

/** Empty rows × columns matrix, each cell filled with `cell` and the first one with `first`. */
export function matrixLatex(rows: number, cols: number, first = "|", cell = " "): string {
  const line = (r0: number) => Array.from({ length: cols }, (_, c) => (r0 + c === 0 ? first : cell)).join("&");
  return `\\begin{pmatrix}${Array.from({ length: rows }, (_, i) => line(i)).join("\\\\")}\\end{pmatrix}`;
}

export const SLASH_COMMANDS: SlashCommand[] = [
  { id: "def", label: "הגדרה", keywords: ["definition", "def"], group: "text", text: "**הגדרה.** |" },
  { id: "thm", label: "משפט", keywords: ["theorem", "thm"], group: "text", text: "**משפט.** |" },
  { id: "lemma", label: "למה", keywords: ["lemma"], group: "text", text: "**למה.** |" },
  { id: "claim", label: "טענה", keywords: ["claim"], group: "text", text: "**טענה.** |" },
  { id: "example", label: "דוגמה", keywords: ["example"], group: "text", text: "**דוגמה.** |" },
  { id: "remark", label: "הערה", keywords: ["remark"], group: "text", text: "**הערה.** |" },
  { id: "proof", label: "הוכחה", keywords: ["proof"], group: "text", text: "**הוכחה.** |\n\nמ.ש.ל." },
  { id: "given", label: "נתון / צריך להוכיח", keywords: ["given", "נתון", "צל"], group: "text", text: "**נתון:** |\n**צ״ל:** " },
  { id: "solution", label: "פתרון", keywords: ["solution"], group: "text", text: "**פתרון.** |" },
  { id: "answer", label: "תשובה", keywords: ["answer"], group: "text", text: "**תשובה:** |" },
  { id: "warning", label: "שים לב", keywords: ["note", "warning", "הערה"], group: "text", text: "**שים לב:** |" },
  {
    id: "induction",
    label: "הוכחה באינדוקציה",
    keywords: ["induction"],
    group: "text",
    text: "**בסיס.** עבור $n=1$: |\n\n**הנחה.** נניח שהטענה נכונה עבור $n=k$: \n\n**צעד.** נוכיח עבור $n=k+1$: \n\nלפי עקרון האינדוקציה הטענה נכונה לכל $n$ טבעי.",
  },
  {
    id: "eps-delta",
    label: "הגדרת הגבול של פונקציה",
    keywords: ["epsilon", "delta", "אפסילון", "דלתא"],
    group: "text",
    text: r`לכל $\varepsilon>0$ קיים $\delta>0$ כך שלכל $x$ המקיים $0<\vert x-a\vert<\delta$ מתקיים $\vert f(x)-L\vert<\varepsilon$`,
  },
  {
    id: "eps-N",
    label: "הגדרת הגבול של סדרה",
    keywords: ["epsilon", "sequence", "אפסילון"],
    group: "text",
    text: r`לכל $\varepsilon>0$ קיים $N\in\mathbb{N}$ כך שלכל $n>N$ מתקיים $\vert a_n-L\vert<\varepsilon$`,
  },
  {
    id: "eps-N-proof",
    label: "הוכחת גבול סדרה לפי ההגדרה",
    keywords: ["epsilon", "אפסילון", "סדרה"],
    group: "text",
    text: "**הוכחה.** יהי $\\varepsilon>0$. נבחר $N=$ |\n\nיהי $n>N$. אז $\\left\\vert a_n-L\\right\\vert\\le$ \n\nלכן $\\left\\vert a_n-L\\right\\vert<\\varepsilon$, כנדרש.",
  },
  {
    id: "eps-delta-proof",
    label: "הוכחת גבול פונקציה לפי ההגדרה",
    keywords: ["epsilon", "delta", "אפסילון", "דלתא"],
    group: "text",
    text: "**הוכחה.** יהי $\\varepsilon>0$. נבחר $\\delta=$ |\n\nיהי $x$ כך ש-$0<\\left\\vert x-a\\right\\vert<\\delta$. אז $\\left\\vert f(x)-L\\right\\vert=$ \n\nלכן $\\left\\vert f(x)-L\\right\\vert<\\varepsilon$, כנדרש.",
  },
  {
    id: "ivt",
    label: "שימוש בערך הביניים",
    keywords: ["bolzano", "ערך הביניים", "שורש"],
    group: "text",
    text: "נגדיר $h(x)=$ |\n\n$h$ רציפה ב-$[a,b]$ כי \n\n$h(a)<0$ ו-$h(b)>0$.\n\nלפי משפט ערך הביניים קיים $c\\in(a,b)$ כך ש-$h(c)=0$.",
  },
  {
    id: "mvt",
    label: "שימוש במשפט לגרנז'",
    keywords: ["lagrange", "rolle", "לגרנז", "רול"],
    group: "text",
    text: "נגדיר $f(t)=$ |\n\n$f$ רציפה ב-$[a,b]$ וגזירה ב-$(a,b)$ כי \n\nלפי משפט לגרנז' קיים $c\\in(a,b)$ כך ש-$f'(c)=\\frac{f(b)-f(a)}{b-a}$.",
  },
  {
    id: "taylor-rest",
    label: "פיתוח טיילור עם שארית",
    keywords: ["maclaurin", "טיילור", "מקלורן"],
    group: "text",
    text: "$f(x)=T_n(x)+R_n(x)$, כאשר $T_n(x)=$ |\n\nקיים $c$ בין $a$ ל-$x$ כך ש-$R_n(x)=\\frac{f^{(n+1)}(c)}{(n+1)!}(x-a)^{n+1}$.\n\nחסם: $\\left\\vert R_n(x)\\right\\vert\\le$ ",
  },
  {
    id: "ibp",
    label: "אינטגרציה בחלקים",
    keywords: ["parts", "חלקים"],
    group: "text",
    text: "$u=$ |, $v'=$ \n\n$u'=$ , $v=$ \n\n$$\\int uv'\\,dx=uv-\\int u'v\\,dx$$",
  },
  {
    id: "dist",
    label: "משתנה מקרי והתפלגות",
    keywords: ["distribution", "התפלגות", "משתנה מקרי"],
    group: "text",
    text: "נסמן ב-$X$ את |\n\n$X\\sim$ , כי \n\n$P(X=k)=$ \n\n$E(X)=$ , $V(X)=$ ",
  },
  {
    id: "cdf",
    label: "טרנספורמציה דרך CDF",
    keywords: ["transform", "מצטברת", "צפיפות"],
    group: "text",
    text: "**התחום של** $Y$: |\n\n$F_Y(y)=P(Y\\le y)=$ \n\n$f_Y(y)=F_Y'(y)=$ ",
  },
  {
    id: "mle",
    label: "אומד נראות מרבית",
    keywords: ["likelihood", "נראות", "אנמ", "אומד"],
    group: "text",
    text: "$L(\\theta)=\\prod_{i=1}^{n}f(x_i;\\theta)=$ |\n\n$\\ell(\\theta)=\\ln L(\\theta)=$ \n\n$\\ell'(\\theta)=$ $=0$\n\n$\\hat{\\theta}=$ \n\n**בדיקה שזה מקסימום:** ",
  },
  {
    id: "ci",
    label: "רווח סמך",
    keywords: ["confidence", "interval", "רווח", "סמך"],
    group: "text",
    text: "**הפרמטר:** |\n\n**הערך הקריטי:** \n\n$\\overline{x}\\pm t_{n-1,\\,1-\\alpha/2}\\cdot\\frac{S}{\\sqrt{n}}=$ \n\n**מסקנה:** ברמת סמך של $95\\%$ ",
  },
  {
    id: "test",
    label: "בדיקת השערות",
    keywords: ["hypothesis", "השערה", "מובהקות", "מבחן"],
    group: "text",
    text: "$H_0:\\ $ |\n$H_1:\\ $ \n$\\alpha=0.05$\n\n**המבחן וההנחות:** \n\n**הסטטיסטי:** \n\n**אזור הדחייה:** \n\n**מסקנה:** ",
  },
  { id: "display", label: "נוסחה בשורה נפרדת", keywords: ["display", "$$", "equation"], group: "text", text: "\n$$|$$\n" },

  { id: "frac", label: "שבר", keywords: ["fraction"], group: "calc", latex: r`\frac{|}{}` },
  { id: "sqrt", label: "שורש", keywords: ["root"], group: "calc", latex: r`\sqrt{|}` },
  { id: "power", label: "חזקה", keywords: ["exponent"], group: "calc", latex: r`x^{|}` },
  { id: "abs", label: "ערך מוחלט", keywords: ["absolute"], group: "calc", latex: r`\left\vert |\right\vert` },
  { id: "lim", label: "גבול", keywords: ["limit"], group: "calc", latex: r`\lim_{x\to |}` },
  { id: "limplus", label: "גבול מימין", keywords: ["limit", "right"], group: "calc", latex: r`\lim_{x\to |^{+}}` },
  { id: "limminus", label: "גבול משמאל", keywords: ["limit", "left"], group: "calc", latex: r`\lim_{x\to |^{-}}` },
  { id: "limn", label: "גבול של סדרה", keywords: ["limit", "sequence"], group: "calc", latex: r`\lim_{n\to\infty} |` },
  { id: "derivative", label: "נגזרת", keywords: ["f'"], group: "calc", latex: r`f'(x)=|` },
  { id: "int", label: "אינטגרל", keywords: ["integral"], group: "calc", latex: r`\int |\,dx` },
  { id: "dint", label: "אינטגרל מסוים", keywords: ["integral", "definite"], group: "calc", latex: r`\int_{|}^{}\,dx` },
  { id: "sum", label: "סכום", keywords: ["sigma"], group: "calc", latex: r`\sum_{k=1}^{n}|` },
  { id: "partial", label: "נגזרת חלקית", keywords: ["derivative"], group: "calc", latex: r`\frac{\partial |}{\partial x}` },
  { id: "series", label: "טור אינסופי", keywords: ["sum"], group: "calc", latex: r`\sum_{n=1}^{\infty} |` },
  { id: "prod", label: "מכפלה", keywords: ["product"], group: "calc", latex: r`\prod_{k=1}^{n}|` },
  { id: "taylor", label: "פולינום טיילור", keywords: ["polynomial"], group: "calc", latex: r`\sum_{k=0}^{n} \frac{f^{(k)}(a)}{k!}(x-a)^{k}` },
  { id: "sup", label: "סופרמום", keywords: ["supremum", "חסם עליון"], group: "calc", latex: r`\sup |` },
  { id: "inf", label: "אינפימום", keywords: ["infimum", "חסם תחתון"], group: "calc", latex: r`\inf |` },
  { id: "floor", label: "ערך שלם תחתון", keywords: ["integer"], group: "calc", latex: r`\lfloor |\rfloor` },
  { id: "ceil", label: "ערך שלם עליון", keywords: ["integer"], group: "calc", latex: r`\lceil |\rceil` },
  { id: "nroot", label: "שורש מסדר n", keywords: ["root"], group: "calc", latex: r`\sqrt[n]{|}` },
  { id: "log", label: "לוגריתם", keywords: ["logarithm"], group: "calc", latex: r`\log_{|}` },
  { id: "binom", label: "מקדם בינומי", keywords: ["choose", "nCr"], group: "calc", latex: r`\binom{n}{|}` },
  { id: "cases", label: "מערכת", keywords: ["system"], group: "calc", latex: r`\begin{cases}|\\ \end{cases}` },
  { id: "arrow", label: "שואף", keywords: ["to"], group: "calc", latex: r`\to` },

  { id: "vec", label: "וקטור", keywords: ["vector"], group: "vectors", latex: r`\vec{|}` },
  { id: "ab", label: "וקטור בין נקודות", keywords: ["AB"], group: "vectors", latex: r`\overrightarrow{|}` },
  { id: "column", label: "וקטור עמודה", keywords: ["column"], group: "vectors", latex: r`\begin{pmatrix}|\\ \\ \end{pmatrix}` },
  { id: "matrix2", label: "מטריצה 2×2", keywords: ["matrix"], group: "vectors", latex: r`\begin{pmatrix}|& \\ & \end{pmatrix}` },
  { id: "matrix3", label: "מטריצה 3×3", keywords: ["matrix"], group: "vectors", latex: r`\begin{pmatrix}|& & \\ & & \\ & & \end{pmatrix}` },
  { id: "matrix", label: "מטריצה בגודל אחר, למשל /3x4", keywords: ["size", "גודל"], group: "vectors", latex: r`\begin{pmatrix}|& & \\ & & \end{pmatrix}` },
  { id: "det", label: "דטרמיננטה", keywords: ["determinant"], group: "vectors", latex: r`\begin{vmatrix}|& \\ & \end{vmatrix}` },
  { id: "transpose", label: "מטריצה משוחלפת", keywords: ["שחלוף"], group: "vectors", latex: r`A^{T}` },
  { id: "inverse", label: "מטריצה הופכית", keywords: ["inv"], group: "vectors", latex: r`A^{-1}` },
  { id: "rank", label: "דרגה", keywords: [], group: "vectors", latex: r`\operatorname{rank} |` },
  { id: "tr", label: "עקבה", keywords: ["trace"], group: "vectors", latex: r`\operatorname{tr} |` },
  { id: "ker", label: "גרעין", keywords: ["kernel"], group: "vectors", latex: r`\ker |` },
  { id: "Im", label: "תמונה", keywords: ["image"], group: "vectors", latex: r`\operatorname{Im} |` },
  { id: "span", label: "פרישה", keywords: [], group: "vectors", latex: r`\operatorname{span}\left\{|\right\}` },
  { id: "dim", label: "מימד", keywords: ["dimension", "ממד"], group: "vectors", latex: r`\dim |` },
  { id: "eigen", label: "ערך עצמי", keywords: ["eigenvalue", "וקטור עצמי"], group: "vectors", latex: r`Av=\lambda v` },
  { id: "norm", label: "נורמה", keywords: ["length"], group: "vectors", latex: r`\lVert |\rVert` },
  { id: "inner", label: "מכפלה פנימית", keywords: ["dot", "product"], group: "vectors", latex: r`\langle |, \rangle` },
  { id: "hat", label: "כובע", keywords: [], group: "vectors", latex: r`\hat{|}` },
  { id: "bar", label: "צמוד", keywords: ["conjugate", "overline"], group: "vectors", latex: r`\overline{|}` },
  { id: "cis", label: "cis", keywords: ["polar", "קוטבי"], group: "vectors", latex: r`\operatorname{cis}\left(|\right)` },

  ...SETS.map(([id, label, latex, text]): SlashCommand => ({ id, label, keywords: [], group: "sets", latex, text })),
  ...GREEK.map(([id, label, text]): SlashCommand => ({ id, label, keywords: [], group: "greek", latex: `\\${id}`, text })),
];

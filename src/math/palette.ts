/** Template buttons of the equation editor. `#0` = current selection, `#?` = empty placeholder (MathLive syntax). */
export interface PaletteItem {
  label: string;
  latex: string;
  hint?: string;
}

const r = String.raw;

export const PALETTE: { id: string; title: string; items: PaletteItem[] }[] = [
  {
    id: "basic",
    title: "בסיסי",
    items: [
      { label: "a⁄b", latex: r`\frac{#0}{#?}`, hint: "שבר (או הקלדת /)" },
      { label: "xⁿ", latex: "#0^{#?}", hint: "חזקה (או הקלדת ^)" },
      { label: "xₙ", latex: "#0_{#?}", hint: "אינדקס (או הקלדת _)" },
      { label: "√", latex: r`\sqrt{#0}`, hint: "שורש (או הקלדת sqrt)" },
      { label: "ⁿ√", latex: r`\sqrt[#?]{#0}`, hint: "שורש מסדר n" },
      { label: "|x|", latex: r`\left|#0\right|`, hint: "ערך מוחלט" },
      { label: "( )", latex: r`\left(#0\right)`, hint: "סוגריים" },
      { label: "{ }", latex: r`\begin{cases}#?\\#?\end{cases}`, hint: "מערכת משוואות" },
      { label: "±", latex: r`\pm` },
      { label: "·", latex: r`\cdot` },
      { label: "≠", latex: r`\neq` },
      { label: "≤", latex: r`\le` },
      { label: "≥", latex: r`\ge` },
      { label: "≈", latex: r`\approx` },
      { label: "⇒", latex: r`\Rightarrow` },
      { label: "⇔", latex: r`\Leftrightarrow` },
    ],
  },
  {
    id: "calc",
    title: "חדו״א",
    items: [
      { label: "f′", latex: "#0'", hint: "נגזרת (תג)" },
      { label: "d/dx", latex: r`\frac{d}{dx}`, hint: "אופרטור הנגזרת" },
      { label: "∫", latex: r`\int #0\,dx`, hint: "אינטגרל לא מסוים" },
      { label: "∫ₐᵇ", latex: r`\int_{#?}^{#?} #0\,dx`, hint: "אינטגרל מסוים" },
      { label: "lim", latex: r`\lim_{x\to #?}`, hint: "גבול" },
      { label: "Σ", latex: r`\sum_{k=#?}^{#?}`, hint: "סכום" },
      { label: "∞", latex: r`\infty`, hint: "אינסוף" },
      { label: "→", latex: r`\to`, hint: "שואף אל" },
      { label: "eˣ", latex: "e^{#?}", hint: "פונקציה מעריכית" },
      { label: "ln", latex: r`\ln` },
      { label: "logₐ", latex: r`\log_{#?}`, hint: "לוגריתם לפי בסיס" },
      { label: "sin", latex: r`\sin` },
      { label: "cos", latex: r`\cos` },
      { label: "tan", latex: r`\tan` },
      { label: "sin²", latex: r`\sin^{2}` },
      { label: "∂", latex: r`\frac{\partial #?}{\partial #?}`, hint: "נגזרת חלקית" },
      { label: "[ ]ₐᵇ", latex: r`\left[#0\right]_{#?}^{#?}`, hint: "הצבת גבולות אינטגרציה" },
      { label: "lim ₙ", latex: r`\lim_{n\to\infty}`, hint: "גבול של סדרה" },
      { label: "Σ∞", latex: r`\sum_{n=1}^{\infty}`, hint: "טור אינסופי" },
      { label: "sup", latex: r`\sup`, hint: "סופרמום" },
      { label: "inf", latex: r`\inf`, hint: "אינפימום" },
      { label: "limsup", latex: r`\limsup_{n\to\infty}`, hint: "גבול עליון" },
      { label: "liminf", latex: r`\liminf_{n\to\infty}`, hint: "גבול תחתון" },
      { label: "o(xⁿ)", latex: r`o\left(x^{#?}\right)`, hint: "או קטן, שארית פאנו" },
    ],
  },
  {
    id: "letters",
    title: "אותיות וקבוצות",
    items: [
      ...(["alpha α", "beta β", "gamma γ", "delta δ", "varepsilon ε", "theta θ", "lambda λ", "mu μ", "pi π", "rho ρ", "sigma σ", "varphi φ", "Delta Δ"].map((x) => {
        const [name, label] = x.split(" ");
        return { label, latex: `\\${name}` };
      })),
      { label: "°", latex: r`#0^{\circ}`, hint: "מעלות" },
      { label: "∢", latex: r`\sphericalangle`, hint: "זווית" },
      { label: "△", latex: r`\triangle`, hint: "משולש" },
      { label: "⟂", latex: r`\perp`, hint: "מאונך" },
      { label: "∥", latex: r`\parallel`, hint: "מקביל" },
      { label: "∀", latex: r`\forall`, hint: "לכל" },
      { label: "∃", latex: r`\exists`, hint: "קיים" },
      { label: "∈", latex: r`\in` },
      { label: "∪", latex: r`\cup` },
      { label: "∩", latex: r`\cap` },
      { label: "ℝ", latex: r`\mathbb{R}` },
      { label: "ℕ", latex: r`\mathbb{N}` },
    ],
  },
  {
    id: "vectors",
    title: "וקטורים ומטריצות",
    items: [
      { label: "v⃗", latex: r`\vec{#0}`, hint: "וקטור" },
      { label: "AB⃗", latex: r`\overrightarrow{#0}`, hint: "וקטור בין שתי נקודות" },
      { label: "u̲", latex: r`\underline{#0}`, hint: "וקטור עם קו תחתון" },
      { label: "z̄", latex: r`\overline{#0}`, hint: "צמוד, או מאורע משלים" },
      { label: "cis", latex: r`\operatorname{cis}\left(#?\right)`, hint: "הצגה קוטבית" },
      { label: "(3×1)", latex: r`\begin{pmatrix}#?\\#?\\#?\end{pmatrix}`, hint: "וקטור עמודה" },
      { label: "(2×2)", latex: r`\begin{pmatrix}#? & #?\\#? & #?\end{pmatrix}`, hint: "מטריצה 2×2" },
      { label: "(3×3)", latex: r`\begin{pmatrix}#? & #? & #?\\#? & #? & #?\\#? & #? & #?\end{pmatrix}`, hint: "מטריצה 3×3" },
      { label: "|2×2|", latex: r`\begin{vmatrix}#? & #?\\#? & #?\end{vmatrix}`, hint: "דטרמיננטה 2×2" },
      { label: "|3×3|", latex: r`\begin{vmatrix}#? & #? & #?\\#? & #? & #?\\#? & #? & #?\end{vmatrix}`, hint: "דטרמיננטה 3×3" },
      { label: "‖v‖", latex: r`\lVert #0 \rVert`, hint: "נורמה" },
      { label: "(ⁿₖ)", latex: r`\binom{#?}{#?}`, hint: "מקדם בינומי" },
    ],
  },
  {
    id: "prob",
    title: "הסתברות",
    items: [
      { label: "P( )", latex: r`P\left(#0\right)`, hint: "הסתברות" },
      { label: "P(A|B)", latex: r`P\left(#?\mid #?\right)`, hint: "הסתברות מותנית" },
      { label: "Ā", latex: r`\overline{#0}`, hint: "מאורע משלים" },
      { label: "(ⁿₖ)", latex: r`\binom{#?}{#?}`, hint: "מקדם בינומי" },
      { label: "E( )", latex: r`E\left(#0\right)`, hint: "תוחלת" },
      { label: "V( )", latex: r`V\left(#0\right)`, hint: "שונות" },
      { label: "Cov", latex: r`\operatorname{Cov}\left(#?,#?\right)`, hint: "שונות משותפת" },
      { label: "ρ", latex: r`\rho`, hint: "מקדם מתאם" },
      { label: "∼", latex: r`\sim`, hint: "מתפלג" },
      { label: "Φ", latex: r`\Phi`, hint: "התפלגות נורמלית סטנדרטית מצטברת" },
      { label: "X̄ₙ", latex: r`\overline{X}_{n}`, hint: "ממוצע מדגם" },
      { label: "Ω", latex: r`\Omega`, hint: "מרחב המדגם" },
    ],
  },
];

/** Words that turn into symbols while typing in the visual field. */
export const EXTRA_SHORTCUTS: Record<string, string> = {
  eps: r`\varepsilon`,
  RR: r`\mathbb{R}`,
  NN: r`\mathbb{N}`,
  ZZ: r`\mathbb{Z}`,
  CC: r`\mathbb{C}`,
  cis: r`\operatorname{cis}`,
  binom: r`\binom{#?}{#?}`,
  bar: r`\overline{#?}`,
};

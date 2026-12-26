import { matrixLatex } from "../para/slashCommands";

/** A symbol or a structure of the writing page. `code` is what is typed after "\", as in Word. */
export interface MathSymbol {
  /** Never changes: the teacher's own shortcuts are kept by it. It's also the shortcut that the symbol starts with. */
  code: string;
  /** What is on the button. */
  label: string;
  name: string;
  /** `#0` is what was selected, `#@` what stands before the caret, `#?` an empty place (MathLive syntax). */
  latex: string;
  /** More words that find it. */
  words: string;
  /** Another way to type it, without "\". */
  typed?: string;
}
export interface SymbolGroup { id: string; title: string; symbols: MathSymbol[] }

const r = String.raw;
type Row = [code: string, label: string, name: string, latex: string, words?: string, typed?: string];
const group = (id: string, title: string, rows: Row[]): SymbolGroup => ({
  id,
  title,
  symbols: rows.map(([code, label, name, latex, words = "", typed]) => ({ code, label, name, latex, words, ...(typed ? { typed } : {}) })),
});
const named = (code: string, label: string, name: string, words = "", typed?: string): Row => [code, label, name, `\\${code}`, words, typed];

export const SYMBOL_GROUPS: SymbolGroup[] = [
  group("structure", "מבנה", [
    ["frac", "a⁄b", "שבר", r`\frac{#0}{#?}`, "fraction חילוק", "/"],
    ["pow", "xⁿ", "חזקה", "#@^{#?}", "power exponent מעריך", "^"],
    ["sub", "xₙ", "אינדקס", "#@_{#?}", "index subscript", "_"],
    ["sqrt", "√", "שורש", r`\sqrt{#0}`, "root"],
    ["cbrt", "∛", "שורש שלישי", r`\sqrt[3]{#0}`, "root"],
    ["root", "ⁿ√", "שורש מסדר n", r`\sqrt[#?]{#0}`, "nroot"],
    ["abs", "|x|", "ערך מוחלט", r`\left|#0\right|`, "absolute", "|"],
    ["paren", "( )", "סוגריים", r`\left(#0\right)`, "brackets", "("],
    ["bracket", "[ ]", "סוגריים מרובעים", r`\left[#0\right]`, "brackets", "["],
    ["cases", "{ =", "מערכת משוואות", r`\begin{cases}#?\\#?\end{cases}`, "system פונקציה מפוצלת"],
    ["binom", "(ⁿₖ)", "מקדם בינומי", r`\binom{#?}{#?}`, "choose nCr"],
    ["bar", "x̄", "קו עליון", r`\overline{#0}`, "overline צמוד ממוצע משלים conjugate"],
    ["hat", "x̂", "כובע", r`\hat{#0}`, "אומד"],
    ["tilde", "x̃", "טילדה", r`\tilde{#0}`],
    ["dot", "ẋ", "נקודה מעל", r`\dot{#0}`, "נגזרת לפי זמן"],
    ["ddot", "ẍ", "שתי נקודות מעל", r`\ddot{#0}`, "נגזרת שנייה תאוצה"],
    ["underbrace", "⏟", "סוגר מתחת", r`\underbrace{#0}_{#?}`],
    ["text", "אב", "טקסט בתוך משוואה", r`\text{#?}`, "text"],
  ]),
  group("calc", "חדו״א", [
    ["int", "∫", "אינטגרל", r`\int #0\,dx`, "integral לא מסוים"],
    ["dint", "∫ₐᵇ", "אינטגרל מסוים", r`\int_{#?}^{#?} #0\,dx`, "definite integral גבולות"],
    ["iint", "∬", "אינטגרל כפול", r`\iint_{#?} #0\,dA`, "double integral"],
    ["iiint", "∭", "אינטגרל משולש", r`\iiint_{#?} #0\,dV`, "triple integral"],
    ["oint", "∮", "אינטגרל מסילתי סגור", r`\oint_{#?} #0`, "line integral קווי"],
    ["lim", "lim", "גבול", r`\lim_{x\to #?}`, "limit"],
    ["limp", "lim⁺", "גבול מימין", r`\lim_{x\to #?^{+}}`, "limit right"],
    ["limm", "lim⁻", "גבול משמאל", r`\lim_{x\to #?^{-}}`, "limit left"],
    ["limn", "limₙ", "גבול של סדרה", r`\lim_{n\to\infty}`, "limit sequence"],
    ["sum", "Σ", "סכום", r`\sum_{k=#?}^{#?}`, "sigma סיגמא"],
    ["series", "Σ∞", "טור אינסופי", r`\sum_{n=1}^{\infty}`, "sum"],
    ["prod", "Π", "מכפלה", r`\prod_{k=#?}^{#?}`, "product"],
    ["prime", "f′", "נגזרת (תג)", "#@'", "derivative", "'"],
    ["ddx", "d/dx", "נגזרת לפי x", r`\frac{d}{dx}`, "derivative"],
    ["dydx", "dy/dx", "נגזרת של y לפי x", r`\frac{dy}{dx}`, "derivative"],
    ["pd", "∂f/∂x", "נגזרת חלקית", r`\frac{\partial #?}{\partial #?}`, "partial derivative"],
    named("partial", "∂", "סימן נגזרת חלקית"),
    named("nabla", "∇", "גרדיאנט", "gradient נבלה"),
    named("infty", "∞", "אינסוף", "infinity"),
    ["to", "→", "שואף אל", r`\to`, "arrow חץ", "->"],
    ["at", "[ ]ₐᵇ", "הצבת גבולות", r`\left[#0\right]_{#?}^{#?}`, "אינטגרל מסוים"],
    named("sup", "sup", "סופרמום", "חסם עליון"),
    named("inf", "inf", "אינפימום", "חסם תחתון"),
  ]),
  group("functions", "פונקציות", [
    ...(["sin סינוס", "cos קוסינוס", "tan טנגנס", "cot קוטנגנס", "arcsin ארקסינוס", "arccos ארקקוסינוס", "arctan ארקטנגנס", "sinh סינוס_היפרבולי", "cosh קוסינוס_היפרבולי", "tanh טנגנס_היפרבולי"]
      .map((x): Row => {
        const [code, name] = x.split(" ");
        return named(code, code, name.replace("_", " "), "טריגונומטריה", code);
      })),
    named("ln", "ln", "לוגריתם טבעי", "log", "ln"),
    ["log", "log", "לוגריתם", r`\log`, "logarithm", "log"],
    ["logb", "logₐ", "לוגריתם לפי בסיס", r`\log_{#?}`, "logarithm base"],
    ["exp", "eˣ", "פונקציה מעריכית", "e^{#?}", "exponential"],
    named("max", "max", "מקסימום", "", "max"),
    named("min", "min", "מינימום", "", "min"),
  ]),
  group("relations", "יחסים ופעולות", [
    ["ne", "≠", "שונה", r`\neq`, "not equal", "!="],
    ["le", "≤", "קטן או שווה", r`\le`, "less", "<="],
    ["ge", "≥", "גדול או שווה", r`\ge`, "greater", ">="],
    ["approx", "≈", "בערך", r`\approx`, "about", "~~"],
    named("equiv", "≡", "שווה זהותית", "שקול מודולו"),
    named("sim", "∼", "דומה, או מתפלג", "similar"),
    named("cong", "≅", "חופף", "congruent"),
    named("propto", "∝", "ביחס ישר", "proportional"),
    ["pm", "±", "פלוס מינוס", r`\pm`, "plus minus", "+-"],
    named("mp", "∓", "מינוס פלוס"),
    ["cdot", "·", "כפל (נקודה)", r`\cdot`, "times multiply", "*"],
    named("times", "×", "כפל (איקס)", "מכפלה וקטורית cross"),
    named("div", "÷", "חילוק", "divide"),
    ["implies", "⇒", "גורר", r`\Rightarrow`, "לכן rightarrow", "=>"],
    ["iff", "⇔", "אם ורק אם", r`\Leftrightarrow`, "שקול", "<=>"],
    named("therefore", "∴", "לכן"),
    named("because", "∵", "כי"),
    ["degree", "°", "מעלות", r`^{\circ}`, "deg"],
    ["angle", "∢", "זווית", r`\sphericalangle`],
    named("triangle", "△", "משולש"),
    named("perp", "⟂", "מאונך", "perpendicular ניצב"),
    named("parallel", "∥", "מקביל"),
    named("cdots", "⋯", "שלוש נקודות", "ldots dots", "..."),
  ]),
  group("greek", "אותיות יווניות", [
    ...(["alpha α אלפא", "beta β בטא", "gamma γ גמא", "delta δ דלתא", "varepsilon ε אפסילון epsilon", "zeta ζ זטא", "eta η אטא", "theta θ תטא", "kappa κ קאפא", "lambda λ למבדא", "mu μ מיו", "nu ν ניו", "xi ξ קסי", "pi π פאי", "rho ρ רו", "sigma σ סיגמא", "tau τ טאו", "varphi φ פי phi", "chi χ כי", "psi ψ פסי", "omega ω אומגה", "Gamma Γ גמא_גדולה", "Delta Δ דלתא_גדולה", "Theta Θ תטא_גדולה", "Lambda Λ למבדא_גדולה", "Pi Π פאי_גדולה", "Sigma Σ סיגמא_גדולה", "Phi Φ פי_גדולה", "Psi Ψ פסי_גדולה", "Omega Ω אומגה_גדולה"]
      .map((x): Row => {
        const [code, label, name, words = ""] = x.split(" ");
        return named(code, label, name.replace("_", " "), words);
      })),
  ]),
  group("sets", "קבוצות ולוגיקה", [
    named("in", "∈", "שייך", "element"),
    named("notin", "∉", "לא שייך"),
    ["subset", "⊆", "מוכל", r`\subseteq`, "תת קבוצה"],
    ["subsetneq", "⊂", "מוכל ממש", r`\subsetneq`],
    named("cup", "∪", "איחוד", "union"),
    named("cap", "∩", "חיתוך", "intersection"),
    ["setminus", "∖", "הפרש קבוצות", r`\setminus`, "minus"],
    ["empty", "∅", "קבוצה ריקה", r`\emptyset`],
    ["set", "{ | }", "קבוצה לפי תנאי", r`\left\{#?\mid #?\right\}`],
    named("forall", "∀", "לכל", "all"),
    named("exists", "∃", "קיים"),
    ["and", "∧", "וגם", r`\land`],
    ["or", "∨", "או", r`\lor`],
    ["not", "¬", "שלילה", r`\neg`, "לא"],
    ...(["R ℝ הממשיים", "N ℕ הטבעיים", "Z ℤ השלמים", "Q ℚ הרציונליים", "C ℂ המרוכבים"].map((x): Row => {
      const [code, label, name] = x.split(" ");
      return [code, label, name, `\\mathbb{${code}}`, `double${code} ${code}${code} מספרים`];
    })),
  ]),
  group("vectors", "וקטורים ומטריצות", [
    ["vec", "v⃗", "וקטור", r`\vec{#0}`, "vector חץ"],
    ["seg", "AB⃗", "וקטור בין שתי נקודות", r`\overrightarrow{#0}`, "overrightarrow"],
    ["underline", "u̲", "קו תחתון", r`\underline{#0}`, "וקטור"],
    ["matrix", "(2×2)", "מטריצה", matrixLatex(2, 2, "#?", "#?"), "matrix"],
    ["matrix3", "(3×3)", "מטריצה 3×3", matrixLatex(3, 3, "#?", "#?"), "matrix"],
    ["column", "(3×1)", "וקטור עמודה", matrixLatex(3, 1, "#?", "#?"), "vector"],
    ["det", "|2×2|", "דטרמיננטה", r`\begin{vmatrix}#?&#?\\#?&#?\end{vmatrix}`, "determinant"],
    ["det3", "|3×3|", "דטרמיננטה 3×3", r`\begin{vmatrix}#?&#?&#?\\#?&#?&#?\\#?&#?&#?\end{vmatrix}`, "determinant"],
    ["transpose", "Aᵀ", "מטריצה משוחלפת", "#@^{T}", "שחלוף"],
    ["inverse", "A⁻¹", "מטריצה הופכית", "#@^{-1}", "inv"],
    ["norm", "‖v‖", "נורמה", r`\left\Vert #0\right\Vert`, "אורך length"],
    ["inner", "⟨u,v⟩", "מכפלה פנימית", r`\langle #0,#?\rangle`, "dot סקלרית"],
    ["rank", "rank", "דרגה", r`\operatorname{rank}`],
    ["ker", "ker", "גרעין", r`\ker`, "kernel"],
    ["Im", "Im", "תמונה", r`\operatorname{Im}`, "image"],
    ["span", "span", "פרישה", r`\operatorname{span}\left\{#?\right\}`],
    ["dim", "dim", "ממד", r`\dim`, "dimension מימד"],
    ["cis", "cis", "הצגה קוטבית", r`\operatorname{cis}\left(#?\right)`, "polar מרוכבים"],
  ]),
  group("chance", "הסתברות", [
    ["prob", "P( )", "הסתברות", r`P\left(#0\right)`, "probability"],
    ["given", "P(A|B)", "הסתברות מותנית", r`P\left(#?\mid #?\right)`, "conditional"],
    ["mid", "|", "בהינתן", r`\mid`],
    ["mean", "E( )", "תוחלת", r`E\left(#0\right)`, "expectation"],
    ["var", "V( )", "שונות", r`V\left(#0\right)`, "variance"],
    ["cov", "Cov", "שונות משותפת", r`\operatorname{Cov}\left(#?,#?\right)`, "covariance"],
    ["normal", "N(μ,σ²)", "התפלגות נורמלית", r`N\left(#?,#?\right)`, "distribution"],
    ["fact", "n!", "עצרת", "#@!", "factorial", "!"],
  ]),
];

export const SYMBOLS: MathSymbol[] = SYMBOL_GROUPS.flatMap((g) => g.symbols);

/** The teacher's own shortcuts: the code of the symbol → what is typed instead. */
export type OwnCodes = Record<string, string>;
export const codeOf = (s: MathSymbol, own: OwnCodes) => own[s.code] ?? s.code;
/** What the button and the legend say. */
export const shortcutOf = (s: MathSymbol, own: OwnCodes) => `\\${codeOf(s, own)}${s.typed ? `  או  ${s.typed}` : ""}`;

/** Why this can't be the shortcut of a symbol, or null. */
export function codeProblem(symbol: MathSymbol, typed: string, own: OwnCodes): string | null {
  const code = typed.trim().replace(/^\\/, "");
  if (!/^[\p{L}][\p{L}\d]*$/u.test(code)) return "קיצור הוא אותיות וספרות בלבד, ומתחיל באות";
  const taken = SYMBOLS.find((s) => s !== symbol && codeOf(s, own) === code);
  return taken ? `\u2066\\${code}\u2069 כבר שייך ל"${taken.name}"` : null;
}

/** The letters that are printed on the same keys, for a word that was typed with a Hebrew keyboard. */
const KEYS: Record<string, string> = Object.fromEntries([..."קראטוןםפשדגכעיחלךזסבהנמצת"].map((c, i) => [c, "ertyuiopasdfghjklzxcvbnm,"[i]]));
export const latinOf = (word: string) => [...word].map((c) => KEYS[c] ?? c).join("");

/** The symbols that fit what was typed after "\" or "/", the best first. */
export function findSymbols(query: string, own: OwnCodes): MathSymbol[] {
  const size = /^([1-9])[x×*ס]([1-9])$/i.exec(query);
  if (size) {
    const [rows, cols] = [Number(size[1]), Number(size[2])];
    return [{ code: query, label: `(${rows}×${cols})`, name: `מטריצה ${rows}×${cols}`, latex: matrixLatex(rows, cols, "#?", "#?"), words: "" }];
  }
  if (!query) return SYMBOLS;
  const typed = /[א-ת]/.test(query) ? [query, latinOf(query)] : [query];
  const score = (s: MathSymbol) => {
    const code = codeOf(s, own);
    let best = 9;
    for (const q of typed) {
      const low = q.toLowerCase();
      const words = `${s.name} ${s.words}`.toLowerCase();
      const at = code === q ? 0
        : s.name === q ? 1
        : code.toLowerCase() === low ? 2
        : code.toLowerCase().startsWith(low) ? 3
        : s.name.startsWith(q) ? 4
        : words.split(/[\s,()]+/).some((w) => w.startsWith(low) || (/^[הו]/.test(w) && w.slice(1).startsWith(low))) || s.name.includes(q) ? 5
        : 9;
      best = Math.min(best, at);
    }
    return best;
  };
  return SYMBOLS.map((s, i) => ({ s, i, at: score(s) })).filter((x) => x.at < 9).sort((a, b) => a.at - b.at || a.i - b.i).map((x) => x.s);
}

/** The symbol whose shortcut, or whole name, is exactly this. */
export function exactSymbol(query: string, own: OwnCodes): MathSymbol | null {
  const [first] = findSymbols(query, own);
  if (!first || !query) return null;
  const typed = [query, latinOf(query)];
  return first.code === query || typed.some((q) => codeOf(first, own) === q || first.name === q) ? first : null;
}

/** Combinations that turn into a symbol while typing in an equation, and the names of the functions. */
export const TYPED: Record<string, string> = Object.fromEntries(
  SYMBOLS.filter((s) => s.typed && (s.typed.length > 1 || s.typed === "*")).map((s) => [s.typed!, s.latex]),
);

/** "/" is a fraction after something that can be divided, and otherwise it opens the menu. `before` is the LaTeX to the left of the caret. */
export function slashIsFraction(before: string): boolean {
  const s = before.trim();
  if (!s) return false;
  if (/\\placeholder\{\}$/.test(s)) return false;
  const command = /\\([a-zA-Z]+)$/.exec(s);
  if (command) return !!GREEK_LIKE.has(command[1]);
  return !/[-+=<>*,;:([{|&^_]$/.test(s);
}
const GREEK_LIKE = new Set([...SYMBOL_GROUPS.find((g) => g.id === "greek")!.symbols.map((s) => s.latex.slice(1)), "infty", "epsilon", "phi", "circ"]);

import { child, isTag, readMarkup, type Tag } from "./markup";

/** Word's equation → LaTeX, the way this board writes it. */

export const NAMES = new Set("sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth ln log lg exp lim max min sup inf det dim ker gcd limsup liminf arg deg Pr".split(" "));
const SIGNS: Record<string, string> = Object.fromEntries(
  String.raw`α \alpha β \beta γ \gamma δ \delta ε \varepsilon ϵ \epsilon ζ \zeta η \eta θ \theta ϑ \vartheta ι \iota κ \kappa λ \lambda μ \mu µ \mu ν \nu ξ \xi π \pi ρ \rho σ \sigma ς \varsigma τ \tau υ \upsilon φ \varphi ϕ \phi χ \chi ψ \psi ω \omega
Γ \Gamma Δ \Delta ∆ \Delta Θ \Theta Λ \Lambda Ξ \Xi Π \Pi Σ \Sigma Υ \Upsilon Φ \Phi Ψ \Psi Ω \Omega
× \times ÷ \div · \cdot ⋅ \cdot ∙ \cdot ± \pm ∓ \mp ∗ * ∘ \circ ° ^{\circ} ≤ \le ≥ \ge ≠ \ne ≈ \approx ≡ \equiv ∼ \sim ≃ \simeq ≅ \cong ∝ \propto ≪ \ll ≫ \gg
→ \to ← \leftarrow ↔ \leftrightarrow ⇒ \Rightarrow ⇐ \Leftarrow ⇔ \Leftrightarrow ⟹ \implies ⟺ \iff ⟸ \impliedby ↦ \mapsto ↑ \uparrow ↓ \downarrow ↗ \nearrow ↘ \searrow ∣ \mid ∤ \nmid ∞ \infty ∂ \partial ∇ \nabla ∈ \in ∉ \notin ∋ \ni ⊂ \subset ⊆ \subseteq ⊃ \supset ⊇ \supseteq ∪ \cup ∩ \cap ∅ \emptyset ∖ \setminus
∀ \forall ∃ \exists ∄ \nexists ¬ \neg ∧ \wedge ∨ \vee ⊕ \oplus ⊗ \otimes ⊥ \perp ∥ \parallel ∠ \angle △ \triangle ∴ \therefore ∵ \because … \ldots ⋯ \cdots ⋮ \vdots ⋱ \ddots ℓ \ell ℏ \hbar ℯ e ⅇ e ⅈ i ⅆ d ℜ \Re ℑ \Im ℵ \aleph √ \surd
∑ \sum ∏ \prod ∫ \int ∬ \iint ∭ \iiint ∮ \oint ⟨ \langle ⟩ \rangle ⌊ \lfloor ⌋ \rfloor ⌈ \lceil ⌉ \rceil ‖ \| − - – - ′ ' ″ '' ‴ ''' { \{ } \} % \% # \# $ \$ _ \_`
    .split(/\s+/)
    .reduce<[string, string][]>((all, x, i, list) => (i % 2 ? all : [...all, [x, list[i + 1]]]), []),
);
const BLACKBOARD: Record<string, string> = { ℝ: "R", ℕ: "N", ℤ: "Z", ℚ: "Q", ℂ: "C", ℙ: "P" };
const ACCENTS: Record<string, string> = { "\u0302": "hat", "\u0303": "tilde", "\u0304": "bar", "\u0305": "overline", "\u20d7": "vec", "\u20d1": "vec", "\u0307": "dot", "\u0308": "ddot", "\u030c": "check", "\u0306": "breve", "\u0301": "acute", "\u0300": "grave", "¯": "overline" };
const OPERATORS: Record<string, string> = { "∑": "sum", "∏": "prod", "∐": "coprod", "∫": "int", "∬": "iint", "∭": "iiint", "∮": "oint", "⋃": "bigcup", "⋂": "bigcap", "⋁": "bigvee", "⋀": "bigwedge" };
const HEBREW = /[\u0590-\u05ff]/;
const GAP = "\u0001"; // the "&" and the breaks of an array, until it's known where they stand
const BREAK = "\u0002";

/** Two pieces next to each other: "\pi" and "r" need a space between them. */
const join = (parts: readonly string[]) => parts.reduce((all, x) => (/\\[a-zA-Z]+$/.test(all) && /^[a-zA-Z]/.test(x) ? `${all} ${x}` : all + x), "");

/** A letter of the mathematical alphabets of Unicode (𝑥, 𝐀, 𝔻) → the ordinary letter. */
function plain(char: string): string {
  const code = char.codePointAt(0)!;
  if (char === "ℎ") return "h";
  if (code < 0x1d400 || code > 0x1d7ff) return char;
  const letter = char.normalize("NFKC");
  return code >= 0x1d538 && code <= 0x1d56b ? `\\mathbb{${letter}}` : letter;
}

export function chars(text: string): string {
  return join(
    [...text.replace(/[\u200b-\u200f\u2061-\u2064\u202a-\u202e]/g, "")].map((c) => {
      if (c === "&") return GAP;
      if (BLACKBOARD[c]) return `\\mathbb{${BLACKBOARD[c]}}`;
      if (/[\u2002\u2003]/.test(c)) return "\\quad ";
      if (/[\u2004-\u200a\u202f]/.test(c)) return "\\,";
      if (/\s/.test(c)) return " ";
      return SIGNS[c] ?? plain(c);
    }),
  );
}

const kidsOf = (t: Tag | undefined) => (t?.kids ?? []).filter(isTag);
const val = (t: Tag | undefined, ...path: string[]): string | undefined => {
  let at = t;
  for (const p of path) at = child(at, p);
  return at ? (at.attrs["m:val"] ?? at.attrs["w:val"] ?? "") : undefined;
};
const on = (v: string | undefined) => v !== undefined && !/^(0|off|false)$/i.test(v);

/** The words of a run: in a file they are in <m:t>, on the clipboard straight in <m:r>. */
function words(t: Tag): string {
  return t.kids.map((k) => (!isTag(k) ? k : /^(m:rpr|w:rpr|m:ctrlpr|o:p)$/.test(k.tag) ? "" : /^(br|w:br)$/.test(k.tag) ? BREAK : words(k))).join("");
}

function run(t: Tag, spaced: boolean): string {
  const text = words(t).replace(spaced ? /[\r\n]+\s*/g : /(?!)/g, " ").replace(/\u00a0/g, " ");
  const pr = child(t, "m:rpr");
  if (text.includes(BREAK)) return text.split(BREAK).map(chars).join(BREAK);
  if (HEBREW.test(text) || (on(val(pr, "m:nor")) && /[\p{L}]/u.test(text))) {
    const word = text.trim();
    if (NAMES.has(word)) return `\\${word} `;
    return `\\text{${text.replace(/[\u200b-\u200f]/g, "").replace(/([{}$%#_])/g, "\\$1")}}`;
  }
  const scr = val(pr, "m:scr");
  const sty = val(pr, "m:sty");
  if (!text.trim() && on(val(pr, "m:nor"))) return "\\ ";
  const name = text.trim();
  if (NAMES.has(name)) return `\\${name} `;
  const latex = chars(text);
  if (!latex.trim()) return latex;
  if (scr === "double-struck") return `\\mathbb{${latex}}`;
  if (scr === "script") return `\\mathcal{${latex}}`;
  if (scr === "fraktur") return `\\mathfrak{${latex}}`;
  if ((sty === "b" || sty === "bi") && /^[a-z0-9]+$/i.test(latex)) return `\\mathbf{${latex}}`;
  if (sty === "p" && /^[a-z]$/i.test(latex)) return `\\mathrm{${latex}}`;
  if (sty === "p" && /^[a-z]{2,}$/i.test(latex)) return `\\operatorname{${latex}}`;
  return latex;
}

/** A name such as "sin" that was typed letter by letter, without a function around it. */
const names = (latex: string) => latex.replace(/(?<![\\a-zA-Z{])(arcsin|arccos|arctan|sin|cos|tan|cot|ln|log|lim)(?![a-zA-Z])/g, "\\$1 ");

class Reader {
  constructor(private html: boolean) {}

  row(t: Tag | undefined): string {
    return names(join(kidsOf(t).map((k) => this.one(k))))
      .replace(/ {2,}/g, " ")
      .replace(/(?:\\quad )?(\\(?:iff|implies|impliedby))\s*\\quad /g, "$1 ");
  }
  private group = (t: Tag, tag: string) => this.row(child(t, tag)).trim();

  one(t: Tag): string {
    const g = (tag: string) => this.group(t, tag);
    // Word writes an exponent of a bracket on the bracket itself
    const base = () => {
      const e = g("m:e");
      return /^(\\?[a-zA-Z]|\d+|\([^()]*\)|\\[a-zA-Z]+|\\left[\s\S]*\\right.|\\(math\w+|vec|hat|bar|overline|underline)\{[^{}]*\})$/.test(e) || e === "" ? e : /^\\(sin|cos|tan|cot|ln|log|lim|max|min)\s*$/.test(`${e}`) ? e.trim() : `{${e}}`;
    };
    switch (t.tag) {
      case "m:r":
        return run(t, this.html);
      case "br":
      case "w:br":
        return BREAK;
      case "m:f": {
        const type = val(t, "m:fpr", "m:type");
        if (type === "noBar") return `{${g("m:num")}\\atop ${g("m:den")}}`;
        return type === "lin" ? `${g("m:num")}/${g("m:den")}` : `\\frac{${g("m:num")}}{${g("m:den")}}`;
      }
      case "m:rad": {
        const deg = on(val(t, "m:radpr", "m:deghide")) ? "" : g("m:deg");
        return `\\sqrt${deg ? `[${deg}]` : ""}{${g("m:e")}}`;
      }
      case "m:ssup": {
        const sup = g("m:sup");
        return /^'+$/.test(sup) ? base() + sup : `${base()}^{${sup}}`;
      }
      case "m:ssub":
        return `${base()}_{${g("m:sub")}}`;
      case "m:ssubsup":
        return `${base()}_{${g("m:sub")}}^{${g("m:sup")}}`;
      case "m:spre":
        return `{}_{${g("m:sub")}}^{${g("m:sup")}}${g("m:e")}`;
      case "m:nary": {
        const sign = OPERATORS[val(t, "m:narypr", "m:chr") || "∫"] ?? "int";
        const [low, high] = [g("m:sub"), g("m:sup")];
        const e = this.row(child(t, "m:e"));
        return `\\${sign}${low ? `_{${low}}` : ""}${high ? `^{${high}}` : ""} ${sign.endsWith("int") ? e.replace(/(?<=[^\s\\,{(])\s*(d(?:[a-z]|\\theta|\\varphi|\\phi))$/, "\\,$1") : e}`;
      }
      case "m:func": {
        const e = this.row(child(t, "m:e"));
        return `${g("m:fname").trim()}${/^[\\({[]/.test(e) ? "" : " "}${e}`;
      }
      case "m:d": {
        const pr = child(t, "m:dpr");
        const [open, close, sep] = [val(pr, "m:begchr") ?? "(", val(pr, "m:endchr") ?? ")", val(pr, "m:sepchr") ?? "|"];
        const cells = kidsOf(t).filter((k) => k.tag === "m:e");
        const only = cells.length === 1 ? kidsOf(cells[0]).filter((k) => !/^(m:ctrlpr|m:argpr)$/.test(k.tag)) : [];
        const single = only.length === 1 ? only[0] : undefined;
        if (single?.tag === "m:m") {
          const kind = { "()": "pmatrix", "[]": "bmatrix", "||": "vmatrix", "{": "cases", "‖‖": "Vmatrix" }[open + close];
          if (kind) return this.matrix(single, kind);
        }
        if (single?.tag === "m:eqarr" && open === "{" && !close) return `\\begin{cases}${this.lines(single).map((l) => l.split(GAP).join("")).join("\\\\")}\\end{cases}`;
        if (single?.tag === "m:f" && val(single, "m:fpr", "m:type") === "noBar" && open === "(") return `\\binom{${this.group(single, "m:num")}}{${this.group(single, "m:den")}}`;
        const side = (c: string) => (c ? (SIGNS[c] ?? c) : ".");
        // brackets that hold only one line don't have to grow
        const inside = cells.map((c) => this.row(c)).join(sep === "|" && cells.length > 1 ? "\\mid " : (SIGNS[sep] ?? sep));
        if (/^[([]$/.test(open) && /^[)\]]$/.test(close) && !/\\(frac|sum|prod|int|iint|sqrt|begin|binom|left|overbrace|underbrace|lim)|\\atop/.test(inside)) return open + inside + close;
        return `\\left${side(open)}${/^\\[a-z]+$/.test(side(open)) ? " " : ""}${inside}\\right${side(close)}`;
      }
      case "m:m":
        return this.matrix(t, "matrix");
      case "m:eqarr":
        return `\\begin{aligned}${this.lines(t).map((l) => l.replaceAll(GAP, "&")).join("\\\\")}\\end{aligned}`;
      case "m:acc": {
        const name = ACCENTS[val(t, "m:accpr", "m:chr") || "\u0302"] ?? "hat";
        const e = g("m:e");
        const wide = e.replace(/\\[a-z]+/gi, "x").length > 1;
        return `\\${wide ? ({ bar: "overline", hat: "widehat", tilde: "widetilde", vec: "overrightarrow" }[name] ?? name) : name}{${e}}`;
      }
      case "m:bar":
        return `\\${val(t, "m:barpr", "m:pos") === "top" ? "overline" : "underline"}{${g("m:e")}}`;
      case "m:groupchr": {
        const pr = child(t, "m:groupchrpr");
        const char = val(pr, "m:chr") ?? "⏟";
        if (char === "⏞" || char === "⏟") return `\\${val(pr, "m:pos") === "top" || char === "⏞" ? "overbrace" : "underbrace"}{${g("m:e")}}`;
        return `\\overset{${chars(char)}}{${g("m:e")}}`;
      }
      case "m:limlow": {
        const e = g("m:e");
        return /^\\(lim|max|min|sup|inf|limsup|liminf|det|gcd|Pr|underbrace)/.test(e) ? `${e}_{${g("m:lim")}} ` : `\\underset{${g("m:lim")}}{${e}}`;
      }
      case "m:limupp": {
        const e = g("m:e");
        return /^\\overbrace/.test(e) ? `${e}^{${g("m:lim")}}` : `\\overset{${g("m:lim")}}{${e}}`;
      }
      case "m:borderbox": {
        const pr = child(t, "m:borderboxpr");
        const [up, down] = [on(val(pr, "m:strikebltr")), on(val(pr, "m:striketlbr"))];
        return up || down ? `\\${up && down ? "xcancel" : up ? "cancel" : "bcancel"}{${g("m:e")}}` : `\\boxed{${g("m:e")}}`;
      }
      case "m:phant":
        return on(val(t, "m:phantpr", "m:show") ?? "1") ? this.row(child(t, "m:e")) : "";
      default:
        return /(pr|\bo:p)$/.test(t.tag) && t.tag !== "span" ? "" : this.row(t);
    }
  }

  /** The lines of an array, with GAP where they meet. */
  lines = (t: Tag) => kidsOf(t).filter((k) => k.tag === "m:e").map((k) => this.row(k).trim());

  private matrix(t: Tag, kind: string): string {
    const rows = kidsOf(t).filter((k) => k.tag === "m:mr");
    return `\\begin{${kind}}${rows.map((r) => kidsOf(r).filter((k) => k.tag === "m:e").map((c) => this.row(c).trim()).join("&")).join("\\\\")}\\end{${kind}}`;
  }
}

/** The lines of one <m:oMath> or <m:oMathPara>. An array that is the whole equation becomes separate lines. */
export function latexLines(t: Tag, html = true): string[] {
  const reader = new Reader(html);
  const all = t.tag === "m:omathpara" ? kidsOf(t).filter((k) => k.tag !== "m:omathparapr").flatMap((k) => (k.tag === "m:omath" ? [k] : findMath(k))) : [t];
  return all.flatMap((eq) => {
    const inside = strip(eq);
    const whole = inside.length === 1 && inside[0].tag === "m:eqarr" ? reader.lines(inside[0]) : reader.row(eq).split(BREAK);
    return whole.map((l) => l.replaceAll(GAP, "").replace(/(\\[a-zA-Z]+) (?=[^a-zA-Z]|$)/g, "$1").trim()).filter(Boolean);
  });
}

/** What is really in the equation, without the letters' styles that surround it on the clipboard. */
const strip = (t: Tag): Tag[] => kidsOf(t).flatMap((k) => (k.tag.startsWith("m:") ? (/pr$/.test(k.tag) ? [] : [k]) : strip(k))).filter((k) => k.tag !== "m:r" || words(k).trim());
const findMath = (t: Tag): Tag[] => kidsOf(t).flatMap((k) => (k.tag === "m:omath" ? [k] : findMath(k)));

export const ommlToLatex = (markup: string, html = true) => {
  const root = readMarkup(markup);
  const eq = (function find(t: Tag): Tag | undefined {
    for (const k of kidsOf(t)) {
      const f = /^m:omath(para)?$/.test(k.tag) ? k : find(k);
      if (f) return f;
    }
  })(root);
  return eq ? latexLines(eq, html).join("\n") : "";
};

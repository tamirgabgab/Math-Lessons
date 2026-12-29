import { atRelation } from "../math/parts";
import { latexToMathML } from "../math/latexToSvg";
import { encode, isTag, readMarkup, textOf, type Tag } from "./markup";

/** Word's equations are written a little differently in a file and in the HTML of the clipboard. */
export type Target = "docx" | "html";

interface Look { color?: string; variant?: string; /** The marker behind it. */ fill?: string }
/** One thing in a row of an equation, after the wrappers that Word doesn't need were opened. */
type Item = { t: "tag"; node: Tag; look: Look } | { t: "fence"; open: string; close: string; items: Item[]; look: Look };

const NARY = /^[∑∏∐∫∬∭∮∯∰⋃⋂⨁⨂⋁⋀]$/;
const UNDER_NAME = /^(lim|max|min|sup|inf|limsup|liminf|lim sup|lim inf|det|gcd|Pr)$/;
const RELATION = /^(?:[=<>≤≥≠≈∼≡∈∉⊂⊆⊃→⇒⟹⇔⟺⟸≅≃∝↦∴∵:≪≫]|̸=)$/;
const PLUS = /^[+−±∓-]$/;
/** What stands over a letter: Word wants the sign that combines with it. */
const ACCENTS: Record<string, string> = { "^": "\u0302", ˆ: "\u0302", "~": "\u0303", "˜": "\u0303", "→": "\u20d7", "⃗": "\u20d7", "˙": "\u0307", "¨": "\u0308", "´": "\u0301", "˘": "\u0306", "ˇ": "\u030c", "˚": "\u030a" };
const BARS = /^[¯―‾_\u2013\u2014\u0305\u2015]$/;

const NAMED: Record<string, string> = { red: "FF0000", blue: "0000FF", green: "008000", orange: "FFA500", purple: "800080", brown: "A52A2A", gray: "808080", magenta: "FF00FF", cyan: "00FFFF" };
/** Word knows only colours of six digits. */
/** The colour behind a text of Word. */
export const shade = (fill?: string) => (fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill.slice(1).toUpperCase()}"/>` : "");
const hexOf = (color = "") => (/^#[0-9a-f]{6}$/i.test(color) ? color.slice(1).toUpperCase() : NAMED[color.toLowerCase()]);

const own = (t: Tag) => textOf(t).trim();
const kidsOf = (t: Tag) => t.kids.filter(isTag);
const texClass = (t: Tag) => t.attrs["data-mjx-texclass"];

class Writer {
  constructor(private target: Target) {}

  // ---------- the pieces of OMML ----------

  run(text: string, look: Look = {}, kind: "italic" | "plain" | "text" = "italic", align = false): string {
    if (!text) return "";
    // "&" is where the lines of an array meet
    if (align) text = `&${text}`;
    const scr = { "double-struck": "double-struck", script: "script", "-tex-calligraphic": "script", fraktur: "fraktur" }[look.variant ?? ""];
    const bold = /bold/.test(look.variant ?? "");
    const upright = kind !== "italic" || scr || look.variant === "normal" || look.variant === "bold";
    const sty = bold ? (upright ? "b" : "bi") : upright ? "p" : "";
    const on = this.target === "html" ? ' m:val="on"' : "";
    const props = kind === "text" ? `<m:nor${on}/>` : `${scr ? `<m:scr m:val="${scr}"/>` : ""}${sty ? `<m:sty m:val="${sty}"/>` : ""}`;
    const color = hexOf(look.color);
    const pr = props ? `<m:rPr>${props}</m:rPr>` : "";
    if (this.target === "html") {
      const inner = `<span style='font-family:"Cambria Math",serif${color ? `;color:#${color}` : ""}${look.fill ? `;background:${look.fill}` : ""}'><m:r>${pr}${encode(text)}</m:r></span>`;
      return upright ? inner : `<i>${inner}</i>`;
    }
    const hebrew = /[\u0590-\u05ff]/.test(text);
    const w = `<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"${hebrew ? ' w:cs="David"' : ""}/>${color ? `<w:color w:val="${color}"/>` : ""}${shade(look.fill)}${hebrew ? "<w:rtl/>" : ""}</w:rPr>`;
    return `<m:r>${pr}${w}<m:t xml:space="preserve">${encode(text)}</m:t></m:r>`;
  }

  /** An empty place is shown by Word as a dotted square, so it gets a character that can't be seen. */
  private box = (tag: string, inside: string) => `<m:${tag}>${inside || this.run("\u200b")}</m:${tag}>`;
  private flag = (tag: string, on: boolean) => `<m:${tag} m:val="${this.target === "html" ? (on ? "on" : "off") : on ? "1" : "0"}"/>`;

  // ---------- rows ----------

  /** Opens the wrappers and gives the brackets what is inside them. */
  private items(kids: readonly (Tag | string)[], look: Look): Item[] {
    const out: Item[] = [];
    const add = (list: readonly (Tag | string)[], look: Look) => {
      for (const k of list) {
        if (!isTag(k)) continue;
        const inside = kidsOf(k);
        const here: Look = { color: k.attrs.mathcolor ?? look.color, variant: k.attrs.mathvariant ?? look.variant, fill: look.fill };
        const [first, last] = [inside[0], inside[inside.length - 1]];
        if (k.tag === "mrow" && inside.length > 1 && first.tag === "mo" && last.tag === "mo" && texClass(first) === "OPEN" && texClass(last) === "CLOSE") {
          out.push({ t: "fence", open: own(first), close: own(last), items: this.items(inside.slice(1, -1), here), look: here });
        } else if (["mrow", "mstyle", "math", "mpadded", "semantics"].includes(k.tag)) add(inside, here);
        else if (k.tag === "mphantom" || (k.tag === "mo" && /^[\u2061-\u2064]?$/.test(own(k)))) continue;
        else out.push({ t: "tag", node: k, look: here });
      }
    };
    add(kids, look);
    return this.pair(out);
  }

  /** ( … ) that were written one by one: Word makes them grow with what they hold, and a power belongs to all of it. */
  private pair(items: Item[]): Item[] {
    const out: Item[] = [];
    const open: number[] = [];
    const sign = (x: Item | undefined) => (x?.t === "tag" && x.node.tag === "mo" ? own(x.node) : "");
    for (const x of items) {
      const script = x.t === "tag" && /^ms(ub|up|ubsup)$/.test(x.node.tag) ? x.node : null;
      let base = script && kidsOf(script)[0];
      while (base?.tag === "mrow" && kidsOf(base).length === 1) base = kidsOf(base)[0]; // \bigr)
      const mark = script ? (base?.tag === "mo" ? own(base) : "") : sign(x);
      if ((mark === ")" || mark === "]") && open.length) {
        const from = open.pop()!;
        const inside = out.splice(from);
        const fence: Item = { t: "fence", open: sign(inside[0]), close: mark, items: inside.slice(1), look: inside[0].look };
        if (script) {
          const holder: Tag = { tag: "fence", attrs: {}, kids: [] };
          this.fences.set(holder, fence);
          out.push({ t: "tag", node: { ...script, kids: [holder, ...kidsOf(script).slice(1)] }, look: x.look });
        } else out.push(fence);
        continue;
      }
      if (!script && (mark === "(" || mark === "[")) open.push(out.length);
      out.push(x);
    }
    return out;
  }
  private fences = new Map<Tag, Item>();

  row(kids: readonly (Tag | string)[], look: Look = {}, align = false): string {
    return this.list(this.items(kids, look), align);
  }

  private list(items: Item[], align = false): string {
    let out = "";
    for (let i = 0; i < items.length; ) {
      const [text, used] = this.next(items, i, align && i === 0);
      out += text;
      i += used;
    }
    return out;
  }

  /** The signs of a thing, when it's only a sign or a name. */
  private word = (x: Item | undefined) => (x?.t === "tag" && ["mo", "mi"].includes(x.node.tag) ? own(x.node) : "");

  /** How many of the next things belong to a name such as sin: a bracket, or everything until the next sign. */
  private argument(items: Item[], from: number): number {
    let i = from;
    while (i < items.length && this.isSpace(items[i])) i++;
    if (items[i]?.t === "fence") return i + 1 - from;
    let n = i;
    while (n < items.length && !this.stops(items[n]) && !this.isSpace(items[n]) && !(n > i && this.nameOf(items[n]))) n++;
    return n > i ? n - from : 0;
  }
  private stops = (x: Item) => x.t === "tag" && x.node.tag === "mo" && (RELATION.test(own(x.node)) || PLUS.test(own(x.node)) || /^[,;]$/.test(own(x.node)));
  private isSpace = (x: Item) => x.t === "tag" && x.node.tag === "mspace";
  /** The name of a function: sin, or the sin of sin². */
  private nameOf(x: Item): string {
    if (x.t !== "tag") return "";
    const base = x.node.tag === "mi" ? x.node : /^m(sup|sub|subsup|under|over|underover)$/.test(x.node.tag) ? kidsOf(x.node)[0] : null;
    return base?.tag === "mi" && /^[a-z][a-z ]+$/i.test(own(base)) && base.attrs.mathvariant !== "normal" ? own(base) : base && UNDER_NAME.test(own(base)) ? own(base) : "";
  }

  private next(items: Item[], at: number, align: boolean): [string, number] {
    const x = items[at];
    if (x.t === "fence") return [this.fence(x), 1];
    const { node, look } = x;
    const kids = kidsOf(node);
    const sign = /^m(sub|sup|subsup|under|over|underover)$/.test(node.tag) ? kids[0] : node;
    if (sign.tag === "mo" || (sign.tag === "mrow" && kidsOf(sign).length === 1)) {
      const char = own(sign);
      if (NARY.test(char)) return this.nary(items, at, char);
    }
    const name = this.nameOf(x);
    if (name) {
      const size = this.argument(items, at + 1);
      const [low, high] = this.scripts(node);
      const text = this.run(name, look, "plain");
      const lim = node.tag.startsWith("munder") || UNDER_NAME.test(name);
      let full = text;
      if (low && lim) full = `<m:limLow>${this.box("e", full)}${this.box("lim", this.row([low], look))}</m:limLow>`;
      else if (low && high) full = `<m:sSubSup>${this.box("e", full)}${this.box("sub", this.row([low], look))}${this.box("sup", this.row([high], look))}</m:sSubSup>`;
      else if (low) full = `<m:sSub>${this.box("e", full)}${this.box("sub", this.row([low], look))}</m:sSub>`;
      if (high && !(low && !lim)) full = `<m:sSup>${this.box("e", full)}${this.box("sup", this.row([high], look))}</m:sSup>`;
      const inside = items.slice(at + 1, at + 1 + size).filter((k) => !this.isSpace(k));
      return size ? [`<m:func><m:fName>${full}</m:fName>${this.box("e", this.list(inside))}</m:func>`, 1 + size] : [full, 1];
    }
    return [this.one(node, look, align), 1];
  }

  private scripts(node: Tag): [Tag | undefined, Tag | undefined] {
    const [, a, b] = kidsOf(node);
    if (/^m(subsup|underover)$/.test(node.tag)) return [a, b];
    return /^m(sup|over)$/.test(node.tag) ? [undefined, a] : [a, undefined];
  }

  private nary(items: Item[], at: number, char: string): [string, number] {
    const { node, look } = items[at] as Extract<Item, { t: "tag" }>;
    const [low, high] = this.scripts(node);
    const integral = /[∫∬∭∮∯∰]/.test(char);
    let end = at + 1;
    while (end < items.length) {
      const x = items[end];
      if (integral) {
        // up to dx, with it
        if (this.word(x) === "d" && this.word(items[end + 1])) {
          end += 2;
          while (this.word(items[end]) === "d" || (this.word(items[end]) && this.word(items[end - 1]) === "d")) end++;
          break;
        }
        if (x.t === "tag" && x.node.tag === "mo" && RELATION.test(own(x.node))) break;
      } else if (this.stops(x)) break;
      end++;
    }
    const place = /^m(under|over|underover)$/.test(node.tag) ? "undOvr" : "subSup";
    const pr = `<m:naryPr><m:chr m:val="${char}"/><m:limLoc m:val="${place}"/>${this.flag("subHide", !low)}${this.flag("supHide", !high)}</m:naryPr>`;
    const limit = (tag: string, x: Tag | undefined) => (x ? this.box(tag, this.row([x], look)) : `<m:${tag}></m:${tag}>`);
    return [`<m:nary>${pr}${limit("sub", low)}${limit("sup", high)}${this.box("e", this.list(items.slice(at + 1, end)))}</m:nary>`, end - at];
  }

  private fence({ open, close, items }: Extract<Item, { t: "fence" }>): string {
    return `<m:d><m:dPr><m:begChr m:val="${encode(open)}"/><m:endChr m:val="${encode(close)}"/></m:dPr>${this.box("e", this.list(items))}</m:d>`;
  }

  // ---------- one thing ----------

  private one(node: Tag, look: Look, align = false): string {
    const kids = kidsOf(node);
    const row = (i: number) => (kids[i] ? this.row([kids[i]], look) : "");
    const text = own(node);
    switch (node.tag) {
      case "fence":
        return this.list([this.fences.get(node)!]);
      case "mi":
        return this.run(text, look, [...text].length > 1 || node.attrs.mathvariant === "normal" ? "plain" : "italic");
      case "mn":
        return this.run(text, look);
      case "mo":
        // the sides of a norm, and not "parallel"
        return this.run(text === "∥" && texClass(node) ? "‖" : text, look, "italic", align);
      case "mtext":
      case "ms":
        return this.run(textOf(node).replace(/\u00a0/g, " "), look, "text");
      case "mspace": {
        const width = parseFloat(node.attrs.width ?? "0");
        return width >= 1 ? this.run("\u2003".repeat(Math.round(width))) : width > 0.2 ? this.run("\u2002") : width > 0.1 ? this.run("\u2009") : "";
      }
      case "mfrac":
        return `<m:f>${/^0/.test(node.attrs.linethickness ?? "") ? '<m:fPr><m:type m:val="noBar"/></m:fPr>' : ""}${this.box("num", row(0))}${this.box("den", row(1))}</m:f>`;
      case "msqrt":
        return `<m:rad><m:radPr>${this.flag("degHide", true)}</m:radPr><m:deg></m:deg>${this.box("e", this.row(kids, look))}</m:rad>`;
      case "mroot":
        return `<m:rad>${this.box("deg", row(1))}${this.box("e", row(0))}</m:rad>`;
      case "msup":
        return `<m:sSup>${this.box("e", row(0))}${this.box("sup", row(1))}</m:sSup>`;
      case "msub":
        return `<m:sSub>${this.box("e", row(0))}${this.box("sub", row(1))}</m:sSub>`;
      case "msubsup":
        return `<m:sSubSup>${this.box("e", row(0))}${this.box("sub", row(1))}${this.box("sup", row(2))}</m:sSubSup>`;
      case "mover":
      case "munder": {
        const over = node.tag === "mover";
        const mark = kids[1] ? own(kids[1]) : "";
        if (kids[1]?.tag === "mo" || kidsOf(kids[1] ?? node)[0]?.tag === "mo") {
          if (BARS.test(mark)) return `<m:bar><m:barPr><m:pos m:val="${over ? "top" : "bot"}"/></m:barPr>${this.box("e", row(0))}</m:bar>`;
          if (over && ACCENTS[mark]) return `<m:acc><m:accPr><m:chr m:val="${ACCENTS[mark]}"/></m:accPr>${this.box("e", row(0))}</m:acc>`;
          if (/^[⏟⏞]$/.test(mark)) return `<m:groupChr><m:groupChrPr><m:chr m:val="${mark}"/><m:pos m:val="${over ? "top" : "bot"}"/></m:groupChrPr>${this.box("e", row(0))}</m:groupChr>`;
        }
        const tag = over ? "limUpp" : "limLow";
        return `<m:${tag}>${this.box("e", row(0))}${this.box("lim", row(1))}</m:${tag}>`;
      }
      case "munderover":
        return `<m:limUpp><m:e><m:limLow>${this.box("e", row(0))}${this.box("lim", row(1))}</m:limLow></m:e>${this.box("lim", row(2))}</m:limUpp>`;
      case "mtable": {
        const rows = kids.filter((k) => /^m(labeled)?tr$/.test(k.tag)).map((r) => kidsOf(r).filter((c) => c.tag === "mtd"));
        const columns = Math.max(...rows.map((r) => r.length));
        if (/^right left/.test(node.attrs.columnalign ?? ""))
          return `<m:eqArr>${rows.map((r) => `<m:e>${r.map((c, i) => (i ? this.run("&") : "") + this.row(c.kids, look)).join("")}</m:e>`).join("")}</m:eqArr>`;
        const side = (node.attrs.columnalign ?? "center").split(" ")[0];
        const pr = `<m:mPr><m:mcs><m:mc><m:mcPr><m:count m:val="${columns}"/><m:mcJc m:val="${side}"/></m:mcPr></m:mc></m:mcs></m:mPr>`;
        return `<m:m>${pr}${rows.map((r) => `<m:mr>${Array.from({ length: columns }, (_, i) => this.box("e", r[i] ? this.row(r[i].kids, look) : "")).join("")}</m:mr>`).join("")}</m:m>`;
      }
      case "menclose": {
        const how = node.attrs.notation ?? "";
        const edges = /box/.test(how) ? "" : ["hideTop", "hideBot", "hideLeft", "hideRight"].map((x) => this.flag(x, true)).join("");
        const strike = `${/\bupdiagonal/.test(how) ? this.flag("strikeBLTR", true) : ""}${/\bdowndiagonal/.test(how) ? this.flag("strikeTLBR", true) : ""}`;
        return `<m:borderBox><m:borderBoxPr>${edges}${strike}</m:borderBoxPr>${this.box("e", this.row(kids, look))}</m:borderBox>`;
      }
      default:
        return kids.length ? this.row(kids, look) : this.run(text, look, "text");
    }
  }
}

const mathml = (latex: string) => (latex.trim() ? readMarkup(latexToMathML(latex)).kids : []);

/** One equation, as Word keeps it: `<m:oMath>`. */
export const oMath = (latex: string, target: Target, color?: string, fill?: string) => `<m:oMath>${new Writer(target).row(mathml(latex), { color, fill })}</m:oMath>`;

/** An equation in a line of its own. Several of them stand under each other, with their relation signs in one column. */
export function oMathPara(rows: readonly string[], target: Target, align: "center" | "left" | "right" = "center", color?: string): string {
  const w = new Writer(target);
  const row = (latex: string) => {
    const at = atRelation(latex);
    return at ? w.row(mathml(at.left), { color }) + w.row(mathml(at.right), { color }, true) : w.row(mathml(latex), { color }) + w.run("&");
  };
  const inside = rows.length > 1 ? `<m:oMath><m:eqArr>${rows.map((r) => `<m:e>${row(r)}</m:e>`).join("")}</m:eqArr></m:oMath>` : oMath(rows[0], target, color);
  return `<m:oMathPara><m:oMathParaPr><m:jc m:val="${align}"/></m:oMathParaPr>${inside}</m:oMathPara>`;
}

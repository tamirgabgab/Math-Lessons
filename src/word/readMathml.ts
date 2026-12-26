import { child, isTag, textOf, type Tag } from "./markup";
import { chars, NAMES } from "./readOmml";

const kidsOf = (t: Tag) => t.kids.filter(isTag);
const wrap = (s: string) => (/^(\\?[a-zA-Z]|\d+|\\[a-zA-Z]+)$/.test(s) ? s : `{${s}}`);

/** The MathML that web pages keep beside their equations → LaTeX. When the page left its own LaTeX there, that is taken. */
export function mathmlToLatex(t: Tag): string {
  const own = find(t, (x) => x.tag === "annotation" && /tex/i.test(x.attrs.encoding ?? ""));
  if (own) return textOf(own).trim();
  return row(t).replace(/ {2,}/g, " ").replace(/(\\[a-zA-Z]+) (?=[^a-zA-Z]|$)/g, "$1").trim();
}

function find(t: Tag, ok: (t: Tag) => boolean): Tag | undefined {
  for (const k of kidsOf(t)) {
    const f = ok(k) ? k : find(k, ok);
    if (f) return f;
  }
}

const row = (t: Tag): string => kidsOf(t).reduce((all, k) => {
  const x = one(k);
  return /\\[a-zA-Z]+$/.test(all) && /^[a-zA-Z]/.test(x) ? `${all} ${x}` : all + x;
}, "");

function one(t: Tag): string {
  const kids = kidsOf(t);
  const at = (i: number) => (kids[i] ? one(kids[i]).trim() : "");
  const text = textOf(t).trim();
  switch (t.tag) {
    case "mi":
      return NAMES.has(text) ? `\\${text} ` : text.length > 1 && /^[a-z]+$/i.test(text) ? `\\operatorname{${text}}` : chars(text);
    case "mn":
    case "mo":
      return NAMES.has(text) ? `\\${text} ` : chars(text);
    case "mtext":
      return text ? `\\text{${textOf(t)}}` : "\\ ";
    case "mspace":
      return parseFloat(t.attrs.width ?? "0") >= 1 ? "\\quad " : "";
    case "mfrac":
      return /^0/.test(t.attrs.linethickness ?? "") ? `{${at(0)}\\atop ${at(1)}}` : `\\frac{${at(0)}}{${at(1)}}`;
    case "msqrt":
      return `\\sqrt{${row(t)}}`;
    case "mroot":
      return `\\sqrt[${at(1)}]{${at(0)}}`;
    case "msup":
      return /^'+$/.test(at(1)) ? wrap(at(0)) + at(1) : `${wrap(at(0))}^{${at(1)}}`;
    case "msub":
      return `${wrap(at(0))}_{${at(1)}}`;
    case "msubsup":
    case "munderover":
      return `${wrap(at(0))}_{${at(1)}}^{${at(2)}}`;
    case "munder":
      return /^\\(lim|max|min|sum|prod|sup|inf)/.test(at(0)) ? `${at(0)}_{${at(1)}} ` : `\\underset{${at(1)}}{${at(0)}}`;
    case "mover": {
      const mark = kids[1] ? textOf(kids[1]).trim() : "";
      const name = { "¯": "overline", "―": "overline", "‾": "overline", "→": "vec", "^": "hat", "~": "tilde", "˙": "dot" }[mark];
      return name ? `\\${name}{${at(0)}}` : `\\overset{${at(1)}}{${at(0)}}`;
    }
    case "mtable":
      return `\\begin{matrix}${kids.map((r) => kidsOf(r).map((c) => row(c).trim()).join("&")).join("\\\\")}\\end{matrix}`;
    case "mfenced":
      return `\\left${t.attrs.open ?? "("}${kids.map((k) => one(k).trim()).join(",")}\\right${t.attrs.close ?? ")"}`;
    case "semantics":
      return child(t, "mrow") ? row(child(t, "mrow")!) : at(0);
    case "annotation":
    case "annotation-xml":
      return "";
    default:
      return kids.length ? row(t) : chars(text);
  }
}

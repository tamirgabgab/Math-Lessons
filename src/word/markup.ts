/** A small reader of XML and of the HTML that Word writes, without a DOM, so that it works in the tests too. */

export interface Tag { tag: string; attrs: Record<string, string>; kids: (Tag | string)[] }

const VOID = new Set(["br", "img", "meta", "link", "hr", "input", "col"]);
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", minus: "−", times: "×", rlm: "", lrm: "" };

export const decode = (s: string) =>
  s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : (ENTITIES[name] ?? all)));
export const encode = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Tolerant: a tag that isn't closed ends with its parent, and one that was never opened is ignored. Word keeps its
 * equations in comments ("if gte msEquation 12") beside a picture for the others: the comments are opened, the pictures dropped.
 */
export function readMarkup(source: string): Tag {
  const text = source
    .replace(/<!\[if !msEquation\]>[\s\S]*?<!\[endif\]>/gi, "")
    .replace(/<!--\[if [^\]]*msEquation[^\]]*\]>([\s\S]*?)<!\[endif\]-->/gi, "$1")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(style|script|xml)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<[!?][^>]*>/g, "");
  const root: Tag = { tag: "", attrs: {}, kids: [] };
  const open = [root];
  const re = /<(\/?)([a-zA-Z][\w:.-]*)((?:\s+[\w:.-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*))?)*)\s*(\/?)>|([^<]+|<)/g;
  for (const m of text.matchAll(re)) {
    const top = open[open.length - 1];
    if (m[5] !== undefined) {
      top.kids.push(decode(m[5]));
      continue;
    }
    const tag = m[2].toLowerCase();
    if (m[1]) {
      const at = open.map((x) => x.tag).lastIndexOf(tag);
      if (at > 0) open.length = at;
      continue;
    }
    const attrs: Tag["attrs"] = {};
    for (const a of m[3].matchAll(/([\w:.-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]*)))?/g)) attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4]?.replace(/\/$/, "") ?? "");
    const next: Tag = { tag, attrs, kids: [] };
    top.kids.push(next);
    if (!m[4] && !VOID.has(tag)) open.push(next);
  }
  return root;
}

export const isTag = (x: Tag | string | undefined): x is Tag => typeof x === "object";
export const textOf = (x: Tag | string): string => (isTag(x) ? x.kids.map(textOf).join("") : x);
export const child = (t: Tag | undefined, tag: string) => t?.kids.find((k): k is Tag => isTag(k) && k.tag === tag);
export function findAll(t: Tag, tag: string): Tag[] {
  return t.kids.filter(isTag).flatMap((k) => (k.tag === tag ? [k] : findAll(k, tag)));
}

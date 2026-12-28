import { child, findAll, isTag, readMarkup, textOf, type Tag } from "../word/markup";
import { DOWN, UP } from "../word/plain";
import { latexLines } from "../word/readOmml";
import type { Files } from "./unzip";
import { markOf, Pieces, readText, small, type Opened } from "./pieces";

/** A .docx file → pages for the board. Pure. */

const on = (t: Tag | undefined) => t !== undefined && !/^(0|false|off|none)$/.test(t.attrs["w:val"] ?? "");
const val = (t: Tag | undefined, ...path: string[]) => path.reduce<Tag | undefined>((x, tag) => child(x, tag), t)?.attrs["w:val"];
const tagsOf = (t: Tag | undefined) => t?.kids.filter(isTag) ?? [];

interface Style { name: string; based?: string; pr?: Tag; bold: boolean }
interface Level { format: string; start: number }

class Reader {
  private out = new Pieces();
  private styles = new Map<string, Style>();
  private levels = new Map<string, { abstract: string; levels: Level[]; restarts: boolean }>();
  private counts = new Map<string, number[]>();
  private links = new Map<string, string>();
  private notes = new Map<string, Tag>();
  private title = "";
  private files: Files;

  constructor(files: Files) {
    this.files = files;
  }

  async read(name: string): Promise<Opened> {
    const part = async (path: string) => {
      const file = this.files.get(path);
      return file ? readMarkup(readText(await file())) : undefined;
    };
    const main = documentOf(this.files)!.slice(5);
    const [document, styles, numbering, links, notes] = await Promise.all([main, "styles.xml", "numbering.xml", `_rels/${main}.rels`, "footnotes.xml"].map((x) => part(`word/${x}`)));
    const body = child(child(document, "w:document"), "w:body");
    if (!body) throw new Error("לא מצאתי טקסט בקובץ. האם הוא נשמר ב-Word?");
    for (const s of styles ? findAll(styles, "w:style") : [])
      this.styles.set(s.attrs["w:styleid"], { name: val(s, "w:name") ?? "", based: val(s, "w:basedon"), pr: child(s, "w:ppr"), bold: on(child(child(s, "w:rpr"), "w:b")) });
    if (numbering) this.readNumbering(numbering);
    for (const r of links ? findAll(links, "relationship") : []) if (r.attrs.targetmode !== "External") this.links.set(r.attrs.id, r.attrs.target.replace(/^\//, "").replace(/^(?!word\/)(?:\.\/)?/, "word/"));
    for (const n of notes ? findAll(notes, "w:footnote") : []) this.notes.set(n.attrs["w:id"], n);
    this.blocks(body);
    return this.out.finish(this.title || name);
  }

  private readNumbering(root: Tag) {
    const kinds = new Map(findAll(root, "w:abstractnum").map((a) => [
      a.attrs["w:abstractnumid"],
      findAll(a, "w:lvl").map((l): Level => ({ format: val(l, "w:numfmt") ?? "decimal", start: Number(val(l, "w:start") ?? 1) })),
    ]));
    for (const n of findAll(root, "w:num")) {
      const abstract = val(n, "w:abstractnumid") ?? "";
      const levels = [...(kinds.get(abstract) ?? [])];
      let restarts = false;
      for (const o of findAll(n, "w:lvloverride")) {
        const start = val(o, "w:startoverride");
        const at = Number(o.attrs["w:ilvl"]);
        if (start === undefined || !levels[at]) continue;
        levels[at] = { ...levels[at], start: Number(start) };
        restarts = true;
      }
      this.levels.set(n.attrs["w:numid"], { abstract, levels, restarts });
    }
  }

  /** The first style that says something, from the one of the paragraph up to the ones it's based on. */
  private fromStyle<T>(id: string | undefined, get: (s: Style) => T | undefined): T | undefined {
    for (let i = 0; id && i < 20; i++) {
      const s = this.styles.get(id);
      const found = s && get(s);
      if (found !== undefined) return found;
      id = s?.based;
    }
  }

  private blocks(t: Tag) {
    for (const k of tagsOf(t)) {
      if (k.tag === "w:p") this.paragraph(k);
      else if (k.tag === "w:tbl") this.table(k);
      else if (k.tag === "w:altchunk") this.out.leave("קטעים ממסמך אחר");
      else if (!/^w:(del|movefrom|sectpr|sdtpr|sdtendpr|tcpr)$/.test(k.tag)) this.blocks(k); // a control or a tracked change around them
    }
  }

  private paragraph(p: Tag) {
    const pr = child(p, "w:ppr");
    const style = val(pr, "w:pstyle");
    const name = this.fromStyle(style, (s) => (/^(heading \d|title|toc \d|toc heading)/i.test(s.name) ? s.name.toLowerCase() : undefined)) ?? "";
    if (name.startsWith("toc")) return;
    const outline = val(pr, "w:outlinelvl") ?? this.fromStyle(style, (s) => val(s.pr, "w:outlinelvl"));
    const level = name === "title" ? 0 : name ? Number(name.slice(8)) : outline !== undefined && Number(outline) < 9 ? Number(outline) + 1 : null;
    if (level === null) {
      this.out.begin(this.markOf(pr, style));
      this.runs(p, this.fromStyle(style, (s) => s.bold || undefined) === true);
      this.out.end();
    } else {
      const source = this.out.capture(() => this.runs(p, false));
      if (level === 0 && !this.title) this.title = source.replace(/[$\\{}]/g, "");
      this.out.heading(source, level);
    }
  }

  private markOf(pr: Tag | undefined, style: string | undefined): string {
    const own = child(pr, "w:numpr");
    const num = own && child(own, "w:numid") ? own : this.fromStyle(style, (s) => child(s.pr, "w:numpr"));
    const list = this.levels.get(val(num, "w:numid") ?? "");
    const at = Number(val(own, "w:ilvl") ?? val(num, "w:ilvl") ?? 0);
    const level = list?.levels[at];
    if (!list || !level || level.format === "none") return "";
    if (level.format === "bullet") return markOf(null);
    // lists of one kind go on from each other, unless this one starts again
    const key = list.restarts ? `num ${val(num, "w:numid")}` : list.abstract;
    const counts = this.counts.get(key) ?? [];
    counts[at] = (counts[at] ?? level.start - 1) + 1;
    counts.length = at + 1;
    this.counts.set(key, counts);
    return markOf(counts[at], /hebrew/.test(level.format) ? "letter" : "number", at > 0);
  }

  /** What is written in a paragraph. A picture or an equation of its own ends the line that is before it. */
  private runs(t: Tag, bold: boolean) {
    for (const k of tagsOf(t)) {
      if (k.tag === "m:omath") {
        latexLines(k, false).forEach((latex, i) => {
          if (i) this.out.line.break();
          this.out.line.math(latex);
        });
      } else if (k.tag === "m:omathpara") {
        this.out.end();
        latexLines(k, false).forEach((latex, i) => this.out.math(latex, i ? { even: true } : {}));
      } else if (k.tag === "w:r") this.run(k, bold);
      else if (!/^w:(ppr|del|movefrom|sdtpr|sdtendpr)$/.test(k.tag)) this.runs(k, bold);
    }
  }

  private run(r: Tag, inherited: boolean) {
    const pr = child(r, "w:rpr");
    if (on(child(pr, "w:vanish"))) return;
    const own = child(pr, "w:b") ?? child(pr, "w:bcs");
    const bold = own ? on(own) : inherited || this.fromStyle(val(pr, "w:rstyle"), (s) => s.bold || undefined) === true;
    const place = val(pr, "w:vertalign");
    for (const k of tagsOf(r)) {
      if (k.tag === "w:t") {
        const text = textOf(k);
        this.out.line.text(place === "superscript" ? small(text, UP, "^") : place === "subscript" ? small(text, DOWN, "_") : text, bold);
      } else if (k.tag === "w:tab") this.out.line.text(" ", bold);
      else if (k.tag === "w:nobreakhyphen") this.out.line.text("-", bold);
      else if (k.tag === "w:br" && !k.attrs["w:type"]) this.out.line.break();
      else if (k.tag === "w:sym") this.out.leave("סימנים מגופן מיוחד");
      else if (k.tag === "w:footnotereference") this.note(this.notes.get(k.attrs["w:id"]));
      else if (k.tag === "w:endnotereference") this.out.leave("הערות סיום");
      else if (k.tag === "w:object") this.out.leave("משוואות MathType ועצמים מוטמעים");
      else if (/^(w:drawing|w:pict|mc:alternatecontent)$/.test(k.tag)) this.drawing(k);
    }
  }

  private note(note: Tag | undefined) {
    const text = note && this.lineOf(note);
    if (text) this.out.line.written(` (${text})`);
  }

  private drawing(t: Tag) {
    // the same drawing, for new programs and for old ones
    const drawn = t.tag === "mc:alternatecontent" ? (child(t, "mc:choice") ?? t) : t;
    const boxes = findAll(drawn, "w:txbxcontent");
    const all = (from: Tag) => [...findAll(from, "a:blip"), ...findAll(from, "v:imagedata")];
    const inBoxes = new Set(boxes.flatMap(all));
    const pictures = all(drawn).filter((x) => !inBoxes.has(x)).map((x) => x.attrs["r:embed"] ?? x.attrs["r:id"]);
    if (!pictures.length && !boxes.length) return this.out.leave("ציורים ותרשימים של Word");
    this.out.end();
    const extent = findAll(drawn, "wp:extent")[0]?.attrs.cx;
    for (const id of pictures) {
      const file = this.links.get(id);
      if (!file || !this.files.has(file)) this.out.leave("תמונות שלא נמצאו בקובץ");
      else this.out.picture(file, extent && pictures.length === 1 ? { width: Number(extent) / 9525 } : {});
    }
    // what is written in a box has a line of its own
    for (const box of boxes) this.blocks(box);
  }

  private table(t: Tag) {
    const rows = tagsOf(t).flatMap((k) => (k.tag === "w:tr" ? [k] : k.tag === "w:sdt" ? findAll(k, "w:tr") : []));
    const cells = rows.map((r) => tagsOf(r).filter((c) => c.tag === "w:tc"));
    // one cell is a frame around a text
    if (cells.length === 1 && cells[0].length === 1) return this.blocks(cells[0][0]);
    const table = cells.map((row) => row.flatMap((c) => [this.lineOf(c), ...Array<string>(Number(val(c, "w:tcpr", "w:gridspan") ?? 1) - 1).fill("")]));
    // the first column of a Hebrew table is the one on the right
    this.out.table(on(child(child(t, "w:tblpr"), "w:bidivisual")) ? table.map((r) => [...r].reverse()) : table);
  }
  /** All that is in a cell or in a note, as one text. An equation in it is a part of its line. */
  private lineOf(t: Tag): string {
    const flat = (x: Tag): Tag => ({ ...x, kids: x.kids.flatMap((k) => (isTag(k) && k.tag === "m:omathpara" ? tagsOf(k).filter((y) => y.tag === "m:omath") : [isTag(k) ? flat(k) : k])) });
    return this.out.capture(() => {
      for (const p of findAll(t, "w:p")) {
        if (this.out.line.source()) this.out.line.break();
        this.runs(flat(p), false);
      }
    });
  }
}

/** The part with the text: some files of Word on the web call it document2.xml. */
export const documentOf = (files: Files) => [...files.keys()].find((f) => /^word\/document\d*\.xml$/.test(f));
export const readDocx = (files: Files, name: string): Promise<Opened> => new Reader(files).read(name);

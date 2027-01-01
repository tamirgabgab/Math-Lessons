import { MathfieldElement } from "mathlive";
import { assetUrl } from "../assetUrl";
import { caretBox, Ghost } from "../math/ghost";
import { cellChanges, changeCells } from "../math/cells";
import { fillClipboard } from "../word/clipboard";
import { pastedLatex, pastedSource } from "../word/readText";
import { flipIn, isFlipKey, type Flip } from "../para/layout";
import { textsOf, tintedAt } from "../para/marker";
import { formulaSpans, piecesOf, TINTS } from "../para/parse";
import { sectionKey } from "../para/sections";
import { loadSetting } from "../settings";
import { zoomOf } from "../ui/zoom";
import { evenLines, startOf } from "./even";
import { directionOf, lineOf, runsOf, type Run } from "./source";
import { latinOf, slashIsFraction, TYPED } from "./symbols";

MathfieldElement.fontsDirectory = assetUrl("mathlive/fonts");
MathfieldElement.soundsDirectory = null;

/** Chrome can't put the caret next to an equation at the edge of a line, unless there is a character there. */
const EDGE = "\u200b";
const bare = (s: string) => s.replaceAll(EDGE, "");
const FUNCTIONS = Object.entries(TYPED).filter(([k]) => /^[a-z]+$/.test(k)).sort((a, b) => b[0].length - a[0].length);

export interface PageEvents {
  change: (source: string) => void;
  /** The open menu sees every key first. true: it was used. */
  key: (e: KeyboardEvent) => boolean;
  /** "\" or "/" was typed where it opens the menu of the symbols. */
  menu: (by: "/" | "\\", at: DOMRect) => void;
  submit: () => void;
  close: () => void;
}

type Field = HTMLElement & { firstChild: MathfieldElement };
const isField = (n: Node | null | undefined): n is Field => n instanceof HTMLElement && n.classList.contains("pf");
/** Read from the field itself: its `input` event comes some time after the letter. */
function latexIn(field: Field): string {
  if (field.firstChild.isConnected) field.dataset.latex = field.firstChild.getValue("latex-expanded").replace(/\\placeholder(\[[^\]]*\])?\{[^}]*\}/g, "{}").trim();
  return field.dataset.latex ?? "";
}

/**
 * A page of lines, with text and equations in each of them, as in Word. The lines are flat: text nodes and
 * equations (a `.pf` that holds a MathLive field). The browser edits the text; everything that has to do
 * with an equation or with the end of a line is done here.
 */
export class PageField {
  private history: string[] = [];
  private at = 0;
  private lastChange = 0;
  /** Where the writing goes on after a click outside the page: in an equation, or in the text. */
  private active: Field | null = null;
  private range: Range | null = null;
  private absOpen: Field | null = null;
  private off: (() => void)[] = [];
  private even = false;
  private frame = 0;
  private flipped: Flip | null = null;
  private ghost: Ghost;
  private style = document.head.appendChild(document.createElement("style"));

  constructor(private root: HTMLElement, source: string, private on: PageEvents) {
    this.ghost = new Ghost(root.parentElement!);
    this.off.push(() => this.ghost.destroy(), () => this.style.remove(), () => TINTS.forEach((_, i) => CSS.highlights?.delete(`tint${i}`)));
    this.write(source);
    this.history = [this.source()];
    const listen = <K extends keyof HTMLElementEventMap>(type: K, f: (e: HTMLElementEventMap[K]) => void, capture = false) => {
      root.addEventListener(type, f, capture);
      this.off.push(() => root.removeEventListener(type, f, capture));
    };
    listen("keydown", (e) => this.key(e), true);
    listen("input", (e) => {
      if ((e as InputEvent).isComposing || this.fieldAt(e.target)) return;
      this.tidy();
      this.changed();
    });
    listen("focusin", (e) => (this.active = this.fieldAt(e.target)));
    listen("mouseup", (e) => {
      const line = this.lineAt(e.target as Node);
      if (!this.fieldAt(e.target) && line?.classList.contains("only") && getSelection()?.isCollapsed) this.enterLine(line);
    });
    listen("copy", (e) => this.copy(e) || this.copyInside(e), true);
    listen("cut", (e) => {
      if (this.copy(e)) document.execCommand("delete");
      else if (this.copyInside(e)) this.fieldAt(e.target)?.firstChild.executeCommand("deleteBackward");
    }, true);
    listen("paste", (e) => {
      const word = pastedSource(e.clipboardData);
      const field = this.fieldAt(e.target);
      const latex = field && pastedLatex(e.clipboardData);
      // MathLive reads a text by itself, but not Word's equations and not signs around a formula
      if (field && !latex && !word) return;
      e.preventDefault();
      if (field) e.stopPropagation();
      if (field && latex) {
        field.firstChild.insert(latex, { format: "latex" });
        return this.changed();
      }
      if (field) this.leave(field, "after"); // words and formulas go beside the equation
      this.paste(word ?? e.clipboardData?.getData("text/plain") ?? "");
    }, true);
    listen("drop", (e) => e.preventDefault());
    const remember = () => {
      const r = this.caret();
      if (r) this.range = r.cloneRange();
    };
    document.addEventListener("selectionchange", remember);
    this.off.push(() => document.removeEventListener("selectionchange", remember));
    // also after the fonts load, and when the letters change their size
    const sizes = new ResizeObserver(() => this.level());
    sizes.observe(root);
    this.off.push(() => sizes.disconnect(), () => cancelAnimationFrame(this.frame));
  }

  destroy() {
    this.off.forEach((f) => f());
  }

  source() {
    return this.lines().map((l) => lineOf(this.runs(l))).join("\n");
  }

  /** Equations in lines one after the other meet at their relation sign. */
  setEven(even: boolean) {
    this.even = even;
    this.level();
  }

  /** Puts another source in the page, and touches only the lines that are different. */
  write(source: string) {
    const next = source.split("\n");
    const old = this.lines();
    let changed: HTMLElement | null = null;
    next.forEach((text, i) => {
      if (old[i] && lineOf(this.runs(old[i])) === text) return;
      const line = this.newLine(runsOf(text));
      if (old[i]) old[i].replaceWith(line);
      else this.root.append(line);
      changed = line;
    });
    old.slice(next.length).forEach((l) => l.remove());
    this.tidy();
    this.level();
    return changed as HTMLElement | null;
  }

  focus() {
    const lines = this.lines();
    this.enterLine(lines[lines.length - 1]);
  }

  /** Back to where the writing stopped. */
  resume() {
    if (this.active?.isConnected) return focusNow(this.active.firstChild);
    // the browser reports a new place of the caret late, so what was remembered may be old
    if (document.activeElement === this.root && this.caret()) return;
    this.root.focus();
    if (this.range && this.root.contains(this.range.startContainer)) {
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(this.range);
    } else this.focus();
  }

  /** From the toolbar, the legend and the menu. In the middle of text it opens an equation. */
  insert(latex: string) {
    this.resume();
    const field = this.active ?? this.openField();
    field.firstChild.insert(latex, { selectionMode: "placeholder", format: "latex", focus: true });
    this.fieldChanged();
  }

  /** What was typed when the menu was closed without a choice. */
  type(text: string) {
    this.resume();
    if (this.active) this.active.firstChild.executeCommand(["typedText", text]);
    else document.execCommand("insertText", false, text);
  }

  /** Alt+=: from the text into an equation, and back. */
  toggle() {
    this.resume();
    if (this.active) this.leave(this.active, "after");
    else this.openField();
  }

  /** Alt+9: what was typed while the keyboard was in the other language. Equations take care of it by themselves. */
  flip() {
    this.resume();
    const r = this.caret();
    if (this.active || !r) return;
    const source = this.source();
    const f = flipIn(source, this.offsetOf(r.startContainer, r.startOffset), this.offsetOf(r.endContainer, r.endOffset), formulaSpans(source, true), this.flipped);
    if (!f) return;
    this.rewrite(source.slice(0, f.from) + f.text + source.slice(f.to), f.to);
    this.flipped = f;
  }

  /** A marker on what is selected, or on the word of the caret. false: there is no word there. */
  tint(kind: number): boolean {
    this.resume();
    const r = this.caret();
    const field = this.active;
    const line = field && this.lineAt(field)!;
    const place = (n: Node, offset: number) => this.offsetOf(n, offset);
    // in an equation, the equation itself
    const [from, to] = line ? [0, 1].map((k) => place(line, [...line.childNodes].indexOf(field) + k)) : r ? [place(r.startContainer, r.startOffset), place(r.endContainer, r.endOffset)] : [0, 0];
    const next = tintedAt(this.source(), true, from, to, kind);
    if (next) this.rewrite(next.value, next.at);
    return next !== null;
  }

  undo() {
    this.travel(-1);
  }
  redo() {
    this.travel(1);
  }

  // ---------- lines ----------

  private lines = () => [...this.root.children].filter((x): x is HTMLElement => x.classList.contains("ln"));

  private runs(line: HTMLElement): Run[] {
    return [...line.childNodes].map((n): Run => (isField(n) ? { t: "math", latex: latexIn(n) } : { t: "text", v: bare(n.textContent ?? "") }));
  }

  private newLine(runs: readonly Run[] = []) {
    const line = document.createElement("div");
    line.className = "ln";
    line.append(...runs.map((x) => (x.t === "math" ? this.newField(x.latex) : document.createTextNode(x.v))));
    return line;
  }

  private newField(latex = ""): Field {
    const field = document.createElement("span") as unknown as Field;
    field.className = "pf";
    field.contentEditable = "false";
    field.dir = "ltr";
    field.dataset.latex = latex;
    const mf = new MathfieldElement();
    mf.setAttribute("math-virtual-keyboard-policy", "manual");
    mf.setAttribute("aria-label", "משוואה");
    // the settings are forgotten when the element moves to another line
    mf.addEventListener("mount", () => settle(mf));
    mf.addEventListener("input", (e) => {
      e.stopPropagation();
      this.fieldChanged();
      this.suggest(field);
    });
    mf.addEventListener("move-out", (e) => {
      const way = e.detail.direction;
      e.preventDefault();
      const line = this.lineAt(field)!;
      if (way === "upward" || way === "downward") this.enterLine((way === "upward" ? line.previousElementSibling : line.nextElementSibling) as HTMLElement | null);
      else this.leave(field, (way === "forward") === (line.dir === "ltr") ? "after" : "before");
    });
    for (const type of ["focus", "selection-change"] as const) mf.addEventListener(type, () => this.suggest(field));
    mf.addEventListener("blur", () => {
      this.ghost.hide(mf);
      if (this.absOpen === field) this.absOpen = null;
    });
    mf.value = latex.replace(/\{\}/g, "\\placeholder{}"); // the empty places can be filled later
    field.append(mf);
    return field;
  }

  /** The next term of the equation before this one. Only at the end of a line, because in the middle there is something after the caret. */
  private suggest(field: Field) {
    if (field !== this.active) return; // MathLive tells some time later, when the caret may already be in another field
    const only = this.lineAt(field)?.classList.contains("only");
    this.ghost.update(only ? field.firstChild : null, () => {
      const before = [...this.root.querySelectorAll<Field>(".pf")];
      return before.slice(0, before.indexOf(field)).map(latexIn).reverse().find(Boolean) ?? null;
    });
  }

  private fieldAt = (n: EventTarget | null) => (n instanceof Element ? (n.closest(".pf") as Field | null) : null);
  private lineAt(n: Node | null): HTMLElement | null {
    const el = n instanceof Element ? n : n?.parentElement;
    const line = el?.closest<HTMLElement>(".ln");
    return line && this.root.contains(line) ? line : null;
  }

  /** Brings the page back to flat lines after the browser changed it. */
  private tidy() {
    const loose = [...this.root.childNodes].filter((n) => !(n instanceof HTMLElement && n.classList.contains("ln")));
    for (const n of loose) {
      const line = this.newLine();
      n.replaceWith(line);
      line.append(n);
    }
    if (!this.root.firstChild) this.root.append(this.newLine());
    for (const line of this.lines()) {
      for (const n of [...line.childNodes]) {
        if (n instanceof HTMLElement && !isField(n)) {
          if (n.tagName === "BR") {
            if (line.childNodes.length > 1) n.remove();
          } else n.replaceWith(...n.childNodes);
        }
      }
      for (const f of [...line.childNodes].filter(isField)) {
        if (!(f.previousSibling instanceof Text)) f.before(EDGE);
        if (!(f.nextSibling instanceof Text)) f.after(EDGE);
      }
      if (!line.firstChild) line.append(document.createElement("br"));
      const runs = this.runs(line);
      line.dir = directionOf(runs);
      line.classList.toggle("only", runs.filter((x) => x.t === "math").length === 1 && runs.every((x) => x.t === "math" || !x.v.trim()));
    }
    const [first] = this.lines();
    this.root.toggleAttribute("data-empty", this.lines().length === 1 && this.runs(first).every((x) => x.t === "text" && !x.v));
  }

  /** The colours of the markers. They are painted over the text, so nothing in the page changes. */
  private paint() {
    if (!("highlights" in CSS)) return;
    const colors = loadSetting("tintColors");
    const css = colors.map((c, i) => `::highlight(tint${i}){background-color:${c}}`).join("") + "::highlight(tint-sign){color:#9aa3b5}";
    // this runs on every key, and a new text makes the browser count all its styles again
    if (this.style.textContent !== css) this.style.textContent = css;
    const found = colors.map((): Range[] => []);
    const signs: Range[] = [];
    for (const line of this.lines()) {
      const runs = this.runs(line);
      const source = lineOf(runs);
      const at: (Range[] | undefined)[] = []; // what every place in the source is painted with
      for (const text of textsOf(source, true))
        for (const x of piecesOf(source.slice(text.from, text.to))) for (let i = x.from; i < x.to; i++) at[text.from + i] = x.t === "tint" ? signs : x.tint === undefined ? undefined : found[x.tint];
      let place = 0;
      for (const [i, n] of [...line.childNodes].entries()) {
        const run = runs[i];
        if (isField(n) && run.t === "math") {
          const mine = found.indexOf(at[place]!);
          n.style.background = mine < 0 ? "" : colors[mine];
          place += run.latex ? run.latex.length + 2 : 0;
        }
        if (!(n instanceof Text)) continue;
        let last: Range[] | undefined;
        for (let i = 0; i < n.data.length; i++) {
          const own = n.data[i] === EDGE ? undefined : at[place];
          place += lengthOf(n.data[i]);
          if (own && own !== last) {
            const range = document.createRange();
            range.setStart(n, i);
            own.push(range);
          }
          own?.[own.length - 1].setEnd(n, i + 1);
          last = own;
        }
      }
    }
    [...found, signs].forEach((ranges, i) => CSS.highlights.set(i < found.length ? `tint${i}` : "tint-sign", new Highlight(...ranges)));
  }

  /** Moves the equations that stand under each other, after they were drawn. */
  private level() {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => {
      this.paint();
      const lines = this.lines();
      const fields = lines.map((l) => (l.classList.contains("only") ? ([...l.childNodes].find(isField) ?? null) : null));
      const level = this.even ? evenLines(fields.map((f) => f && latexIn(f))) : [];
      const size = parseFloat(getComputedStyle(this.root).fontSize);
      // an empty place that is still waiting to be filled has a width too
      const starts = level.map((x, i) => (x ? signAt(fields[i]!.firstChild, startOf({ ...x, left: x.left.replaceAll("{}", "{\\square}") }, size)) : 0));
      const align = getComputedStyle(this.root).getPropertyValue("--align").trim();
      lines.forEach((line, i) => {
        const own = level[i];
        line.classList.toggle("even", Boolean(own));
        if (!own) return line.style.removeProperty("padding-left");
        const group = lines.map((_, k) => k).filter((k) => level[k]?.group === own.group);
        const before = Math.max(...group.map((k) => starts[k]));
        const width = before + Math.max(...group.map((k) => fields[k]!.offsetWidth - starts[k]));
        const room = Math.max(0, line.clientWidth - width);
        line.style.paddingLeft = `${(align === "left" ? 0 : align === "right" ? room : room / 2) + before - starts[i]}px`;
      });
    });
  }

  // ---------- history ----------

  private changed() {
    this.level();
    const source = this.source();
    if (source !== this.history[this.at]) {
      const now = Date.now();
      // letters that are typed one after the other are one step
      const same = this.at > 0 && this.at === this.history.length - 1 && now - this.lastChange < 700 && source.split("\n").length === this.history[this.at].split("\n").length;
      this.history = [...this.history.slice(0, same ? this.at : this.at + 1), source].slice(-300);
      this.at = this.history.length - 1;
      this.lastChange = now;
    }
    this.on.change(source);
  }

  private travel(step: -1 | 1) {
    const source = this.history[this.at + step];
    if (source === undefined) return;
    this.at += step;
    this.lastChange = 0;
    const line = this.write(source);
    if (line) this.enterLine(line);
    else this.focus();
    this.on.change(source);
  }

  private fieldChanged() {
    this.root.removeAttribute("data-empty");
    this.changed();
  }

  // ---------- the caret ----------

  /** The selection, when it's in the text of the page and not in an equation. */
  private caret(): Range | null {
    const s = getSelection();
    if (!s?.rangeCount) return null;
    const r = s.getRangeAt(0);
    return this.root.contains(r.startContainer) && !this.fieldAt(r.startContainer instanceof Element ? r.startContainer : r.startContainer.parentElement) ? r : null;
  }

  private place(node: Node, offset: number) {
    this.active = null;
    this.root.focus();
    const r = document.createRange();
    r.setStart(node, offset);
    r.collapse(true);
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(r);
    this.range = r.cloneRange();
  }

  /** A place in the page, as a place in its source. */
  private offsetOf(node: Node, offset: number): number {
    const lines = this.lines();
    const line = this.lineAt(node);
    if (!line) return lines.slice(0, offset).reduce((s, l) => s + lineOf(this.runs(l)).length + 1, 0);
    const before = lines.slice(0, lines.indexOf(line)).reduce((s, l) => s + lineOf(this.runs(l)).length + 1, 0);
    const own = [...line.childNodes];
    const upTo = node === line ? offset : own.findIndex((n) => n.contains(node));
    const text = node instanceof Text ? lengthOf(node.data.slice(0, offset)) : 0;
    return before + own.slice(0, upTo).reduce((s, n) => s + (isField(n) ? latexIn(n).length + 2 : lengthOf(n.textContent ?? "")), 0) + text;
  }

  private placeAt(offset: number) {
    let left = offset;
    for (const line of this.lines()) {
      const length = lineOf(this.runs(line)).length;
      if (left > length) {
        left -= length + 1;
        continue;
      }
      let last: Text | null = null;
      for (const n of line.childNodes) {
        const size = isField(n) ? latexIn(n).length + 2 : lengthOf(n.textContent ?? "");
        if (n instanceof Text) {
          last = n;
          if (left <= size) {
            let at = 0;
            while (at < n.data.length && lengthOf(n.data.slice(0, at)) < left) at++;
            this.place(n, at);
            return line.scrollIntoView({ block: "nearest" });
          }
        }
        left -= size;
      }
      if (last) this.place(last, last.data.length);
      else this.place(line, 0);
      return line.scrollIntoView({ block: "nearest" });
    }
  }

  /** Another source, as a step of undo of its own. */
  private rewrite(source: string, at: number) {
    this.write(source);
    this.placeAt(at);
    this.lastChange = 0;
    this.changed();
  }

  /** What a key does in a section: the next one, a part of the one above, and so on. */
  private section(key: Parameters<typeof sectionKey>[2]): boolean {
    const r = this.caret();
    if (!r?.collapsed) return false;
    const next = sectionKey(this.source(), this.offsetOf(r.startContainer, r.startOffset), key);
    if (next) this.rewrite(next.value, next.at);
    return next !== null;
  }

  private enterField(field: Field, where: "start" | "end") {
    this.active = field;
    const mf = field.firstChild;
    focusNow(mf);
    mf.position = where === "start" ? 0 : mf.lastOffset;
    mf.scrollIntoView({ block: "nearest" });
  }

  private leave(field: Field, side: "before" | "after") {
    if (!latexIn(field)) {
      this.removeField(field);
      return;
    }
    const text = (side === "after" ? field.nextSibling : field.previousSibling) as Text;
    this.place(text, side === "after" ? (text.data.startsWith(EDGE) ? 1 : 0) : text.data.length);
  }

  private enterLine(line: HTMLElement | null) {
    if (!line) return;
    const only = line.classList.contains("only") && [...line.childNodes].find(isField);
    if (only) return this.enterField(only, "end");
    const last = line.lastChild!;
    if (last instanceof Text) this.place(last, last.data.length);
    else this.place(line, 0);
    line.scrollIntoView({ block: "nearest" });
  }

  private openField(): Field {
    let r = this.caret();
    if (!r) {
      this.focus();
      r = this.caret()!;
    }
    r.collapse(false);
    const field = this.newField();
    const line = this.lineAt(r.startContainer) ?? this.lines()[0];
    if (r.startContainer === line || !line.contains(r.startContainer)) line.insertBefore(field, line.childNodes[r.startOffset] ?? null);
    else r.insertNode(field);
    this.tidy();
    this.enterField(field, "end");
    return field;
  }

  private removeField(field: Field) {
    const line = this.lineAt(field)!;
    const [before, after] = [field.previousSibling as Text, field.nextSibling as Text];
    const at = bare(before.data).length;
    before.data = bare(before.data) + bare(after.data);
    after.remove();
    field.remove();
    if (!before.data) before.remove();
    this.tidy();
    if (before.isConnected) this.place(before, at);
    else this.place(line, 0);
    this.changed();
  }

  /** What stands next to the caret in the text, on one side of it. */
  private beside(r: Range, side: -1 | 1): { kind: "text" | "edge" } | { kind: "field"; field: Field } {
    const { startContainer: node, startOffset: at } = r;
    let next: Node | null;
    if (node instanceof Text) {
      if (bare(side < 0 ? node.data.slice(0, at) : node.data.slice(at))) return { kind: "text" };
      next = side < 0 ? node.previousSibling : node.nextSibling;
    } else next = node.childNodes[side < 0 ? at - 1 : at] ?? null;
    while (next && !isField(next) && !bare(next.textContent ?? "")) next = side < 0 ? next.previousSibling : next.nextSibling;
    if (isField(next)) return { kind: "field", field: next };
    return { kind: next ? "text" : "edge" };
  }

  // ---------- keys ----------

  private key(e: KeyboardEvent) {
    const used = this.on.key(e) || this.common(e) || (this.fieldAt(e.target) ? this.inField(e, this.fieldAt(e.target)!) : this.inText(e));
    if (!used) return;
    e.preventDefault();
    e.stopPropagation();
  }

  private common(e: KeyboardEvent): boolean {
    const ctrl = (e.ctrlKey || e.metaKey) && !e.altKey;
    if (ctrl && e.code === "KeyZ") e.shiftKey ? this.redo() : this.undo();
    else if (ctrl && e.code === "KeyY") this.redo();
    else if (ctrl && e.key === "Enter") this.on.submit();
    else if (e.key === "Escape") this.on.close(); // in a field it would open MathLive's own LaTeX mode
    else if (e.altKey && !e.ctrlKey && (e.key === "=" || e.code === "Equal")) this.toggle();
    else if (isFlipKey(e)) this.flip();
    else return false;
    return true;
  }

  private inField(e: KeyboardEvent, field: Field): boolean {
    const mf = field.firstChild;
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    const before = () => (mf.selectionIsCollapsed ? mf.getValue(Math.max(0, mf.position - 1), mf.position, "latex") : "");
    if (e.key === "\\") {
      this.on.menu("\\", caretBox(mf));
      return true;
    }
    if (e.key === "/") {
      const placeholder = !mf.selectionIsCollapsed && !/^\\placeholder\{\}$/.test(mf.getValue(mf.selection, "latex"));
      if (placeholder || slashIsFraction(before())) return false;
      this.on.menu("/", caretBox(mf));
      return true;
    }
    if (e.key === "|") {
      if (this.absOpen === field) {
        this.absOpen = null;
        mf.executeCommand("moveAfterParent");
        return true;
      }
      // P(A|B) and {x|x>0}, but 2|x|
      if (/^\\left(\(|\\\{|\\lbrace)/.test(around(mf)) && slashIsFraction(before())) mf.insert("\\mid ");
      else {
        mf.insert("\\left|#0\\right|", { selectionMode: "placeholder", format: "latex" });
        this.absOpen = field;
      }
      this.fieldChanged();
      return true;
    }
    if (e.key === "Tab" && !e.shiftKey && this.ghost.accept()) {
      this.fieldChanged();
      this.suggest(field);
      return true;
    }
    if (e.key === "Tab" && !latexIn(field) && !mf.getValue()) {
      this.removeField(field); // MathLive would leave it, and then look for it
      return true;
    }
    if (e.key === "Enter") {
      this.newLineAfter(field);
      return true;
    }
    if (e.key === "Backspace" && !latexIn(field) && !mf.getValue()) {
      this.removeField(field);
      return true;
    }
    // with a Hebrew keyboard the key X writes "ס", and there are no Hebrew letters in an equation
    if (/^[א-ת]$/.test(e.key) && mf.mode !== "text") {
      mf.executeCommand(["typedText", latinOf(e.key)]);
      for (const [name, latex] of FUNCTIONS) {
        const from = mf.position - name.length;
        if (from < 0 || mf.getValue(from, mf.position, "latex") !== name) continue;
        mf.selection = { ranges: [[from, mf.position]] };
        mf.insert(latex);
        break;
      }
      this.fieldChanged();
      return true;
    }
    return false;
  }

  /** Enter in an equation: a row in a matrix or a system, and otherwise the next line of the page. */
  private newLineAfter(field: Field) {
    const mf = field.firstChild;
    const line = this.lineAt(field)!;
    if (cellChanges(mf)) {
      changeCells(mf, "row");
      return this.fieldChanged();
    }
    if (!line.classList.contains("only")) {
      this.leave(field, "after");
      return this.split();
    }
    if (!latexIn(field)) {
      // Enter in an empty equation goes back to text
      return this.removeField(field);
    }
    const next = this.newLine();
    const fresh = this.newField();
    next.append(fresh);
    line.after(next);
    this.tidy();
    this.enterField(fresh, "end");
    this.changed();
  }

  private inText(e: KeyboardEvent): boolean {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    const r = this.caret();
    if (!r) return false;
    if (e.key === "Enter") {
      this.split();
      return true;
    }
    if (!r.collapsed) return false;
    const key = e.key === "Tab" && e.shiftKey ? "Shift+Tab" : e.key;
    if ((key === "Tab" || key === "Shift+Tab" || key === "Backspace" || key === " ") && this.section(key)) return true;
    const box = () => {
      const b = r.getBoundingClientRect();
      return b.height ? b : this.lineAt(r.startContainer)!.getBoundingClientRect();
    };
    if (e.key === "\\") {
      this.on.menu("\\", box());
      return true;
    }
    if (e.key === "/") {
      const before = r.startContainer instanceof Text ? bare(r.startContainer.data.slice(0, r.startOffset)) : "";
      if (before && !/\s$/.test(before)) return false;
      this.on.menu("/", box());
      return true;
    }
    const line = this.lineAt(r.startContainer);
    if (!line) return false;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      if (e.shiftKey) return false;
      const forward = (e.key === "ArrowRight") === (line.dir === "ltr");
      const next = this.beside(r, forward ? 1 : -1);
      if (next.kind !== "field") return false;
      this.enterField(next.field, e.key === "ArrowRight" ? "start" : "end");
      return true;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      const next = (e.key === "ArrowUp" ? line.previousElementSibling : line.nextElementSibling) as HTMLElement | null;
      // an equation alone in its line has no text for the caret to land in
      if (e.shiftKey || !next?.classList.contains("only") || line.offsetHeight > 60) return false;
      this.enterLine(next);
      return true;
    }
    if (e.key === "Backspace" || e.key === "Delete") {
      const back = e.key === "Backspace";
      const next = this.beside(r, back ? -1 : 1);
      if (next.kind === "text") return false;
      if (next.kind === "field") {
        if (latexIn(next.field)) this.enterField(next.field, back ? "end" : "start");
        else this.removeField(next.field);
        return true;
      }
      const [first, second] = back ? [line.previousElementSibling as HTMLElement | null, line] : [line, line.nextElementSibling as HTMLElement | null];
      if (first && second) this.join(first, second);
      return true;
    }
    return false;
  }

  /** Enter in the text: what is after the caret goes to a new line. */
  private split() {
    const r = this.caret();
    if (!r) return;
    if (!r.collapsed) {
      document.execCommand("delete");
      this.tidy();
    }
    if (this.section("Enter")) return;
    const at = this.caret()!;
    const line = this.lineAt(at.startContainer) ?? this.lines()[0];
    const rest = document.createRange();
    rest.setStart(at.startContainer, at.startOffset);
    rest.setEnd(line, line.childNodes.length);
    const next = this.newLine();
    next.append(rest.extractContents());
    line.after(next);
    this.dropEmpty(line);
    this.dropEmpty(next);
    this.tidy();
    const first = next.firstChild!;
    this.place(first instanceof Text ? first : next, 0);
    next.scrollIntoView({ block: "nearest" });
    this.changed();
  }

  private join(first: HTMLElement, second: HTMLElement) {
    const only = [...first.childNodes].find(isField);
    if (first.classList.contains("only") && only && this.runs(second).every((x) => x.t === "text" && !x.v)) {
      second.remove();
      this.enterField(only, "end");
      return this.changed();
    }
    this.dropEmpty(first);
    this.dropEmpty(second);
    const last = first.lastChild;
    const at = last instanceof Text ? last.data.length : 0;
    first.append(...second.childNodes);
    second.remove();
    this.tidy();
    if (last instanceof Text) this.place(last, at);
    else if (isField(last)) this.leave(last, "after");
    else {
      const start = first.firstChild!;
      this.place(start instanceof Text ? start : first, 0);
    }
    this.changed();
  }

  private dropEmpty(line: HTMLElement) {
    for (const n of [...line.childNodes]) if (!isField(n) && !bare(n.textContent ?? "")) n.remove();
  }

  // ---------- the clipboard ----------

  private copy(e: ClipboardEvent): boolean {
    const r = this.caret();
    if (!r || r.collapsed || this.fieldAt(e.target)) return false;
    const text = this.lines().filter((l) => r.intersectsNode(l)).map((line) =>
      lineOf([...line.childNodes].filter((n) => r.intersectsNode(n)).map((n): Run => {
        if (isField(n)) return { t: "math", latex: latexIn(n) };
        const s = n.textContent ?? "";
        return { t: "text", v: bare(s.slice(n === r.startContainer ? r.startOffset : 0, n === r.endContainer ? r.endOffset : s.length)) };
      })),
    ).join("\n");
    e.preventDefault();
    fillClipboard(e.clipboardData, [{ source: text, page: { align: "center", even: this.even } }]);
    return true;
  }

  /** What is selected inside an equation. */
  private copyInside(e: ClipboardEvent): boolean {
    const mf = this.fieldAt(e.target)?.firstChild;
    const latex = mf && !mf.selectionIsCollapsed ? mf.getValue(mf.selection, "latex-expanded").trim() : "";
    if (!latex) return false;
    e.preventDefault();
    e.stopPropagation();
    fillClipboard(e.clipboardData, [{ source: `$$${latex}$$`, page: { align: "center" } }], `$${latex}$`);
    return true;
  }

  private paste(text: string) {
    const lines = text.replace(/\r\n?/g, "\n").split("\n");
    if (!this.caret()) this.resume();
    lines.forEach((line, i) => {
      if (i) this.split();
      for (const x of runsOf(line)) {
        if (x.t === "text") document.execCommand("insertText", false, x.v);
        else {
          const r = this.caret()!;
          r.collapse(false);
          const field = this.newField(x.latex);
          const at = this.lineAt(r.startContainer)!;
          if (r.startContainer === at) at.insertBefore(field, at.childNodes[r.startOffset] ?? null);
          else r.insertNode(field);
          this.tidy();
          this.leave(field, "after");
        }
      }
    });
    this.changed();
  }
}

/** How long a text is in the source, where a dollar sign is written with a backslash. */
const lengthOf = (text: string) => bare(text).replaceAll("$", "\\$").length;

/** Possible only once the element is in the document. */
function settle(mf: MathfieldElement) {
  if (!mf.isConnected) return;
  mf.smartFence = true;
  mf.inlineShortcuts = TYPED;
}

/** `mf.focus()` moves the keyboard to the field only 60 ms later, and the first letters would be written outside it. */
export function focusNow(mf: MathfieldElement) {
  settle(mf);
  const sink = mf.shadowRoot?.querySelector<HTMLElement>(".ML__keyboard-sink");
  if (sink) sink.focus({ preventScroll: true });
  else mf.focus();
}

/** The LaTeX of the smallest structure that the caret is in. */
function around(mf: MathfieldElement): string {
  const depth = mf.getElementInfo(mf.position)?.depth ?? 0;
  for (let i = mf.position + 1; depth > 0 && i <= mf.lastOffset; i++) {
    const next = mf.getElementInfo(i);
    if ((next?.depth ?? 0) < depth) return next?.latex ?? "";
  }
  return "";
}

/** Where a relation sign that should be about here really is in the field: MathLive's spaces aren't exactly those of the board. */
function signAt(mf: MathfieldElement, about: number): number {
  const zoom = zoomOf(mf);
  const left = mf.getBoundingClientRect().left + 3 * zoom; // the border and the padding
  const signs = [...(mf.shadowRoot?.querySelectorAll("span") ?? [])].filter((x) => !x.children.length && /^[=<>≤≥≠≈∼≡∈→⇒⟹⇔⟺⊂⊆∝≅]$/.test(x.textContent ?? "")).map((x) => (x.getBoundingClientRect().left - left) / zoom);
  const near = signs.sort((a, b) => Math.abs(a - about) - Math.abs(b - about))[0];
  return near !== undefined && Math.abs(near - about) < 10 ? near : about;
}

import type { MathfieldElement } from "mathlive";
import { loadSetting } from "../settings";
import { zoomOf } from "../ui/zoom";
import { pictureOf } from "./MathView";
import { nextTerm } from "./nextTerm";

/** Where the caret of a field is on the screen. */
export function caretBox(mf: MathfieldElement): DOMRect {
  const caret = mf.shadowRoot?.querySelector(".ML__caret, .ML__text-caret, .ML__latex-caret, .ML__selection");
  const box = caret?.getBoundingClientRect();
  return box?.height ? box : mf.getBoundingClientRect();
}

/** The next term of the line above, in grey after the caret. Tab writes it. */
export class Ghost {
  private img = document.createElement("img");
  private next: { mf: MathfieldElement; latex: string } | null = null;
  private frame = 0;
  private waiting: (() => void) | null = null;

  /** `host`: the element that holds the field, with a position of its own. */
  constructor(private host: HTMLElement) {
    this.img.className = "math-img ghost-term";
    this.img.hidden = true;
    host.append(this.img);
  }

  /** After every key and every change. The place of the caret is known only after the field is drawn. */
  update(mf: MathfieldElement | null | undefined, above: () => string | null) {
    cancelAnimationFrame(this.frame);
    this.hide();
    this.waiting = mf && loadSetting("nextTerm") ? () => this.show(mf, above) : null;
    if (this.waiting) this.frame = requestAnimationFrame(() => this.now());
  }
  private now() {
    this.waiting?.();
    this.waiting = null;
  }

  private show(mf: MathfieldElement, above: () => string | null) {
    // MathLive's empty places, and a caret inside the equation, wait for something else
    if (!mf.isConnected || !mf.hasFocus() || mf.mode !== "math" || !mf.selectionIsCollapsed || mf.position !== mf.lastOffset || mf.value.includes("\\placeholder")) return;
    const line = above();
    const latex = line && nextTerm(line, mf.getValue("latex-expanded"));
    const size = parseFloat(getComputedStyle(mf).fontSize);
    const picture = latex && pictureOf(latex, size);
    if (!picture) return;
    const [caret, frame] = [caretBox(mf), this.host.getBoundingClientRect()];
    const zoom = zoomOf(this.host);
    const x = caret.width > 4 ? caret.left + 4 : caret.right; // an empty field may have no caret yet
    Object.assign(this.img, { src: picture.url, alt: latex, title: "Tab כותב את האיבר הבא מהשורה הקודמת", hidden: false });
    Object.assign(this.img.style, { width: `${picture.width}px`, left: `${(x - frame.left) / zoom + this.host.scrollLeft + 3}px`, top: `${(caret.top + caret.height / 2 - frame.top) / zoom + this.host.scrollTop - picture.height / 2}px` });
    this.next = { mf, latex };
  }

  /** `of`: only when it belongs to this field. One that lost the focus says so after the next one already has it. */
  hide(of = this.next?.mf) {
    if (of !== this.next?.mf) return;
    this.img.hidden = true;
    this.next = null;
  }

  /** false: there was nothing to write. */
  accept(): boolean {
    this.now(); // Tab may come before the picture
    if (!this.next) return false;
    const { mf, latex } = this.next;
    mf.insert(latex, { format: "latex", selectionMode: "after" });
    return true;
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.img.remove();
  }
}

import { onPaths } from "../probability/branches";
import { dot, estimateTextWidth, line, text, type Skeleton } from "../probability/shapes";
import { joinTerms } from "../linalg/field";
import { isSumTex } from "../steps/common";

/** The tree of the chain rule: z at the top, its variables under it, and under each of them what it depends on. Pure. */

/** What a branch keeps on the board: its place ("0.1"), what is at its end, and its derivative, as a name and as it was calculated, in LaTeX. */
export interface ChainBranch { path: string; to: string; name: string; value: string }

const isLeaf = (path: string) => path.includes(".");
/** Which of the inner variables is at the end. */
const endOf = (path: string) => path.split(".")[1];
/** The variables depend on t alone, and not on u and v. */
const isSingle = (branches: readonly ChainBranch[]) => !branches.some((b) => endOf(b.path) === "1");
export const derivativeName = (of: string, by: string, single: boolean) => (single ? `\\frac{d${of}}{d${by}}` : `\\frac{\\partial ${of}}{\\partial ${by}}`);

const [DEEP, SIZE] = [130, 24];
/** Each variable comes before what is under it. */
export function drawTree(branches: readonly ChainBranch[]): Skeleton[] {
  const leaves = branches.filter((b) => isLeaf(b.path));
  const wide = isSingle(branches) ? 150 : 105;
  const placeOf = (path: string) => {
    const mine = leaves.flatMap((b, i) => (b.path === path || b.path.startsWith(`${path}.`) ? [i] : []));
    return ((mine[0] + mine[mine.length - 1]) / 2 - (leaves.length - 1) / 2) * wide;
  };
  const out: Skeleton[] = [dot(0, 0), text(0, -20, "z", { size: SIZE })];
  for (const b of branches) {
    const above = isLeaf(b.path) ? branches.find((t) => t.path === b.path[0])! : null;
    // a branch begins under the letter of its variable
    const [x1, y1] = above ? [placeOf(above.path), DEEP + 38] : [0, 0];
    const [x2, y2] = [placeOf(b.path), above ? 2 * DEEP + 30 : DEEP];
    const name = b.name.replace(/\\frac\{(.*)\}\{(.*)\}/, "$1/$2").replace(/\\partial /g, "∂");
    const side = x2 < x1 || (x2 === x1 && !above) ? -1 : 1;
    out.push({ ...line(x1, y1, x2, y2), customData: { chain: b } } as Skeleton);
    out.push(text(x2, y2 + 18, b.to, { size: SIZE }));
    out.push(text((x1 + x2) / 2 + side * (12 + estimateTextWidth(name, 18) / 2), (y1 + y2) / 2 - 4, name, { size: 18, color: "#1971c2" }));
  }
  return out;
}

/** A sum, or something with a minus before it, needs brackets in a product. */
const factor = (tex: string, first: boolean) => (isSumTex(tex) || (!first && tex.startsWith("-")) ? `\\left(${tex}\\right)` : tex);
/** The paths of one derivative go together, so another inner variable begins a new one. */
export const toggledPath = (picked: readonly string[], path: string): string[] =>
  picked.includes(path) ? picked.filter((p) => p !== path) : [...picked.filter((p) => endOf(p) === endOf(path)), path].sort();

/** The products along the paths, with names and with values. All the paths to one variable are its derivative. */
export function chainTex(branches: readonly ChainBranch[], picked: readonly string[]): string {
  const at = new Map(branches.map((b) => [b.path, b]));
  const along = (path: string) => [...onPaths([path])].map((p) => at.get(p)!);
  const names = picked.map((p) => along(p).map((b) => b.name).join("\\cdot ")).join("+");
  const values = joinTerms(picked.map((p) => along(p).map((b, i) => factor(b.value, i === 0)).join("\\cdot ")));
  const all = branches.filter((b) => isLeaf(b.path) && endOf(b.path) === endOf(picked[0]));
  return `${picked.length === all.length ? `${derivativeName("z", all[0].to, isSingle(branches))}=` : ""}${names}=${values}`;
}

import type { EmbedSize } from "./embedSize";

let request: ((id: string, size: EmbedSize) => void) | null = null;
/** Set by the board: gives a graph or a simulation another size. */
export const onEmbedSize = (fn: typeof request) => {
  request = fn;
  return () => {
    request = null;
  };
};

const SIZES: { size: EmbedSize; label: string; title: string }[] = [
  { size: "small", label: "קטן", title: "שליש מרוחב המסך" },
  { size: "half", label: "חצי", title: "חצי מרוחב המסך" },
  { size: "wide", label: "רחב", title: "כל רוחב המסך. מה שמתחת יורד, וחוזר למקומו כשמקטינים" },
];

/** The buttons of the size, in the bar of a graph and of a simulation. */
export const EmbedSizes = ({ id }: { id: string }) => (
  <span className="graph-zoom embed-sizes" role="group" aria-label="גודל על הלוח">
    {SIZES.map(({ size, label, title }) => <button key={size} title={title} onClick={() => request?.(id, size)}>{label}</button>)}
  </span>
);

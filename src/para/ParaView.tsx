import { useMemo } from "react";
import { installFonts, textFont } from "../fonts/fonts";
import { parseParagraph } from "./parse";
import { paragraphHtml } from "./renderParagraph";

/** Paragraph source (text with $formulas$) shown in the interface. Text is escaped by paragraphHtml. */
export function ParaView({ source, fontSize = 15 }: { source: string; fontSize?: number }) {
  installFonts();
  const font = textFont();
  const html = useMemo(() => {
    try {
      return paragraphHtml(parseParagraph(source), { fontSize, color: "currentColor" });
    } catch {
      return "";
    }
    // Hebrew inside a formula has the font written in it
  }, [source, fontSize, font]);
  return html ? <span className="rich" dangerouslySetInnerHTML={{ __html: html }} /> : <code dir="ltr">{source}</code>;
}

import { Fragment } from "react";
import { MathView } from "./MathView";

/** A short text with $...$ formulas, for a hint or an error message. */
export const Rich = ({ text, fontSize = 13 }: { text: string; fontSize?: number }) => (
  <>{text.split("$").map((part, i) => <Fragment key={i}>{i % 2 ? <MathView latex={part} fontSize={fontSize} /> : part}</Fragment>)}</>
);

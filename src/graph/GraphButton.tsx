import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { BoardActions } from "../board/boardActions";
import type { GraphSeed } from "./seed";

/** The graphs of the open tool, by slot. Kept above the panel, because a panel hides its results while a field is half typed. */
export type GraphLinks = Map<string, { key: string; sent: string }>;
export const GraphLinksContext = createContext<GraphLinks>(new Map());

const slotOf = (key: string) => key.split(":")[0];
/** For a tool that was opened from its graph: the graph goes on following it. */
export const linksFrom = (key: string | undefined): GraphLinks => new Map(key ? [[slotOf(key), { key, sent: "" }]] : []);

/**
 * A tool's graph button. The first click adds the graph; from then on the graph follows every change in the
 * tool, until the teacher asks for another one. `slot` tells apart the graph buttons of one tool.
 */
export function GraphButton({ board, seed, slot = "graph", app = "graphing", children }: { board: BoardActions; seed: GraphSeed; slot?: string; app?: "graphing" | "3d"; children: ReactNode }) {
  const links = useContext(GraphLinksContext);
  const [, redraw] = useState(0);
  const link = links.get(slot);
  const text = JSON.stringify(seed);

  useEffect(() => {
    if (!link || link.sent === text) return;
    const t = setTimeout(() => {
      link.sent = text;
      board.graph(seed, app, { key: link.key, update: true });
    }, 350);
    return () => clearTimeout(t);
  });

  const send = (key: string) => {
    links.set(slot, { key, sent: text });
    board.graph(seed, app, { key });
    redraw((n) => n + 1);
  };
  const add = () => send(`${slot}:${crypto.randomUUID()}`);

  if (!link) return <button className="btn small self-start" onClick={add}>{children}</button>;
  return (
    <span className="graph-link">
      <button className="btn small on" onClick={() => send(link.key)} title="הגרף בלוח מתעדכן עם כל שינוי כאן. לחיצה מציגה אותו">✓ {children}: מתעדכן</button>
      <button className="btn small ghost" onClick={add} title="משאיר את הגרף הקודם כמו שהוא ומוסיף חדש">גרף נוסף</button>
    </span>
  );
}

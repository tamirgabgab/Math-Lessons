import { useEffect, useRef, useState } from "react";
import type { Point } from "../board/placement";
import { toast } from "../ui/dialogs";
import type { DesmosItem } from "./list";
import type { GraphSeed } from "./seed";
import type { Seen } from "./tangent";

export interface GraphAccess {
  read: () => { items: DesmosItem[]; view: Seen };
  change: (seed: GraphSeed) => void;
  /** Waits for a click on the graph. null: not any more. */
  pick: (done: ((at: Point) => void) | null) => void;
}

/** What a panel puts on a graph by clicks. `listOf` reads all of it from the graph, and `put` is one more, where the click was. null: it needs another click. */
export function useGraphClicks<T>({ read, change, pick }: GraphAccess, listOf: (items: DesmosItem[]) => T[], put: (items: DesmosItem[], view: Seen, at: Point) => GraphSeed | null) {
  const [list, setList] = useState(() => listOf(read().items));
  const [waiting, setWaiting] = useState(false);
  const latest = useRef(put);
  latest.current = put;
  const safely = (run: () => void) => {
    try {
      run();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const apply = (seed: GraphSeed) => {
    change(seed);
    setList(listOf(read().items));
  };
  const wait = () =>
    safely(() => {
      pick((at) => {
        setWaiting(false);
        safely(() => {
          const { items, view } = read();
          const seed = latest.current(items, view, at);
          if (seed) apply(seed);
          else wait();
        });
      });
      setWaiting(true);
    });
  useEffect(() => {
    if (!list.length) wait();
    return () => pick(null);
    // only when the panel opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { list, waiting, wait, safely, apply };
}

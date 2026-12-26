import { useCallback, useEffect, useRef, useState } from "react";
import { OPEN_LESSON } from "../openLessons";

/** How long the other tab gets to save and let go, before the lesson is taken from it. */
const PATIENCE = 8000;
const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

export interface BoardLock {
  /** "elsewhere": the lesson is open in another tab, and only that tab may save it. */
  state: "waiting" | "mine" | "elsewhere";
  /** Brings the lesson to this tab. The other one saves it first. */
  take: () => void;
  /** The board gives its last save here when it closes. The lesson isn't passed on before it ends. */
  lastSave: (run: () => Promise<void>) => void;
}

/** Two tabs with the same lesson would save over each other, so a lesson is open in one tab at a time. */
export function useBoardLock(boardId: string): BoardLock {
  const [state, setState] = useState<BoardLock["state"]>("waiting");
  const saving = useRef<Promise<void>>(Promise.resolve());
  const lost = useRef(false);
  const takeRef = useRef(() => {});
  const releaseRef = useRef(() => {});
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (!navigator.locks) return setState("mine"); // an old browser works as before
    const name = OPEN_LESSON + boardId;
    const channel = new BroadcastChannel(name);
    let closed = false;
    let letGo: (() => void) | null = null;

    /** Resolves to true once this tab holds the lesson. */
    const hold = (options: LockOptions) =>
      new Promise<boolean>((got) => {
        navigator.locks
          .request(name, options, (lock) => {
            if (!lock || closed) return got(false);
            lost.current = false;
            got(true);
            setState("mine");
            return new Promise<void>((free) => (letGo = free));
          })
          .catch(() => {
            // another tab took it without waiting for us, or our own waiting was cancelled
            got(false);
            if (!letGo) return;
            letGo = null;
            lost.current = true;
            setState("elsewhere");
          });
      });
    const release = () => {
      const free = letGo;
      letGo = null;
      if (free) void saving.current.finally(free);
    };

    /** The tab that was closed a moment ago (or this one, before a refresh) may still be letting go. */
    const open = async () => {
      for (let i = 0; i < 5 && !closed; i++) {
        if (i) await pause(150);
        if (letGo || (await hold({ ifAvailable: true }))) return;
      }
      if (!closed && !letGo) setState("elsewhere");
    };
    void open();

    takeRef.current = async () => {
      setState("waiting");
      channel.postMessage("take");
      const stop = new AbortController();
      const timer = setTimeout(() => stop.abort(), PATIENCE);
      const got = await hold({ signal: stop.signal });
      clearTimeout(timer);
      if (!got && !closed) await hold({ steal: true });
    };
    channel.onmessage = () => {
      if (!letGo) return;
      setState("elsewhere"); // the board closes and saves; see the effect below
    };
    releaseRef.current = release;
    const back = () => {
      if (document.visibilityState === "visible" && !letGo && stateRef.current === "elsewhere") void open(); // the other tab may have been closed
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", back);
      channel.close();
      release();
    };
  }, [boardId]);

  useEffect(() => {
    if (state === "elsewhere") releaseRef.current();
  }, [state]);

  return {
    state,
    take: useCallback(() => takeRef.current(), []),
    lastSave: useCallback((run) => {
      if (!lost.current) saving.current = run();
    }, []),
  };
}

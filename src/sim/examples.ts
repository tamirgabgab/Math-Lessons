import { ltr } from "./svg";
import type { Control, SimState } from "./types";

/** A ready example. `against`: a condition of the theorem fails, and its conclusion with it. */
export interface Example<S> {
  title: string;
  state: Partial<S>;
  against?: boolean;
}

/** The list of examples, first among the controls. `keys` decide which example is on the picture now. */
export function pickExample<S extends SimState>(s: S, list: readonly Example<S>[], keys: readonly (keyof S)[], own = "פונקציה שלי"): Control<S> {
  const now = list.findIndex((e) => keys.every((k) => !(k in e.state) || e.state[k] === s[k]));
  return {
    kind: "choice",
    label: "דוגמה",
    value: String(now),
    options: [
      ...(now < 0 ? [["-1", own] as const] : []),
      ...list.map((e, i) => [String(i), `${e.against ? "נגדית: " : ""}${/[א-ת]/.test(e.title) ? e.title : ltr(e.title)}`] as const),
    ],
    set: (i) => (list[Number(i)] ? { ...s, ...list[Number(i)].state } : s),
  };
}

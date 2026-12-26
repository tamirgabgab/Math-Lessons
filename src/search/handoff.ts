import type { Hit } from "./find";

/** What was chosen in the search of the home screen, until the new lesson is ready to get it. */
let waiting: { board: string; hit: Hit } | null = null;

export const leave = (board: string, hit: Hit) => (waiting = { board, hit });
export function take(board: string): Hit | null {
  const hit = waiting?.board === board ? waiting.hit : null;
  if (hit) waiting = null;
  return hit;
}

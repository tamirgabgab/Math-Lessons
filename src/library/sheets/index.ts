import { PROFILE_LIST, PROFILES, type ProfileId } from "../../profiles/profiles";
import { normalize } from "../search";
import algebra from "./algebra";
import calculus from "./calculus";
import calc2 from "./calc2";
import electricity from "./electricity";
import linear from "./linear";
import mechanics from "./mechanics";
import ode from "./ode";
import probability from "./probability";
import u4 from "./u4";
import type { Sheet } from "./types";

export const SHEETS: readonly Sheet[] = [...algebra, ...calculus, ...calc2, ...ode, ...linear, ...probability, ...u4, ...mechanics, ...electricity];

export const sheetsOf = (profile: ProfileId) => SHEETS.filter((s) => s.profiles.includes(profile));

/** Sheets with every word of the search in their title, keywords or labels. Those of this profile come first. */
export function searchSheets(query: string, profile: ProfileId, limit = 4, all = !PROFILES[profile].closed): { sheet: Sheet; from?: string }[] {
  const words = normalize(query).split(" ").filter(Boolean);
  if (!words.length) return [];
  return SHEETS.map((sheet) => {
    const title = normalize(sheet.title);
    const rest = normalize([...sheet.keywords, ...sheet.groups.flatMap((g) => [g.title, ...g.rows.map((x) => x.label ?? "")])].join(" "));
    const score = words.reduce((sum, w) => {
      const bare = w.length > 4 && /^[הבלומכש]/.test(w) ? w.slice(1) : w;
      const found = title.includes(bare) ? 3 : rest.includes(bare) ? 1 : 0;
      return found && sum >= 0 ? sum + found : -1;
    }, 0);
    const mine = sheet.profiles.includes(profile);
    return { sheet, score, mine, from: mine ? undefined : PROFILE_LIST.find((p) => sheet.profiles.includes(p.id))?.short };
  })
    .filter((x) => x.score > 0 && (x.mine || all))
    .sort((a, b) => Number(b.mine) - Number(a.mine) || b.score - a.score)
    .slice(0, limit)
    .map(({ sheet, from }) => ({ sheet, from }));
}

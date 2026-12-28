import { createContext, useContext } from "react";
import type { LibraryItem, TopicId } from "../library/types";
import { TOPICS } from "../library/topics";
import { PROFILES, type ProfileId, type TabDef } from "./profiles";

/** The profile that a tool was opened from. A few tools leave out what is beyond the program of 4 units. */
export const ProfileContext = createContext<ProfileId>("u5");
export const useFourUnits = () => useContext(ProfileContext) === "u4";
/** Not in the program of the school. */
export const useUniversity = () => !["u4", "u5"].includes(useContext(ProfileContext));

/** The tab of a profile that shows a topic. */
export const tabOf = (profile: ProfileId, topic: TopicId): TabDef | undefined =>
  PROFILES[profile].tabs.find((t) => t.topics.includes(topic));

const places = new Map<ProfileId, Map<string, TopicId>>();
/** Where a profile with a list of its own shows each card. */
function placesOf(profile: ProfileId): Map<string, TopicId> {
  let map = places.get(profile);
  if (!map) places.set(profile, (map = new Map(Object.entries(PROFILES[profile].cards ?? {}).flatMap(([topic, ids]) => ids.map((id) => [id, topic] as const)))));
  return map;
}

/** The topic under which a profile shows an item, or undefined when the profile doesn't have it. */
export function placeOf(profile: ProfileId, item: LibraryItem): TopicId | undefined {
  const { cards } = PROFILES[profile];
  if (item.builtin && cards) {
    const place = placesOf(profile).get(item.id);
    if (place) return place;
    if (cards[item.topic]) return undefined;
  }
  return !TOPICS[item.topic]?.within && tabOf(profile, item.topic) ? item.topic : undefined;
}

/** The items of a topic, as this profile shows them. */
export function itemsOf(items: readonly LibraryItem[], profile: ProfileId, topic: TopicId): LibraryItem[] {
  const list = PROFILES[profile].cards?.[topic];
  if (!list) return items.filter((i) => i.topic === topic);
  const byId = new Map(items.map((i) => [i.id, i]));
  return [...items.filter((i) => i.topic === topic && !i.builtin), ...list.map((id) => byId.get(id)).filter((i): i is LibraryItem => Boolean(i))];
}

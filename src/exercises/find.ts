import { normalize } from "../library/search";
import { topicTitle } from "../library/topics";
import type { LibraryItem, TopicId } from "../library/types";
import type { ProfileId } from "../profiles/profiles";
import { exerciseTabs } from "./topics";
import { LEVELS, type Exercise, type Level } from "./types";

/** A student of 4 units doesn't get what is beyond that program, and the statistics written for it stay there. */
const fits = (e: Exercise, profile: ProfileId) => e.units === "both" || e.units === (profile === "u4" ? "u4" : "u5");

/** The exercises of a profile in the order of its topics, and in a topic from easy to hard. */
export function exercisesOf(bank: readonly Exercise[], profile: ProfileId, topic: TopicId | "" = "", level: Level | 0 = 0): Exercise[] {
  const topics = topic ? [topic] : [...new Set(exerciseTabs(profile).flatMap((t) => t.topics))];
  return topics.flatMap((t) => bank.filter((e) => e.topic === t && fits(e, profile) && (!level || e.level === level)).sort((a, b) => a.level - b.level));
}

/** Exercises that have every word of the query in the topic, the tab, the level or the question. Those with the words in the topic come first. */
export function searchExercises(bank: readonly Exercise[], query: string, profile: ProfileId): Exercise[] {
  const words = normalize(query).split(" ").filter(Boolean);
  if (!words.length) return [];
  const tabs = exerciseTabs(profile);
  const found: { e: Exercise; score: number }[] = [];
  for (const e of exercisesOf(bank, profile)) {
    const place = normalize(`תרגיל תרגילים ${LEVELS[e.level]} ${topicTitle(e.topic)} ${tabs.filter((t) => t.topics.includes(e.topic)).map((t) => t.title).join(" ")}`);
    const text = normalize(e.question.replace(/\$[^$]*\$/g, " "));
    let score = 0;
    for (const w of words) {
      const bare = w.length > 4 && /^[הבלומכש]/.test(w) ? w.slice(1) : w;
      // the letters of a prefix may be in the question too: "בפירמידה" for "פירמידה"
      const has = (s: string) => s.split(" ").some((x) => [x, ...(/^[והבלמכש]/.test(x) ? [x.slice(1)] : []), ...(/^[וש][הבלמכש]/.test(x) ? [x.slice(2)] : [])].some((y) => y.startsWith(w) || y.startsWith(bare)));
      if (has(place)) score += 3;
      else if (has(text)) score += 1;
      else { score = 0; break; }
    }
    if (score) found.push({ e, score });
  }
  return found.sort((a, b) => b.score - a.score).map((x) => x.e);
}

const item = (e: Exercise, part: string, body: string): LibraryItem => ({ id: `exercise/${e.id}/${part}`, topic: e.topic, kind: "method", title: topicTitle(e.topic), body, keywords: [], builtin: true });
export const questionItem = (e: Exercise) => item(e, "question", e.question);
export const solutionItem = (e: Exercise) => item(e, "solution", `**פתרון**\n\n${e.solution.join("\n\n")}`);

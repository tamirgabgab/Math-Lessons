import type { Step } from "../../linalg/answers";
import algebra from "./algebra";
import type { Origins } from "./build";
import calculus from "./calculus";
import chance from "./chance";
import geometry from "./geometry";
import physics from "./physics";

/** The way to each central formula, by the id of its card. Loaded only when a way is opened; `ids.ts` is the light list. */
export const ORIGINS: Origins = { ...algebra, ...geometry, ...calculus, ...chance, ...physics };
export const originOf = (id: string): Step[] => ORIGINS[id];

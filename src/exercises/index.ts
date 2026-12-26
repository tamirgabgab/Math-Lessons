import algebra from "./content/algebra";
import probability from "./content/probability";
import geometry from "./content/geometry";
import analytic from "./content/analytic";
import space from "./content/space";
import vectors from "./content/vectors";
import complex from "./content/complex";
import statistics from "./content/statistics";
import trig from "./content/trig";
import calculus from "./content/calculus";
import powers from "./content/powers";
import sequences from "./content/sequences";
import type { Exercise } from "./types";

export const EXERCISES: readonly Exercise[] = [...algebra, ...sequences, ...probability, ...geometry, ...trig, ...calculus, ...powers, ...analytic, ...space, ...vectors, ...complex, ...statistics];

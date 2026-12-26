import algebra from "./algebra";
import probability from "./probability";
import geometry from "./geometry";
import analytic from "./analytic";
import space from "./space";
import vectors from "./vectors";
import complex from "./complex";
import statistics from "./statistics";
import trig from "./trig";
import calculus from "./calculus";
import powers from "./powers";
import sequences from "./sequences";
import type { Checks } from "./num";

/** Only the tests import this: the checks don't go to the site. */
export const CHECKS: Checks = { ...algebra, ...sequences, ...probability, ...geometry, ...trig, ...calculus, ...powers, ...analytic, ...space, ...vectors, ...complex, ...statistics };

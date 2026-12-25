import type { LibraryItem } from "../types";
import algebra from "./algebra";
import analytic from "./analytic";
import calculus from "./calculus";
import complex from "./complex";
import explog from "./explog";
import geometry from "./geometry";
import derivatives from "./infi/derivatives";
import integrals from "./infi/integrals";
import limits from "./infi/limits";
import proofs from "./infi/proofs";
import reals from "./infi/reals";
import infiSequences from "./infi/sequences";
import series from "./infi/series";
import linalg from "./linalg";
import powers from "./powers";
import probContinuous from "./prob/continuous";
import probDiscrete from "./prob/discrete";
import probJoint from "./prob/joint";
import probMoments from "./prob/moments";
import probSpace from "./prob/space";
import probability from "./probability";
import sequences from "./sequences";
import space from "./space";
import statEstimation from "./stat/estimation";
import statRegression from "./stat/regression";
import statSampling from "./stat/sampling";
import statTesting from "./stat/testing";
import trig from "./trig";
import vectors from "./vectors";
import words from "./words";

/** All built-in content, own-written for this app. Exam questions are copyrighted and must not be added. */
export const BUILTIN: readonly LibraryItem[] = [
  algebra, words, sequences, probability, geometry, trig, calculus, powers, explog, analytic, space, vectors, complex, linalg,
  reals, infiSequences, series, limits, derivatives, integrals, proofs,
  probSpace, probDiscrete, probContinuous, probMoments, probJoint,
  statSampling, statEstimation, statTesting, statRegression,
].flat();

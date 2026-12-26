import type { LibraryItem } from "../types";
import algebra from "./algebra";
import analytic from "./analytic";
import calculus from "./calculus";
import calc2Extrema from "./calc2/extrema";
import calc2Fields from "./calc2/fields";
import calc2Integrals from "./calc2/integrals";
import calc2Series from "./calc2/series";
import calc2Several from "./calc2/several";
import complex from "./complex";
import electricity from "./electricity";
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
import mechanics from "./mechanics";
import odeFirst from "./ode/first";
import odeLaplace from "./ode/laplace";
import odeSecond from "./ode/second";
import odeSystems from "./ode/systems";
import powers from "./powers";
import probContinuous from "./prob/continuous";
import probDiscrete from "./prob/discrete";
import probJoint from "./prob/joint";
import probMarkov from "./prob/markov";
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
import u4 from "./u4";
import vectors from "./vectors";
import words from "./words";

/** All built-in content, own-written for this app. Exam questions are copyrighted and must not be added. */
export const BUILTIN: readonly LibraryItem[] = [
  algebra, words, sequences, probability, geometry, trig, calculus, powers, explog, analytic, space, vectors, complex, linalg,
  reals, infiSequences, series, limits, derivatives, integrals, proofs,
  calc2Several, calc2Extrema, calc2Integrals, calc2Fields, calc2Series,
  odeFirst, odeSecond, odeLaplace, odeSystems,
  probSpace, probDiscrete, probContinuous, probMoments, probJoint, probMarkov,
  statSampling, statEstimation, statTesting, statRegression,
  u4,
  mechanics, electricity,
].flat();

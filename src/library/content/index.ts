import type { LibraryItem } from "../types";
import algebra from "./algebra";
import analytic from "./analytic";
import calculus from "./calculus";
import complex from "./complex";
import explog from "./explog";
import geometry from "./geometry";
import linear from "./linear";
import powers from "./powers";
import probability from "./probability";
import sequences from "./sequences";
import space from "./space";
import trig from "./trig";
import vectors from "./vectors";
import words from "./words";

/** All built-in content, own-written for this app. Exam questions are copyrighted and must not be added. */
export const BUILTIN: readonly LibraryItem[] = [
  algebra, words, sequences, probability, geometry, trig, calculus, powers, explog, analytic, space, vectors, complex, linear,
].flat();

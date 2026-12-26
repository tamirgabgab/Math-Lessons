import type { TopicId } from "../library/types";

/**
 * What a student of 4 units sees of the topics that are shared with 5 units: only these cards.
 * By the new program (471 and 472). A card that isn't listed is beyond it, so a new card for 5 units doesn't get in by itself.
 * With a plus: a card of `s4.instead`, written for 4 units in place of one that has more.
 */
export const U4_CARDS: Record<TopicId, readonly string[]> = Object.fromEntries(
  Object.entries({
    "alg.basics": "square diff-squares trinomial grouping sqrt-square square-sum cancel",
    "alg.equations": "quadratic delta vertex complete-square substitution irrational divide",
    "alg.inequalities": "quadratic rational flip and-or",
    "seq.arithmetic": "general general-m sum sum-ends middle prove places last-terms max-sum",
    "seq.geometric": "general sum infinite middle prove derived three converge q-one",
    "seq.general": "from-sum recursion sum-given mixed monotone",
    "prob.basics": "classic complement union independent disjoint +at-least-one tree disjoint-independent",
    "prob.conditional": "conditional product total independence-test phrases tree-or-table table order",
    "geo.triangles": "angles exterior +congruence isosceles isosceles-lines median-hypotenuse thirty midline medians angle-bisector bisector-distance perpendicular-bisector pythagoras area median-area side-angle",
    "geo.quads": "parallelogram prove-parallelogram rectangle rhombus square kite isosceles-trapezoid trapezoid-midline trapezoid-midline-f area-parallelogram area-diagonals area-trapezoid",
    "geo.similarity": "similarity ratio area-ratio same-height +similar",
    "geo.circle": "inscribed diameter chords perpendicular-chord tangent-radius two-tangents cyclic +inscribed-trapezoid +parallel-tangents circle-area radius-trick",
    "trig.identities": "tan complement supplement values",
    "trig.plane": "right sine-law area +area-parallelogram ambiguous",
    "ana.line": "distance midpoint slope line parallel vertical",
    "ana.circle": "equation general tangent line-circle axes",
    "calc.derivative": "definition power product quotient chain sqrt reciprocal tangent slope-angle inner",
    "calc.investigation": "+domain parity +vertical horizontal first-test absolute-extrema endpoints +parameter asymptote-interval",
    "calc.related": "+from-derivative negative shift scale abs reciprocal",
    "calc.optimization": "+optimization distance graph-segment +links domain",
    "calc.integral": "power linear-power fundamental net-change area area-steps +find-f +over-square below",
    "exp.powers": "product power same-exponent negative rational roots equations inequalities sum",
    "exp.logs": "definition product power inverse ln equations inequalities square sum",
    "exp.growth": "model factor find-factor find-time half-life doubling steps percent-chain",
    "explog.derivative": "exp ln limits-exp limits-ln exp-investigation +ln-investigation ln-domain",
    "explog.integral": "exp one-over-x one-over-linear verify-derivative abs",
    "space.solids": "box cube prism pyramid",
    "vec.basics": "between length dot angle perpendicular square division midpoint decompose coplanar collinear",
  }).map(([topic, cards]) => [topic, cards.split(" ").map((id) => (id.startsWith("+") ? `s4.instead/${id.slice(1)}` : `${topic}/${id}`))]),
);

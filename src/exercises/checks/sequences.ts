import { all, near, root, roots, sum, type Checks } from "./num";

const recursion = (a1: number, next: (a: number) => number, n: number) => { let a = a1; for (let i = 1; i < n; i++) a = next(a); return a; };
/** The terms of a sequence from its sums. */
const fromSums = (S: (n: number) => number, n: number) => (n === 1 ? S(1) : S(n) - S(n - 1));

export default {
  "seq.arithmetic/term-and-sum": () => ({ "=62": 5 + 19 * 3, "=670": sum(20, (n) => 5 + 3 * (n - 1)) }),
  "seq.arithmetic/two-terms": () => ({ "d=3": (26 - 11) / 5, "a_1=2": 11 - 3 * 3 }),
  "seq.arithmetic/how-many": () => ({ "n=10": Array.from({ length: 50 }, (_, i) => i + 1).find((n) => sum(n, (k) => 4 * k - 1) === 210)! }),
  "seq.arithmetic/multiples": () => ({ "=728": sum(99, (k) => (k % 7 ? 0 : k), 10) }),
  "seq.arithmetic/odd-even": () => { const a = (n: number) => -8 + 2 * (n - 1); return { "a_{11}=12": a(11), "a_1=-8": sum(21, (n) => (n % 2 ? a(n) : 0)) === 132 && sum(21, (n) => (n % 2 ? 0 : a(n))) === 120 }; },
  "seq.arithmetic/greatest-sum": () => { const S = Array.from({ length: 40 }, (_, i) => sum(i + 1, (n) => 43 - 3 * n)); const m = Math.max(...S); return { "=287": m, "$14$ איברים": S.indexOf(m) + 1 === 14 }; },
  "seq.geometric/term-and-sum": () => ({ "=384": 3 * 2 ** 7, "=765": sum(8, (n) => 3 * 2 ** (n - 1)) }),
  "seq.geometric/two-terms": () => ({ "q=2": Math.cbrt(48 / 6), "a_1=3": 6 / Math.cbrt(8) }),
  "seq.geometric/infinite": () => { const q = root((x) => 12 / (1 - x) - 18, -0.9, 0.9); return { "q=\\frac13": q, "=162": sum(80, (n) => (12 * q ** (n - 1)) ** 2) }; },
  "seq.geometric/three-terms": () => { const x = roots((t) => (t + 6) ** 2 - 4 * t * t); return { "6,12,24": near(x[1], 6), "-2,4,-8": near(x[0], -2) && x.length === 2 }; },
  "seq.geometric/two-sums": () => ({ "q=3": Math.cbrt(702 / 26), "a_1=2": sum(3, (n) => 2 * 3 ** (n - 1)) === 26 && sum(6, (n) => 2 * 3 ** (n - 1), 4) === 702 }),
  "seq.geometric/even-places": () => { const [a, q] = [40 / 3, 1 / 3]; return { "q=\\frac13": near(sum(80, (n) => a * q ** (n - 1)), 20), "a_1=\\frac{40}{3}": near(sum(40, (n) => a * q ** (2 * n - 1)), 5) }; },
  "seq.general/recursion": () => ({ "5,7,11,19": [1, 2, 3, 4].map((n) => recursion(5, (a) => 2 * a - 3, n)).join() === "5,7,11,19" }),
  "seq.general/from-sum": () => ({ "a_n=2n+3": all(1, 20, (n) => fromSums((k) => k * k + 4 * k, n) === 2 * n + 3) }),
  "seq.general/helper": () => ({ "a_n=3^n-2": all(1, 15, (n) => recursion(1, (a) => 3 * a + 4, n) === 3 ** n - 2) }),
  "seq.general/geometric-sum": () => ({ "a_n=2\\cdot3^{n-1}": all(1, 15, (n) => fromSums((k) => 3 ** k - 1, n) === 2 * 3 ** (n - 1)) }),
  "seq.general/from-arithmetic": () => ({ "=2728": sum(5, (n) => 2 ** (2 * n + 1)), "q=4": 2 ** 5 / 2 ** 3 }),
  "seq.general/mixed": () => ({ "165+2046=2211": sum(10, (n) => 3 * n + 2 ** n) }),
  "seq.induction/odd-numbers": () => ({ "k^2+2k+1=(k+1)^2": all(1, 30, (n) => sum(n, (k) => 2 * k - 1) === n * n) }),
  "seq.induction/divisible-six": () => ({ "42m+6=6(7m+1)": all(1, 15, (n) => (7 ** n - 1) % 6 === 0) }),
  "seq.induction/products": () => ({ "\\frac{(k+1)(k+2)(k+3)}{3}": all(1, 30, (n) => near(sum(n, (k) => k * (k + 1)), (n * (n + 1) * (n + 2)) / 3)) }),
  "seq.induction/fractions": () => ({ "\\frac{k+1}{k+2}": all(1, 30, (n) => near(sum(n, (k) => 1 / (k * (k + 1))), n / (n + 1))) }),
  "seq.induction/divisible-nine": () => ({ "9(4m-5k+2)": all(1, 20, (n) => (4 ** n + 15 * n - 1) % 9 === 0) }),
  "seq.induction/inequality": () => ({ "2^{k+1}>(k+1)^2": all(5, 40, (n) => 2 ** n > n * n) && 2 ** 4 === 4 ** 2 }),
} satisfies Checks as Checks;

import { evaluate, isConstant, type Expr } from "../investigate/expr";

/**
 * Taylor coefficients of a function at a point, computed by arithmetic on power series.
 * Nothing is differentiated symbolically, so a high order costs almost nothing.
 */
export type Jet = number[];

const same = (a: Jet, b: Jet) => Math.min(a.length, b.length);

export const add = (a: Jet, b: Jet, sign = 1): Jet => Array.from({ length: same(a, b) }, (_, k) => a[k] + sign * b[k]);

export function mul(a: Jet, b: Jet): Jet {
  return Array.from({ length: same(a, b) }, (_, k) => {
    let sum = 0;
    for (let i = 0; i <= k; i++) sum += a[i] * b[k - i];
    return sum;
  });
}

/** Leading coefficients that are only rounding noise. */
const zeros = (a: Jet) => {
  const size = Math.max(...a.map(Math.abs));
  const k = a.findIndex((x) => Math.abs(x) > 1e-13 * size);
  return k < 0 ? a.length : k;
};

/** a / b. A common zero at the point is cancelled, so sin(x)/x works at 0. */
export function div(a: Jet, b: Jet): Jet {
  const shift = zeros(b);
  if (shift === b.length || zeros(a) < shift) return a.map(() => NaN);
  const n = same(a, b) - shift;
  const out: Jet = [];
  for (let k = 0; k < n; k++) {
    let sum = a[k + shift];
    for (let i = 1; i <= k; i++) sum -= b[i + shift] * out[k - i];
    out.push(sum / b[shift]);
  }
  return out;
}

export function pow(a: Jet, r: number): Jet {
  if (Number.isInteger(r) && r >= 0 && r <= 60) {
    let out: Jet = a.map((_, k) => (k === 0 ? 1 : 0));
    for (let i = 0; i < r; i++) out = mul(out, a);
    return out;
  }
  if (Number.isInteger(r) && r < 0) return div(a.map((_, k) => (k === 0 ? 1 : 0)), pow(a, -r));
  if (!(a[0] > 0)) return a.map(() => NaN);
  const out = [Math.pow(a[0], r)];
  for (let k = 1; k < a.length; k++) {
    let sum = 0;
    for (let i = 1; i <= k; i++) sum += (r * i - (k - i)) * a[i] * out[k - i];
    out.push(sum / (k * a[0]));
  }
  return out;
}

export function exp(u: Jet): Jet {
  const out = [Math.exp(u[0])];
  for (let k = 1; k < u.length; k++) {
    let sum = 0;
    for (let i = 1; i <= k; i++) sum += i * u[i] * out[k - i];
    out.push(sum / k);
  }
  return out;
}

export function ln(u: Jet): Jet {
  if (!(u[0] > 0)) return u.map(() => NaN);
  return integral(div(derivative(u), u), Math.log(u[0]));
}

function sinCos(u: Jet): [Jet, Jet] {
  const s = [Math.sin(u[0])];
  const c = [Math.cos(u[0])];
  for (let k = 1; k < u.length; k++) {
    let ds = 0;
    let dc = 0;
    for (let i = 1; i <= k; i++) {
      ds += i * u[i] * c[k - i];
      dc -= i * u[i] * s[k - i];
    }
    s.push(ds / k);
    c.push(dc / k);
  }
  return [s, c];
}

/** The derivative keeps its length, with an unused last entry of 0 that `integral` drops again. */
const derivative = (u: Jet): Jet => u.map((_, k) => (k + 1 < u.length ? (k + 1) * u[k + 1] : 0));
const integral = (u: Jet, c: number): Jet => [c, ...u.slice(0, -1).map((x, k) => x / (k + 1))];

/** Coefficients of (x − at)^k for k = 0…order. NaN when the function has no Taylor series there. */
export function taylor(e: Expr, v: string, at: number, order: number): Jet {
  // spare orders, because cancelling a common zero uses some of them
  const n = order + 9;
  const constant = (c: number): Jet => Array.from({ length: n }, (_, k) => (k === 0 ? c : 0));
  const go = (x: Expr): Jet => {
    if (isConstant(x, v)) return constant(evaluate(x, {}));
    switch (x.t) {
      case "var":
        return constant(at).map((c, k) => (k === 1 ? 1 : c));
      case "neg":
        return go(x.a).map((c) => -c);
      case "bin": {
        const a = go(x.a);
        if (x.op === "^") {
          if (isConstant(x.b, v)) return pow(a, evaluate(x.b, {}));
          return exp(mul(go(x.b), ln(a)));
        }
        const b = go(x.b);
        return x.op === "+" ? add(a, b) : x.op === "-" ? add(a, b, -1) : x.op === "*" ? mul(a, b) : div(a, b);
      }
      case "call": {
        const [u, w] = x.args.map(go);
        const one = constant(1);
        const root = (k: number) => (u[0] < 0 && k % 2 !== 0 ? pow(u.map((c) => -c), 1 / k).map((c) => -c) : pow(u, 1 / k));
        switch (x.fn) {
          case "sin": return sinCos(u)[0];
          case "cos": return sinCos(u)[1];
          case "tan": return div(...sinCos(u));
          case "cot": return div(...(sinCos(u).reverse() as [Jet, Jet]));
          case "sinh": return add(exp(u), exp(u.map((c) => -c)), -1).map((c) => c / 2);
          case "cosh": return add(exp(u), exp(u.map((c) => -c))).map((c) => c / 2);
          case "tanh": {
            const [p, m] = [exp(u), exp(u.map((c) => -c))];
            return div(add(p, m, -1), add(p, m));
          }
          case "exp": return exp(u);
          case "ln": return ln(u);
          case "lg": return ln(u).map((c) => c / Math.LN10);
          case "log": return w ? div(ln(w), ln(u)) : ln(u);
          case "sqrt": return pow(u, 0.5);
          case "cbrt": return root(3);
          case "nroot": return root(w[0]);
          case "abs": return u[0] === 0 ? u.map(() => NaN) : u.map((c) => c * Math.sign(u[0]));
          case "sgn": return u[0] === 0 ? u.map(() => NaN) : constant(Math.sign(u[0]));
          case "atan": return integral(div(derivative(u), add(one, mul(u, u))), Math.atan(u[0]));
          case "asin": return integral(mul(derivative(u), pow(add(one, mul(u, u), -1), -0.5)), Math.asin(u[0]));
          case "acos": return integral(mul(derivative(u), pow(add(one, mul(u, u), -1), -0.5)).map((c) => -c), Math.acos(u[0]));
        }
        return constant(NaN);
      }
    }
    return constant(NaN);
  };
  const out = go(e).slice(0, order + 1);
  while (out.length < order + 1) out.push(NaN);
  return out;
}

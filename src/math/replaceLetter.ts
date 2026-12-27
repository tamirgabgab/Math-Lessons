import { readParts, write, type Part, type Row } from "./parts";

/** One letter instead of another, all over an equation: x → t. Words, names of functions and signs stay. Pure. */

const GREEK = "alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi rho sigma tau upsilon phi varphi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega ell".split(" ");
const LATEX_LETTERS = new Set(GREEK.map((x) => `\\${x}`));
const CHARS: Record<string, string> = { α: "alpha", β: "beta", γ: "gamma", δ: "delta", ε: "varepsilon", ϵ: "epsilon", ζ: "zeta", η: "eta", θ: "theta", ι: "iota", κ: "kappa", λ: "lambda", μ: "mu", ν: "nu", ξ: "xi", π: "pi", ρ: "rho", σ: "sigma", τ: "tau", φ: "varphi", ϕ: "phi", χ: "chi", ψ: "psi", ω: "omega", Γ: "Gamma", Δ: "Delta", Θ: "Theta", Λ: "Lambda", Σ: "Sigma", Φ: "Phi", Ψ: "Psi", Ω: "Omega", ℓ: "ell" };
/** The character of a letter that is written by its name: mu → μ. */
export const greekChar = (name: string) => Object.keys(CHARS).find((c) => CHARS[c] === name) ?? null;
/** The dress of a letter: \vec{x}, \bar{x}, a bold x. */
const DRESSED = /^(\\(?:bar|hat|vec|tilde|dot|ddot|overline|mathring|widehat|overrightarrow|mathbf|boldsymbol|mathit)\{)(.+)(\}'*)$/;

const isLetter = (tex: string) => /^[a-zA-Z]$/.test(tex) || LATEX_LETTERS.has(tex);

/** What the teacher typed: "t", "α", "alpha" or "\alpha". null when it isn't one letter. */
export function readLetter(text: string): string | null {
  const t = text.trim();
  if (CHARS[t]) return `\\${CHARS[t]}`;
  const tex = /^[a-zA-Z]{2,}$/.test(t) ? `\\${t}` : t;
  return isLetter(tex) ? tex : null;
}

/** The letter inside a leaf, with what is around it. */
function split(tex: string): [before: string, letter: string, after: string] | null {
  const dressed = DRESSED.exec(tex);
  if (dressed) {
    const inside = split(dressed[2].trim());
    return inside && [dressed[1] + inside[0], inside[1], inside[2] + dressed[3]];
  }
  const [, letter, primes] = /^(.*?)('*)$/s.exec(tex)!;
  return isLetter(letter) ? ["", letter, primes] : null;
}

const each = (row: Row, fn: (part: Part) => Part): Row => row.map((p) => (p.kids.length ? { ...p, kids: p.kids.map((k) => each(k, fn)) } : p.kind === "letter" ? fn(p) : p));

/** Every letter of the equation, and how many times it's there. Throws when the LaTeX isn't balanced. */
export function lettersIn(latex: string): Map<string, number> {
  const found = new Map<string, number>();
  each(readParts(latex), (p) => {
    const letter = split(p.pieces[0])?.[1];
    if (letter) found.set(letter, (found.get(letter) ?? 0) + 1);
    return p;
  });
  return found;
}

/** The equation with the other letter. An equation without the letter comes back exactly as it was. */
export function replaceLetter(latex: string, from: string, to: string): string {
  let changed = false;
  const row = each(readParts(latex), (p) => {
    const parts = split(p.pieces[0]);
    if (parts?.[1] !== from) return p;
    changed = true;
    return { ...p, pieces: [parts[0] + to + parts[2]] };
  });
  return changed ? write(row) : latex;
}

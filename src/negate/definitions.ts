/** Definitions that are ready to be negated. `not`: what the negation is called. */
export interface Definition { id: string; title: string; not: string; latex: string }

const r = String.raw;
export const DEFINITIONS: { title: string; items: Definition[] }[] = [
  {
    title: "סדרות",
    items: [
      { id: "converges-to", title: "הסדרה מתכנסת ל-L", not: "הסדרה לא מתכנסת ל-L", latex: r`\forall\varepsilon>0\ \exists N\in\mathbb{N}\ \forall n>N:\ |a_n-L|<\varepsilon` },
      { id: "converges", title: "הסדרה מתכנסת", not: "הסדרה לא מתכנסת לאף מספר", latex: r`\exists L\in\mathbb{R}\ \forall\varepsilon>0\ \exists N\in\mathbb{N}\ \forall n>N:\ |a_n-L|<\varepsilon` },
      { id: "to-infinity", title: "הסדרה שואפת לאינסוף", not: "הסדרה לא שואפת לאינסוף", latex: r`\forall M>0\ \exists N\in\mathbb{N}\ \forall n>N:\ a_n>M` },
      { id: "cauchy", title: "סדרת קושי", not: "לא סדרת קושי", latex: r`\forall\varepsilon>0\ \exists N\in\mathbb{N}\ \forall n,m>N:\ |a_n-a_m|<\varepsilon` },
      { id: "bounded-sequence", title: "סדרה חסומה", not: "סדרה לא חסומה", latex: r`\exists M>0\ \forall n\in\mathbb{N}:\ |a_n|\le M` },
      { id: "monotone", title: "סדרה עולה", not: "סדרה שאינה עולה", latex: r`\forall n\in\mathbb{N}:\ a_n\le a_{n+1}` },
    ],
  },
  {
    title: "גבולות ורציפות",
    items: [
      { id: "limit", title: "גבול של פונקציה בנקודה", not: "L אינו הגבול בנקודה", latex: r`\forall\varepsilon>0\ \exists\delta>0\ \forall x:\ 0<|x-a|<\delta\Rightarrow|f(x)-L|<\varepsilon` },
      { id: "limit-infinity", title: "גבול של פונקציה באינסוף", not: "L אינו הגבול באינסוף", latex: r`\forall\varepsilon>0\ \exists M>0\ \forall x>M:\ |f(x)-L|<\varepsilon` },
      { id: "infinite-limit", title: "גבול אינסופי בנקודה", not: "הפונקציה לא שואפת לאינסוף", latex: r`\forall M>0\ \exists\delta>0\ \forall x:\ 0<|x-a|<\delta\Rightarrow f(x)>M` },
      { id: "continuous-at", title: "רציפות בנקודה", not: "הפונקציה לא רציפה בנקודה", latex: r`\forall\varepsilon>0\ \exists\delta>0\ \forall x\in A:\ |x-a|<\delta\Rightarrow|f(x)-f(a)|<\varepsilon` },
      { id: "continuous", title: "רציפות בקבוצה", not: "הפונקציה לא רציפה בקבוצה", latex: r`\forall a\in A\ \forall\varepsilon>0\ \exists\delta>0\ \forall x\in A:\ |x-a|<\delta\Rightarrow|f(x)-f(a)|<\varepsilon` },
      { id: "uniform", title: "רציפות במידה שווה", not: "הפונקציה לא רציפה במידה שווה", latex: r`\forall\varepsilon>0\ \exists\delta>0\ \forall x,y\in A:\ |x-y|<\delta\Rightarrow|f(x)-f(y)|<\varepsilon` },
    ],
  },
  {
    title: "פונקציות",
    items: [
      { id: "bounded", title: "פונקציה חסומה", not: "פונקציה לא חסומה", latex: r`\exists M>0\ \forall x\in A:\ |f(x)|\le M` },
      { id: "increasing", title: "פונקציה עולה ממש", not: "פונקציה שאינה עולה ממש", latex: r`\forall x,y\in A:\ x<y\Rightarrow f(x)<f(y)` },
      { id: "one-to-one", title: "חד־חד־ערכית", not: "לא חד־חד־ערכית", latex: r`\forall x,y\in A:\ f(x)=f(y)\Rightarrow x=y` },
      { id: "onto", title: "על", not: "לא על", latex: r`\forall y\in B\ \exists x\in A:\ f(x)=y` },
      { id: "periodic", title: "מחזורית", not: "לא מחזורית", latex: r`\exists T>0\ \forall x\in\mathbb{R}:\ f(x+T)=f(x)` },
      { id: "maximum", title: "יש מקסימום", not: "אין מקסימום", latex: r`\exists c\in A\ \forall x\in A:\ f(x)\le f(c)` },
    ],
  },
  {
    title: "סדרות של פונקציות",
    items: [
      { id: "pointwise", title: "התכנסות נקודתית", not: "אין התכנסות נקודתית", latex: r`\forall x\in A\ \forall\varepsilon>0\ \exists N\in\mathbb{N}\ \forall n>N:\ |f_n(x)-f(x)|<\varepsilon` },
      { id: "uniformly", title: "התכנסות במידה שווה", not: "ההתכנסות לא במידה שווה", latex: r`\forall\varepsilon>0\ \exists N\in\mathbb{N}\ \forall n>N\ \forall x\in A:\ |f_n(x)-f(x)|<\varepsilon` },
    ],
  },
];
export const DEFINITION_LIST = DEFINITIONS.flatMap((g) => g.items);

import { need } from "../../draw/nice";
import { Area, Check, Choice, Field, useKept } from "../../draw/ui";
import { mean, summary, type Sample } from "../descriptive";
import type { Means } from "../means";
import { num, readList } from "../write";

export type MeansKind = Means["kind"];
type Spread = "equal" | "welch" | "known";

/** The fields of one or two samples. The interval tool and the test tool keep the same numbers. */
export function useMeans(kind: MeansKind) {
  const [input, setInput] = useKept<"summary" | "list">("means.input", "summary");
  const [n, setN] = useKept("means.n", "16");
  const [m, setM] = useKept("means.mean", "54");
  const [s, setS] = useKept("means.sd", "8");
  const [known, setKnown] = useKept("means.known", false);
  const [sigma, setSigma] = useKept("means.sigma", "8");
  const [list, setList] = useKept("means.list", "52 47 61 55 49 58 63 50");
  const [two, setTwo] = useKept("means.two", ["10", "20", "3", "12", "17", "4"]);
  const [spread, setSpread] = useKept<Spread>("means.spread", "equal");
  const [sigmas, setSigmas] = useKept("means.sigmas", ["3", "4"]);
  const [lists, setLists] = useKept("means.lists", ["11 15.5 13 19.5 17", "10 14 12 18 16"]);
  const [pair, setPair] = useKept("means.pair", ["8", "1.5", "2"]);
  const put = (all: string[], set: (v: string[]) => void, i: number) => (v: string) => set(all.map((x, j) => (j === i ? v : x)));

  const sample = (size: string, average: string, sd: string | null, name = ""): Sample => ({ n: need(size, `n${name}`), mean: need(average, `הממוצע${name && ` ${name}`}`), sd: sd === null ? 0 : need(sd, `S${name}`) });
  /** With a known σ one value is enough. */
  const given = (raw: string, name: string, needsSd: boolean): Sample => {
    const xs = readList(raw, name);
    return needsSd ? summary(xs) : { n: xs.length, mean: mean(xs), sd: 0 };
  };
  const pairs = () => {
    const [a, b] = lists.map((l, i) => readList(l, i ? "המדידה השנייה" : "המדידה הראשונה"));
    if (a.length !== b.length) throw new Error(`יש ${a.length} ערכים במדידה הראשונה ו-${b.length} בשנייה. במדגם מזווג צריך אותו מספר`);
    return a.map((x, i) => x - b[i]);
  };
  const read = (): Means => {
    if (kind === "one") return { kind, sample: input === "list" ? given(list, "הנתונים", !known) : sample(n, m, known ? null : s), ...(known ? { sigma: need(sigma, "σ") } : {}) };
    if (kind === "paired") return { kind, sample: input === "list" ? summary(pairs()) : sample(pair[0], pair[1], pair[2]) };
    const free = spread !== "known";
    const [a, b] = input === "list" ? [given(lists[0], "המדגם הראשון", free), given(lists[1], "המדגם השני", free)] : [sample(two[0], two[1], free ? two[2] : null, "₁"), sample(two[3], two[4], free ? two[5] : null, "₂")];
    return { kind, a, b, welch: spread === "welch", ...(free ? {} : { sigmas: [need(sigmas[0], "σ₁"), need(sigmas[1], "σ₂")] as [number, number] }) };
  };

  const differences = () => { try { return pairs().map(num).join(",  "); } catch { return ""; } };
  const small = 92;
  const fields = (
    <>
      <Choice label="מה נתון" value={input} onChange={setInput} options={[["summary", "ממוצע וסטיית תקן"], ["list", "כל התצפיות"]]} />
      {kind === "one" && (
        <>
          {input === "list" ? <Area label="התצפיות, עם רווחים או מתחת זו לזו" value={list} onChange={setList} rows={3} /> : (
            <div className="tool-row">
              <Field label="n" value={n} onChange={setN} width={small} />
              <Field label="הממוצע x̄" value={m} onChange={setM} width={small} />
              {!known && <Field label="S" value={s} onChange={setS} width={small} />}
            </div>
          )}
          <div className="tool-row">
            <Check label="סטיית התקן של האוכלוסייה σ ידועה" value={known} onChange={setKnown} />
            {known && <Field label="σ" value={sigma} onChange={setSigma} width={small} />}
          </div>
        </>
      )}
      {kind === "paired" && (input === "list" ? (
        <>
          <Area label="מדידה ראשונה" value={lists[0]} onChange={put(lists, setLists, 0)} rows={2} />
          <Area label="מדידה שנייה, באותו סדר" value={lists[1]} onChange={put(lists, setLists, 1)} rows={2} />
          {differences() && <p className="tool-hint">ההפרשים d (ראשונה פחות שנייה): <bdi dir="ltr">{differences()}</bdi></p>}
        </>
      ) : (
        <div className="tool-row">
          <Field label="מספר הזוגות n" value={pair[0]} onChange={put(pair, setPair, 0)} width={112} />
          <Field label="ממוצע ההפרשים" value={pair[1]} onChange={put(pair, setPair, 1)} width={112} />
          <Field label="S של ההפרשים" value={pair[2]} onChange={put(pair, setPair, 2)} width={112} />
        </div>
      ))}
      {kind === "two" && (
        <>
          {input === "list" ? (
            <>
              <Area label="המדגם הראשון" value={lists[0]} onChange={put(lists, setLists, 0)} rows={2} />
              <Area label="המדגם השני" value={lists[1]} onChange={put(lists, setLists, 1)} rows={2} />
            </>
          ) : [0, 1].map((g) => (
            <div key={g} className="tool-row">
              {["n", "x̄", "S"].map((label, i) => (i < 2 || spread !== "known") && <Field key={label} label={`${label}${g ? "₂" : "₁"}`} value={two[g * 3 + i]} onChange={put(two, setTwo, g * 3 + i)} width={small} />)}
            </div>
          ))}
          <Choice label="השונויות באוכלוסיות" value={spread} onChange={setSpread} options={[["equal", "לא ידועות, שוות"], ["welch", "לא ידועות, שונות (Welch)"], ["known", "ידועות"]]} />
          {spread === "known" && (
            <div className="tool-row">
              <Field label="σ₁" value={sigmas[0]} onChange={put(sigmas, setSigmas, 0)} width={small} />
              <Field label="σ₂" value={sigmas[1]} onChange={put(sigmas, setSigmas, 1)} width={small} />
            </div>
          )}
        </>
      )}
    </>
  );
  const key = JSON.stringify([kind, input, n, m, s, known, sigma, list, two, spread, sigmas, lists, pair]);
  return { fields, read, key, known: kind === "one" && known };
}

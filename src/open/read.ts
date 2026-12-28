import { documentOf, readDocx } from "./readDocx";
import { mainTex, readTex } from "./readTex";
import { unzip, type Files } from "./unzip";
import type { Opened } from "./pieces";

/** A file from the computer → pages, with the files that their pictures come from. It never leaves the computer. */
export async function readFile(file: File): Promise<Opened & { files: Files }> {
  const data = new Uint8Array(await file.arrayBuffer());
  const name = file.name.replace(/\.\w+$/, "");
  if (data[0] === 0xd0 && data[1] === 0xcf) throw new Error("זה קובץ Word ישן (.doc), או קובץ שמוגן בסיסמה. ב-Word: \"שמירה בשם\", ולבחור ‎.docx");
  if (data[0] !== 0x50 || data[1] !== 0x4b) {
    if (!/\.(tex|txt)$/i.test(file.name)) throw new Error("אפשר לפתוח קובץ Word (‎.docx), LaTeX (‎.tex) או ZIP של Overleaf");
    const files: Files = new Map([["main.tex", async () => data]]);
    return { ...(await readTex(files, "main.tex", name)), files };
  }
  const files = unzip(data);
  if (documentOf(files)) return { ...(await readDocx(files, name)), files };
  const main = await mainTex(files);
  if (main) return { ...(await readTex(files, main, name)), files };
  const inside = [...files.keys()].filter((f) => /\.docx$/i.test(f) && !f.startsWith("__MACOSX/"));
  if (inside.length !== 1) throw new Error("לא מצאתי בקובץ ה-ZIP קובץ LaTeX או קובץ Word");
  const word = unzip(await files.get(inside[0])!());
  return { ...(await readDocx(word, name)), files: word };
}

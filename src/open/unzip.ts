/** Reads a ZIP file (a .docx is one too). Pure: `DecompressionStream` is part of the browser and of Node. */

export type Files = ReadonlyMap<string, () => Promise<Uint8Array<ArrayBuffer>>>;

/** More than any lesson has. A small file can open into something that fills the memory. */
const MOST = 400_000_000;
const BROKEN = "הקובץ פגום, או שהוא לא הורד עד הסוף";

/** `size` is what the list of the ZIP promises, so more than that is a broken file, or one that was made to fill the memory. */
async function inflate(data: Uint8Array<ArrayBuffer>, size: number): Promise<Uint8Array<ArrayBuffer>> {
  try {
    const out = new Uint8Array(size);
    let at = 0;
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    for (const reader = stream.getReader(); ; ) {
      const { done, value } = await reader.read();
      if (done) return out.subarray(0, at);
      out.set(value, at); // throws when there is no room
      at += value.length;
    }
  } catch {
    throw new Error(BROKEN);
  }
}

/** The files by their paths. Each one is opened only when it's needed. */
export function unzip(data: Uint8Array<ArrayBuffer>): Files {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  // the list of the files is at the end, before a comment of any length
  let end = data.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error(BROKEN);
  const files = new Map<string, () => Promise<Uint8Array<ArrayBuffer>>>();
  let at = view.getUint32(end + 16, true);
  let total = 0;
  try {
    for (let i = view.getUint16(end + 10, true); i > 0; i--) {
      if (view.getUint32(at, true) !== 0x02014b50) throw new Error(BROKEN);
      const [flags, method, packed, size] = [view.getUint16(at + 8, true), view.getUint16(at + 10, true), view.getUint32(at + 20, true), view.getUint32(at + 24, true)];
      const [name, extra, comment] = [28, 30, 32].map((x) => view.getUint16(at + x, true));
      const [path, start] = [new TextDecoder().decode(data.subarray(at + 46, at + 46 + name)).replace(/\\/g, "/"), view.getUint32(at + 42, true)];
      at += 46 + name + extra + comment;
      total += size;
      if (path.endsWith("/")) continue;
      files.set(path, async () => {
        if (flags & 1) throw new Error("הקובץ מוגן בסיסמה");
        if (method !== 0 && method !== 8) throw new Error("הקובץ נדחס בשיטה שאי אפשר לפתוח כאן. כדאי לדחוס אותו שוב כ-ZIP רגיל");
        const from = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
        const raw = data.slice(from, from + packed);
        return method ? inflate(raw, size) : raw;
      });
    }
  } catch (e) {
    throw e instanceof RangeError ? new Error(BROKEN) : e;
  }
  if (total > MOST) throw new Error("הקובץ גדול מדי");
  return files;
}

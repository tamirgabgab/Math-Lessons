/** A .docx is a zip file. The parts are small, or pictures, so they are kept as they are, without compressing. */

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of data) c = TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function zip(files: readonly { name: string; text: string | Uint8Array }[]): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const index: Uint8Array[] = [];
  let at = 0;
  // numbers in a zip are little-endian; [bytes, value]
  const bytes = (fields: [2 | 4, number][]) => {
    const view = new DataView(new ArrayBuffer(fields.reduce((n, [size]) => n + size, 0)));
    let i = 0;
    for (const [size, value] of fields) {
      if (size === 2) view.setUint16(i, value, true);
      else view.setUint32(i, value, true);
      i += size;
    }
    return new Uint8Array(view.buffer);
  };
  for (const { name, text } of files) {
    const [title, data] = [encoder.encode(name), typeof text === "string" ? encoder.encode(text) : text];
    // version, flag of UTF-8 names, no compression, time and date (1 January 1980)
    const common: [2 | 4, number][] = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, crc32(data)], [4, data.length], [4, data.length], [2, title.length], [2, 0]];
    const head = bytes([[4, 0x04034b50], ...common]);
    parts.push(head, title, data);
    index.push(bytes([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), title);
    at += head.length + title.length + data.length;
  }
  const size = index.reduce((n, x) => n + x.length, 0);
  const end = bytes([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0]]);
  const all = [...parts, ...index, end];
  const out = new Uint8Array(all.reduce((n, x) => n + x.length, 0));
  let i = 0;
  for (const x of all) {
    out.set(x, i);
    i += x.length;
  }
  return out;
}

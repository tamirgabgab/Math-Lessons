import { safeFileName } from "../export/pdfParts";
import { docxParts, plainOf, wordHtml, type WordText } from "./document";
import { zip } from "./zip";

/** Puts the equations on the clipboard: Word gets its own equations, and the others the source. */
export function fillClipboard(data: DataTransfer | null, texts: readonly WordText[], plain = plainOf(texts)) {
  data?.setData("text/plain", plain);
  try {
    data?.setData("text/html", wordHtml(texts));
  } catch (e) {
    console.error(e); // an equation in the middle of writing: the source is still copied
  }
}

/** Copies as if Ctrl+C was pressed. `navigator.clipboard` can't be used: it takes out of the HTML the part that Word reads. */
export const copyForWord = (texts: readonly WordText[]) => copyBy((data) => fillClipboard(data, texts));
export const copyText = (text: string) => copyBy((data) => data?.setData("text/plain", text));

/** The board copies what is selected on it by itself, except when a button says what to copy. */
export const byButton = { now: false };
function copyBy(fill: (data: DataTransfer | null) => void): boolean {
  const onCopy = (e: ClipboardEvent) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    fill(e.clipboardData);
  };
  window.addEventListener("copy", onCopy, true);
  byButton.now = true;
  const done = document.execCommand("copy");
  byButton.now = false;
  window.removeEventListener("copy", onCopy, true);
  return done;
}

export function downloadDocx(texts: readonly WordText[], name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([zip(docxParts(texts))], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
  a.download = `${safeFileName(name)}.docx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

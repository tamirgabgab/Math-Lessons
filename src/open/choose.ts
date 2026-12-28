import { toast } from "../ui/dialogs";
import type { Built } from "./build";

/** Asks for a file of Word or LaTeX, and gives its pages. null: nothing was chosen, or it couldn't be read. `action` is what comes after it. */
export async function choosePages(action: string): Promise<Built | null> {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".docx,.docm,.tex,.zip";
  const file = await new Promise<File | null>((done) => {
    input.onchange = () => done(input.files?.[0] ?? null);
    input.oncancel = () => done(null);
    input.click();
  });
  if (!file) return null;
  toast("קורא את הקובץ…");
  try {
    const { pagesFromFile } = await import("./build"); // needs Excalidraw and MathJax
    return await pagesFromFile(file, action);
  } catch (e) {
    console.error(e);
    toast(/[א-ת]/.test((e as Error).message) ? (e as Error).message : "לא הצלחתי לקרוא את הקובץ", "error");
    return null;
  }
}

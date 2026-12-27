import type { Point } from "./placement";

/** Pastes at a place of the screen, as if the mouse was there and Ctrl+V was pressed. Throws when the browser doesn't let the clipboard be read. */
export async function pasteAt({ x, y }: Point) {
  const data = new DataTransfer();
  const read = navigator.clipboard.read as (options?: { unsanitized?: string[] }) => Promise<ClipboardItem[]>;
  // the equations of Word are in a part of the HTML that is otherwise taken out
  const items = await read.call(navigator.clipboard, { unsanitized: ["text/html"] }).catch((e: Error) => (e.name === "NotAllowedError" ? Promise.reject(e) : read.call(navigator.clipboard)));
  for (const item of items) {
    for (const type of item.types) {
      const blob = await item.getType(type);
      if (type.startsWith("image/")) data.items.add(new File([blob], "picture", { type }));
      else if (type.startsWith("text/")) data.setData(type, await blob.text());
    }
  }
  if (!data.types.length) return false;
  document.querySelector<HTMLElement>(".excalidraw-container")?.focus();
  document.dispatchEvent(new PointerEvent("pointermove", { clientX: x, clientY: y, bubbles: true })); // the canvas pastes where the mouse was seen last
  document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  return true;
}

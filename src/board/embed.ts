import { CaptureUpdateAction, convertToExcalidrawElements } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawEmbeddableElement } from "@excalidraw/excalidraw/element/types";
import { ensureVisible, placementCenter } from "./sceneUtils";

interface Embed {
  width: number;
  height: number;
  link: string;
  data: Record<string, unknown>;
}

export function embedElement({ x, y, width, height, link, data }: Embed & { x: number; y: number }): ExcalidrawEmbeddableElement {
  // Build a rectangle skeleton and turn it into an embeddable (skeletons can't create embeddables).
  const [base] = convertToExcalidrawElements([
    {
      type: "rectangle",
      x,
      y,
      width,
      height,
      strokeWidth: 1,
      strokeColor: "#ced4da",
      backgroundColor: "transparent",
      roughness: 0,
      roundness: null,
    },
  ]);
  return { ...base, type: "embeddable", link, customData: data } as ExcalidrawEmbeddableElement;
}

/** Adds a live item (a graph, a simulation) on a free spot, and selects it. */
export function insertEmbed(api: ExcalidrawImperativeAPI, embed: Embed, center = placementCenter(api, embed.width, embed.height)): string {
  const el = embedElement({ ...embed, x: center.x - embed.width / 2, y: center.y - embed.height / 2 });
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), el],
    appState: { selectedElementIds: { [el.id]: true } },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  ensureVisible(api, [el]);
  return el.id;
}

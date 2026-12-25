import { CaptureUpdateAction, convertToExcalidrawElements } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawEmbeddableElement } from "@excalidraw/excalidraw/element/types";
import { ensureVisible, placementCenter } from "./sceneUtils";

/** Adds a live item (a graph, a simulation) on a free spot, and selects it. */
export function insertEmbed(api: ExcalidrawImperativeAPI, { width, height, link, data }: { width: number; height: number; link: string; data: Record<string, unknown> }) {
  const center = placementCenter(api, width, height);
  // Build a rectangle skeleton and turn it into an embeddable (skeletons can't create embeddables).
  const [base] = convertToExcalidrawElements([
    {
      type: "rectangle",
      x: center.x - width / 2,
      y: center.y - height / 2,
      width,
      height,
      strokeWidth: 1,
      strokeColor: "#ced4da",
      backgroundColor: "transparent",
      roughness: 0,
      roundness: null,
    },
  ]);
  const el = { ...base, type: "embeddable", link, customData: data } as ExcalidrawEmbeddableElement;
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), el],
    appState: { selectedElementIds: { [el.id]: true } },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  ensureVisible(api, [el]);
}

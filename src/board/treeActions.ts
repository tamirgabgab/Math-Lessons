import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawLinearElement } from "@excalidraw/excalidraw/element/types";
import { findFigure, insertDiagram, materialize } from "../probability/materialize";
import { coveredTree, reversed } from "../probability/reverse";
import type { TreeDirection } from "../probability/tree";
import { answersHidden, loadSetting } from "../settings";
import { uncoverStage } from "./coverActions";
import { branchOf } from "./PickTool";
import { overlaps } from "./placement";
import { setSpot } from "./spot";
import { boxOf } from "./units";

/** Draws the same tree beside it, with the chosen stage at the start. Its probabilities are covered, and each stage is uncovered by a click. */
export function reverseTree(api: ExcalidrawImperativeAPI, groupId: string, first: number) {
  const figure = findFigure(api, groupId)!;
  const { config } = figure.data;
  const tree = reversed(figure.elements.flatMap((el) => branchOf(el) ?? []), first);
  // a tree of another tool doesn't say how it's drawn
  const [, end] = (figure.elements.find(branchOf) as ExcalidrawLinearElement).points;
  const direction = (config["prob.direction"] ?? (end[0] < 0 ? "rtl" : "ltr")) as TreeDirection;
  const showProducts = config["prob.products"] !== false;
  const skeletons = coveredTree(tree, { direction, showProducts });
  const { width, height } = boxOf(materialize(skeletons));
  const old = boxOf(figure.elements);
  const gap = loadSetting("itemGap") * 2;
  const sides = [{ ...old, x: old.x + old.width + gap, width, height }, { ...old, x: old.x - gap - width, width, height }];
  const free = (direction === "rtl" ? sides.reverse() : sides).find((box) => !api.getSceneElements().some((el) => overlaps(box, boxOf([el]))));
  if (free) setSpot(api, { x: free.x + width / 2, y: old.y + old.height / 2 });
  insertDiagram(api, skeletons, {
    tool: "prob",
    config: { "prob.tab": "tree", "prob.stages": tree.stages.map((s) => s.join(", ")), "prob.uniform": false, "prob.nodeProbs": tree.probs, "prob.direction": direction, "prob.products": showProducts },
  });
  if (answersHidden()) return;
  const made = api.getSceneElements().at(-1)!.groupIds[0];
  while (uncoverStage(api, made));
}

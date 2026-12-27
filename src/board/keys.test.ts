import { describe, expect, it } from "vitest";
import { ACTION_IDS, actionInfo, actionOf, comboOf, isCanvasKey, isRetired, keysOf, problemWith, withKeysOf } from "./keys";

const press = (code: string, mods = "", key = code.replace(/^(Key|Digit)/, "").toLowerCase()) => ({ code, key, ctrlKey: mods.includes("c"), altKey: mods.includes("a"), shiftKey: mods.includes("s"), metaKey: mods.includes("m") });

describe("keys", () => {
  it("what was there before the settings", () => {
    const was: [string, string, string][] = [
      ["KeyK", "c", "search"], ["KeyK", "m", "search"], ["KeyC", "a", "present"], ["KeyK", "a", "tools"], ["KeyM", "", "equation"], ["Equal", "a", "equationWord"], ["KeyT", "a", "paragraph"], ["KeyW", "a", "writer"],
      ["KeyO", "a", "tidy"], ["KeyG", "a", "graph"], ["Digit3", "a", "graph3"], ["KeyU", "", "marker"], ["PageUp", "", "prevPage"], ["PageDown", "", "nextPage"],
      ["KeyQ", "a", "tool:steps"], ["KeyI", "a", "tool:study"], ["KeyM", "a", "tool:calculator"], ["KeyR", "a", "tool:instruments"], ["KeyH", "a", "tool:chance"], ["KeyA", "a", "tool:analytic"], ["KeyP", "a", "tool:prob"], ["KeyL", "a", "tool:sims"],
      ["KeyM", "s", "equation"], ["KeyT", "as", "paragraph"],
    ];
    for (const [code, mods, id] of was) expect(actionOf(press(code, mods), {}), `${mods} ${code}`).toBe(id);
    expect(actionOf(press("Slash", "s", "?"), {})).toBe("help");
    // the place of the key and not its letter
    expect(actionOf(press("KeyM", "", "צ"), {})).toBe("equation");
    expect(actionOf(press("KeyO", "as"), {})).toBeNull();
    expect(actionOf(press("Enter", "", "Enter"), {})).toBeNull();
  });
  it("no two actions share keys", () => {
    const used = ACTION_IDS.map((id) => keysOf(id, {})).filter(Boolean);
    expect(new Set(used).size).toBe(used.length);
    for (const id of ACTION_IDS) if (keysOf(id, {}) && !isCanvasKey(id, {})) expect(problemWith(id, keysOf(id, {}), {}), id).toBeNull();
  });
  it("reads keys", () => {
    expect(comboOf(press("KeyT", "cas"))).toBe("Ctrl+Alt+Shift+T");
    expect(comboOf(press("F2", "", "F2"))).toBe("F2");
    expect(comboOf(press("ArrowUp", "a", "ArrowUp"))).toBe("Alt+↑");
    expect(comboOf(press("ArrowUp", "", "ArrowUp"))).toBeNull();
    expect(comboOf(press("Space", "", " "))).toBeNull();
  });
  it("a new shortcut takes the keys from the action that had them", () => {
    expect(problemWith("tidy", "Alt+T", {})).toEqual({ kind: "used", by: "paragraph" });
    const next = withKeysOf("tidy", "Alt+T", {});
    expect(next).toEqual({ tidy: "Alt+T", paragraph: "" });
    expect(actionOf(press("KeyT", "a"), next)).toBe("tidy");
    expect(actionOf(press("KeyO", "a"), next)).toBeNull();
    // back to the default: nothing is kept
    expect(withKeysOf("paragraph", "Alt+T", withKeysOf("tidy", "Alt+O", next))).toEqual({});
  });
  it("the teacher's own keys win over the default of an action that was added later", () => {
    const custom = { paragraph: "Alt+Y" };
    expect(actionOf(press("KeyY", "a"), {})).toBe("link");
    expect(actionOf(press("KeyY", "a"), custom)).toBe("paragraph");
    expect(keysOf("link", custom)).toBe("");
  });
  it("keys that can't be taken, and keys that do something else", () => {
    expect(problemWith("tidy", "Ctrl+Z", {})).toEqual({ kind: "taken" });
    expect(problemWith("tidy", "F", {})?.kind).toBe("covers");
    expect(problemWith("tidy", "R", {})).toEqual({ kind: "used", by: "rectangle" });
    expect(problemWith("tidy", "Alt+9", {})).toBeNull();
  });
  it("a pen with other keys: the old key stops, the new one works", () => {
    expect(isCanvasKey("pen", {})).toBe(true);
    const custom = withKeysOf("pen", "B", {});
    expect(isCanvasKey("pen", custom)).toBe(false);
    expect(actionOf(press("KeyB"), custom)).toBe("pen");
    expect(isRetired(press("KeyP"), custom)).toBe(true);
    expect(isRetired(press("KeyP"), {})).toBe(false);
    expect(isRetired(press("KeyP", "a"), custom)).toBe(false);
  });
  it("every action has a name and an icon", () => {
    for (const id of ACTION_IDS) expect(actionInfo(id).title && actionInfo(id).icon, id).toBeTruthy();
  });
});

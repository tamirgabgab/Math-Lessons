/** "0,0; 2,4": the points of a graph of a motion, as they are typed in the tool and in the simulation. */
export const readPoints = (raw: string): [number, number][] => raw.split(/[;\n]/).map((s) => s.trim()).filter(Boolean).map((s) => {
  const m = s.replace(/[()]/g, "").replace(/−/g, "-").split(/[,\s]+/).filter(Boolean).map(Number);
  if (m.length !== 2 || m.some((x) => !Number.isFinite(x))) throw new Error(`לא הצלחתי לקרוא את הנקודה "${s}". כותבים זמן, מהירות, למשל 0,0; 4,8`);
  return [m[0], m[1]];
});

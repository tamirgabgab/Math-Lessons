import { describe, expect, it } from "vitest";
import { cleanTags, hasTags, tagsOf } from "./tags";

describe("tags", () => {
  it("are kept as they were meant", () => {
    expect(cleanTags([" #חזרה   למבחן ", "דחוף, חזרה למבחן", "", " , "])).toEqual(["חזרה למבחן", "דחוף"]);
  });
  it("the common ones first, and lessons from before have none", () => {
    expect(tagsOf([{ tags: ["ב", "א"] }, {}, { tags: ["ג", "ב"] }])).toEqual(["ב", "א", "ג"]);
  });
  it("a lesson needs all of the chosen ones", () => {
    expect([hasTags({ tags: ["א", "ב"] }, ["א", "ב"]), hasTags({ tags: ["א"] }, ["א", "ב"]), hasTags({}, []), hasTags({}, ["א"])]).toEqual([true, false, true, false]);
  });
});

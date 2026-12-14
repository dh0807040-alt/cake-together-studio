import { describe, it, expect } from "vitest";
import { moveItem, resizeItem, reorderItem, type CakeItem } from "@/lib/cake";
const item: CakeItem = {
  id: "a",
  kind: "photo",
  src: "",
  x: 300,
  y: 200,
  size: 100,
  rotation: 30,
  layer: 0,
};
describe("Grouped cake topper editing", () => {
  it("moves the photo and its stick as one object without changing rotation", () => {
    expect(moveItem(item, 400, 300)).toEqual({ ...item, x: 400, y: 300 });
  });
  it("resizes one grouped object within supported bounds", () => {
    expect(resizeItem(item, 130).size).toBe(130);
    expect(resizeItem(item, 400).size).toBe(220);
  });
  it("moves selected topper in front of every other layer", () => {
    expect(reorderItem(item, [item, { ...item, id: "b", layer: 5 }], true).layer).toBe(6);
  });
  it("moves selected topper behind every other layer", () => {
    expect(reorderItem(item, [item, { ...item, id: "b", layer: -3 }], false).layer).toBe(-4);
  });
});

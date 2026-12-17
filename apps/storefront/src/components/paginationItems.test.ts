import { describe, expect, it } from "vitest";
import { paginationItems } from "./paginationItems";

describe("paginationItems", () => {
  it("shows every page when there are few", () => {
    expect(paginationItems(1, 1)).toEqual([1]);
    expect(paginationItems(2, 3)).toEqual([1, 2, 3]);
    expect(paginationItems(7, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(paginationItems(1, 0)).toEqual([]);
  });

  it("windows around the current page with ellipses", () => {
    expect(paginationItems(1, 20)).toEqual([1, 2, 3, 4, "ellipsis", 20]);
    expect(paginationItems(10, 20)).toEqual([1, "ellipsis", 9, 10, 11, "ellipsis", 20]);
    expect(paginationItems(20, 20)).toEqual([1, "ellipsis", 17, 18, 19, 20]);
    expect(paginationItems(4, 8)).toEqual([1, 2, 3, 4, 5, "ellipsis", 8]);
  });
});

import { describe, expect, it } from "vitest";
import { buildPostIdeas, findQuietDay, type IdeaInput, type IdeaItem } from "./ideas";
import { emptyGrid, suggestPostTime } from "./best-time";

const item = (id: string, extra: Partial<IdeaItem> = {}): IdeaItem => ({
  id,
  name: id,
  price: 100,
  sale_price: null,
  is_featured: false,
  image_url: null,
  created_at: "2026-10-01T10:00:00Z",
  ...extra,
});

const base = (extra: Partial<IdeaInput> = {}): IdeaInput => ({
  businessType: "cafe",
  items: [item("Latte"), item("Mocha")],
  likes: {},
  itemViews: {},
  bookingsByWeekday: null,
  openWeekdays: [1, 2, 3, 4, 5, 6],
  today: "2026-12-11",
  ...extra,
});

describe("buildPostIdeas", () => {
  it("puts a running campaign first", () => {
    const ideas = buildPostIdeas(base({ items: [item("Latte", { sale_price: 80 }), item("Mocha")] }));
    expect(ideas[0].id).toBe("sale-Latte");
    expect(ideas[0].campaign).toContain("80");
  });

  it("uses likes, views and new items without repeating an item", () => {
    const ideas = buildPostIdeas(
      base({
        items: [item("Latte"), item("Mocha"), item("Tost", { created_at: "2026-12-05T10:00:00Z" })],
        likes: { Latte: 4 },
        itemViews: { Latte: 30, Mocha: 9 },
      })
    );
    expect(ideas.map((i) => i.id)).toEqual(["liked-Latte", "viewed-Mocha", "new-Tost"]);
  });

  it("falls back to general ideas with no data", () => {
    const ideas = buildPostIdeas(base());
    expect(ideas.map((i) => i.id)).toEqual(["menu", "thanks"]);
  });

  it("never returns more than four", () => {
    const items = ["a", "b", "c", "d", "e"].map((id) => item(id, { is_featured: true }));
    expect(buildPostIdeas(base({ items, likes: { a: 3 }, itemViews: { b: 8 } })).length).toBeLessThanOrEqual(4);
  });
});

describe("findQuietDay", () => {
  it("finds a clearly quieter open day", () => {
    expect(findQuietDay([0, 6, 1, 6, 6, 7, 8], [1, 2, 3, 4, 5, 6])).toBe(2);
  });
  it("needs enough data and a real gap", () => {
    expect(findQuietDay([0, 1, 1, 1, 1, 1, 1], [1, 2, 3, 4, 5, 6])).toBeNull();
    expect(findQuietDay([0, 6, 5, 6, 6, 6, 6], [1, 2, 3, 4, 5, 6])).toBeNull();
  });
});

describe("suggestPostTime", () => {
  it("posts a bit before the busiest slot", () => {
    const grid = emptyGrid();
    grid[5][19] = 20;
    expect(suggestPostTime(grid, "cafe")).toContain("Cuma 17:00");
  });
  it("falls back without data", () => {
    expect(suggestPostTime(null, "barber")).toContain("Perşembe");
  });
});

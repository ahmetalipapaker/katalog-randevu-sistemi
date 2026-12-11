import { describe, expect, it } from "vitest";
import { coachCatalog, type CoachInput, type CoachItem } from "./catalog-coach";

function item(id: string, extra: Partial<CoachItem> = {}): CoachItem {
  return {
    id,
    name: id,
    category_id: "c1",
    is_active: true,
    image_url: "https://x/img.jpg",
    description: "Açıklama",
    is_featured: false,
    price: 100,
    sale_price: null,
    ...extra,
  };
}

function input(extra: Partial<CoachInput> = {}): CoachInput {
  return {
    businessType: "cafe",
    categories: [
      { id: "c1", name: "Kahveler", image_url: "x" },
      { id: "c2", name: "Tatlılar", image_url: "x" },
      { id: "c3", name: "Çaylar", image_url: "x" },
    ],
    items: [
      item("Latte", { is_featured: true }),
      item("Mocha"),
      item("Cheesecake", { category_id: "c2" }),
      item("Brownie", { category_id: "c2" }),
      item("Demlik", { category_id: "c3" }),
      item("Bitki", { category_id: "c3" }),
    ],
    categoryViews: {},
    itemViews: {},
    likes: {},
    dislikes: {},
    ...extra,
  };
}

const ids = (r: ReturnType<typeof coachCatalog>) => r.tasks.map((t) => t.id);

describe("coachCatalog", () => {
  it("gives a clean catalog full marks", () => {
    const r = coachCatalog(input());
    expect(r.tasks).toEqual([]);
    expect(r.score).toBe(10);
    expect(r.template).toBeNull();
  });

  it("handles an empty catalog with a template", () => {
    const r = coachCatalog(input({ items: [] }));
    expect(ids(r)).toEqual(["empty"]);
    expect(r.score).toBe(0);
    expect(r.template?.[0]).toBe("Kahveler");
  });

  it("asks for featured items and suggests the most liked", () => {
    const items = input().items.map((i) => ({ ...i, is_featured: false }));
    const r = coachCatalog(input({ items, likes: { Brownie: 5 } }));
    const task = r.tasks.find((t) => t.id === "no-featured")!;
    expect(task.severity).toBe("high");
    expect(task.detail).toContain("Brownie");
    expect(task.action?.href).toBe("#item-Brownie");
  });

  it("flags missing photos, worst first by interest", () => {
    const items = input().items.map((i) => (i.id === "Mocha" || i.id === "Demlik" ? { ...i, image_url: null } : i));
    const r = coachCatalog(input({ items, itemViews: { Demlik: 4 } }));
    const task = r.tasks.find((t) => t.id === "missing-photos")!;
    expect(task.title).toBe("2 ürünün fotoğrafı yok");
    expect(task.severity).toBe("medium");
    expect(task.action?.href).toBe("#item-Demlik");
  });

  it("flags empty, single-item and uncategorized structure", () => {
    const r = coachCatalog(
      input({
        categories: [...input().categories, { id: "c4", name: "Kahvaltı", image_url: "x" }],
        items: [...input().items.filter((i) => i.id !== "Bitki"), item("Tost", { category_id: null })],
      })
    );
    expect(ids(r)).toEqual(expect.arrayContaining(["empty-categories", "single-item-categories", "uncategorized"]));
  });

  it("moves the most viewed category up when it sits low", () => {
    const r = coachCatalog(input({ categoryViews: { c3: 20, c1: 2 } }));
    const task = r.tasks.find((t) => t.id === "reorder-categories")!;
    expect(task.title).toContain("Çaylar");
    expect(task.title).toContain("3. sırada");
  });

  it("suggests featuring a popular item and spots ignored and disliked ones", () => {
    const r = coachCatalog(
      input({
        itemViews: { Mocha: 25, Latte: 10 },
        dislikes: { Brownie: 3 },
        likes: { Brownie: 1 },
      })
    );
    expect(r.tasks.find((t) => t.id === "feature-popular")?.title).toContain("Mocha");
    expect(r.tasks.find((t) => t.id === "ignored-items")?.detail).toContain("Cheesecake");
    expect(r.tasks.find((t) => t.id === "disliked")?.title).toContain("Brownie");
  });

  it("suggests a template when nearly everything is uncategorized", () => {
    const items = input().items.map((i) => ({ ...i, category_id: null }));
    const r = coachCatalog(input({ categories: [], items }));
    expect(r.template).not.toBeNull();
  });

  it("orders tasks by severity and lowers the score", () => {
    const items = input().items.map((i) => ({ ...i, is_featured: false, image_url: null, description: null }));
    const r = coachCatalog(input({ items }));
    expect(r.tasks[0].severity).toBe("high");
    expect(r.score).toBeLessThan(6);
  });
});

import { describe, expect, it } from "vitest";
import { coverRect, displayUrl, shade, wrapText } from "./post-image";

const measure = (s: string) => s.length * 10;

describe("wrapText", () => {
  it("wraps words onto lines that fit", () => {
    expect(wrapText(measure, "Bu hafta Fanta sadece doksan lira", 150, 5)).toEqual([
      "Bu hafta Fanta",
      "sadece doksan",
      "lira",
    ]);
  });

  it("adds an ellipsis when lines run out", () => {
    const lines = wrapText(measure, "bir iki üç dört beş altı yedi sekiz", 80, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith("…")).toBe(true);
    expect(measure(lines[1])).toBeLessThanOrEqual(80);
  });

  it("returns nothing for blank text", () => {
    expect(wrapText(measure, "   ", 100, 3)).toEqual([]);
  });
});

describe("coverRect", () => {
  it("crops the sides of a wide photo for a square", () => {
    const r = coverRect(2000, 1000, 1080, 1080);
    expect(r.sx).toBeCloseTo(500);
    expect(r.sy).toBeCloseTo(0);
    expect(r.sw).toBeCloseTo(1000);
    expect(r.sh).toBeCloseTo(1000);
  });

  it("crops top and bottom of a square photo for a story", () => {
    const r = coverRect(1000, 1000, 1080, 1920);
    expect(r.sy).toBeCloseTo(0);
    expect(r.sh).toBeCloseTo(1000);
    expect(r.sw).toBeCloseTo(562.5);
  });
});

describe("shade and displayUrl", () => {
  it("darkens and lightens a hex color", () => {
    expect(shade("#808080", -1)).toBe("rgb(0, 0, 0)");
    expect(shade("#808080", 1)).toBe("rgb(255, 255, 255)");
    expect(shade("not-a-color", 0)).toBe("rgb(22, 163, 74)");
  });

  it("strips the protocol for the footer", () => {
    expect(displayUrl("https://www.site.app/", "kafe")).toBe("site.app/kafe");
  });
});

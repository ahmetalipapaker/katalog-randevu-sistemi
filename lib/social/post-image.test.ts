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

import { applyFilters, ctaText, fitLine, instagramHandle, isLightColor } from "./post-image";

describe("instagramHandle", () => {
  it("reads the handle from a profile link or a bare name", () => {
    expect(instagramHandle("https://www.instagram.com/tartolet.cafe/?hl=tr")).toBe("@tartolet.cafe");
    expect(instagramHandle("@kuafor_ali")).toBe("@kuafor_ali");
    expect(instagramHandle("")).toBeNull();
    expect(instagramHandle("bu bir link değil")).toBeNull();
  });
});

describe("ctaText", () => {
  const base = { bookingEnabled: true, isBarber: false, instagram: "@x", custom: " Paket servis var " };
  it("matches the business's booking mode", () => {
    expect(ctaText("link", base)).toBe("Rezervasyon için linke dokun");
    expect(ctaText("link", { ...base, isBarber: true })).toBe("Randevu için linke dokun");
    expect(ctaText("link", { ...base, bookingEnabled: false })).toBe("Menü için linke dokun");
    expect(ctaText("custom", base)).toBe("Paket servis var");
    expect(ctaText("none", base)).toBe("");
  });
});

describe("isLightColor and fitLine", () => {
  it("spots pastel brand colors", () => {
    expect(isLightColor("#fde68a")).toBe(true);
    expect(isLightColor("#14532d")).toBe(false);
  });

  it("cuts a long line with an ellipsis", () => {
    expect(fitLine((s) => s.length * 10, "Çikolatalı Sufle", 80)).toBe("Çikolat…");
    expect(fitLine((s) => s.length * 10, "Kola", 80)).toBe("Kola");
  });
});

describe("applyFilters", () => {
  it("leaves pixels alone with no filters", () => {
    const px = new Uint8ClampedArray([100, 150, 200, 255]);
    applyFilters(px, { brightness: 0, warmth: 0, saturation: 0 });
    expect([...px]).toEqual([100, 150, 200, 255]);
  });

  it("brightens, warms and keeps alpha", () => {
    const px = new Uint8ClampedArray([100, 100, 100, 200]);
    applyFilters(px, { brightness: 20, warmth: 20, saturation: 0 });
    expect(px[0]).toBeGreaterThan(120);
    expect(px[2]).toBeLessThan(px[0]);
    expect(px[3]).toBe(200);
  });

  it("desaturates toward grey", () => {
    const px = new Uint8ClampedArray([200, 50, 50, 255]);
    applyFilters(px, { brightness: 0, warmth: 0, saturation: -50 });
    expect(px[0]).toBeCloseTo(px[1], -1);
  });
});

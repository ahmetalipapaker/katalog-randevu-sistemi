import { describe, expect, it } from "vitest";
import { buildDirectionsUrl, buildMapEmbedUrl, extractLatLng, isShortMapsLink, normalizeMapsUrl } from "./maps";

const PLACE =
  "https://www.google.com/maps/place/Tartolet/@40.9923,29.1244,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d40.9925!4d29.1250";

describe("normalizeMapsUrl", () => {
  it("accepts Google Maps and share links", () => {
    expect(normalizeMapsUrl(PLACE)).toBe(PLACE);
    expect(normalizeMapsUrl(" https://maps.app.goo.gl/AbC123 ")).toBe("https://maps.app.goo.gl/AbC123");
    expect(normalizeMapsUrl("maps.app.goo.gl/AbC123")).toBe("https://maps.app.goo.gl/AbC123");
    expect(normalizeMapsUrl("https://www.google.com.tr/maps/place/X")).toBe("https://www.google.com.tr/maps/place/X");
  });
  it("rejects other sites and schemes", () => {
    expect(normalizeMapsUrl("https://evil.example.com/maps")).toBeNull();
    expect(normalizeMapsUrl("https://www.google.com/search?q=x")).toBeNull();
    expect(normalizeMapsUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeMapsUrl("")).toBeNull();
  });
});

describe("isShortMapsLink", () => {
  it("spots share links", () => {
    expect(isShortMapsLink("https://maps.app.goo.gl/AbC123")).toBe(true);
    expect(isShortMapsLink(PLACE)).toBe(false);
  });
});

describe("extractLatLng", () => {
  it("prefers the pin over the map centre", () => {
    expect(extractLatLng(PLACE)).toEqual({ lat: 40.9925, lng: 29.125 });
  });
  it("reads centre and query coordinates", () => {
    expect(extractLatLng("https://www.google.com/maps/@41.01,28.97,15z")).toEqual({ lat: 41.01, lng: 28.97 });
    expect(extractLatLng("https://maps.google.com/?q=41.0082,28.9784")).toEqual({ lat: 41.0082, lng: 28.9784 });
  });
  it("returns null without coordinates", () => {
    expect(extractLatLng("https://maps.app.goo.gl/AbC123")).toBeNull();
  });
});

describe("buildDirectionsUrl", () => {
  it("uses coordinates from the link first", () => {
    expect(buildDirectionsUrl("Bağdat Cd. 1", PLACE)).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=40.9925%2C29.125"
    );
  });
  it("falls back to the address", () => {
    expect(buildDirectionsUrl("Bağdat Cd. 1, Kadıköy", null)).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=Ba%C4%9Fdat%20Cd.%201%2C%20Kad%C4%B1k%C3%B6y"
    );
  });
  it("opens an unreadable link as is, or gives nothing", () => {
    expect(buildDirectionsUrl(null, "https://maps.app.goo.gl/AbC123")).toBe("https://maps.app.goo.gl/AbC123");
    expect(buildDirectionsUrl("  ", null)).toBeNull();
  });
});

describe("buildMapEmbedUrl", () => {
  it("embeds the pin, else the address", () => {
    expect(buildMapEmbedUrl("Moda Cd.", PLACE)).toBe(
      "https://maps.google.com/maps?q=40.9925%2C29.125&z=16&hl=tr&output=embed"
    );
    expect(buildMapEmbedUrl("Moda Cd.", null)).toBe("https://maps.google.com/maps?q=Moda%20Cd.&z=16&hl=tr&output=embed");
  });
  it("gives nothing without a place", () => {
    expect(buildMapEmbedUrl(null, "https://maps.app.goo.gl/AbC123")).toBeNull();
  });
});

import { sanitizeSource, sourceFromReferrer } from "./page-sources";

describe("page sources", () => {
  it("keeps only simple tags", () => {
    expect(sanitizeSource(" Instagram ")).toBe("instagram");
    expect(sanitizeSource("<script>")).toBeNull();
    expect(sanitizeSource("")).toBeNull();
  });
  it("guesses the source from the referrer", () => {
    expect(sourceFromReferrer("https://l.instagram.com/?u=x", "app.com")).toBe("instagram");
    expect(sourceFromReferrer("https://www.google.com/", "app.com")).toBe("google");
    expect(sourceFromReferrer("https://maps.app.goo.gl/x", "app.com")).toBe("maps");
    expect(sourceFromReferrer("https://app.com/x", "app.com")).toBe("direct");
    expect(sourceFromReferrer("", "app.com")).toBe("direct");
  });
});

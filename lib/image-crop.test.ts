import { describe, expect, it } from "vitest";
import { scaledSize } from "./image-crop";

describe("scaledSize", () => {
  it("caps the longest side of a large phone photo", () => {
    expect(scaledSize(4032, 3024, 1200)).toEqual({ width: 1200, height: 900 });
    expect(scaledSize(3024, 4032, 1200)).toEqual({ width: 900, height: 1200 });
  });

  it("never upscales a small image", () => {
    expect(scaledSize(640, 480, 1200)).toEqual({ width: 640, height: 480 });
  });

  it("keeps at least one pixel", () => {
    expect(scaledSize(10000, 1, 1200)).toEqual({ width: 1200, height: 1 });
  });
});

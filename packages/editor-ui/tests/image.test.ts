import { describe, expect, it } from "vitest";
import type { ImageAsset } from "@clothing-studio/design-types";
import { findImageAsset, resolveImageAssetUrl } from "../src";
import { createTestDocument } from "./fixtures";

const urlAsset: ImageAsset = {
  id: "remote-logo",
  type: "image",
  source: { kind: "url", url: "https://example.com/logo.png" },
  mimeType: "image/png",
  widthPx: 256,
  heightPx: 256
};

describe("image asset resolution", () => {
  it("finds an image asset by ID and ignores missing assets", () => {
    const document = createTestDocument();

    expect(findImageAsset(document.assets, "logo-asset")?.source).toEqual({
      kind: "storage",
      key: "uploads/logo.png"
    });
    expect(findImageAsset(document.assets, "missing")).toBeUndefined();
  });

  it("resolves direct HTTP(S) assets without a consumer resolver", () => {
    expect(resolveImageAssetUrl(urlAsset)).toBe("https://example.com/logo.png");
  });

  it("uses a consumer resolver first and falls back from empty results", () => {
    const storageAsset = createTestDocument().assets[0];

    if (!storageAsset) {
      throw new Error("Image asset fixture missing");
    }

    expect(
      resolveImageAssetUrl(storageAsset, () =>
        "https://storage.example.com/logo.png"
      )
    ).toBe("https://storage.example.com/logo.png");

    expect(resolveImageAssetUrl(storageAsset, () => "")).toBeUndefined();
    expect(resolveImageAssetUrl(storageAsset, () => undefined)).toBeUndefined();
    expect(resolveImageAssetUrl(undefined, () => "ignored")).toBeUndefined();
  });

  it("keeps storage-backed assets unresolved unless a resolver is supplied", () => {
    const storageAsset = createTestDocument().assets[0];

    if (!storageAsset) {
      throw new Error("Image asset fixture missing");
    }

    expect(resolveImageAssetUrl(storageAsset)).toBeUndefined();
  });
});

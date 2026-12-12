import type { Asset, ImageAsset } from "@clothing-studio/design-types";

/**
 * Optional consumer hook for turning an image asset into a loadable URL.
 * Storage-backed assets normally require an application-provided resolver.
 */
export type AssetUrlResolver = (asset: ImageAsset) => string | undefined;

/**
 * Resolves an image asset URL without coupling the editor to a storage or
 * commerce backend. The resolver wins; otherwise only direct HTTP(S) asset
 * sources are usable in the browser.
 */
export function resolveImageAssetUrl(
  asset: ImageAsset | undefined,
  resolver?: AssetUrlResolver
): string | undefined {
  if (!asset) {
    return undefined;
  }

  const resolved = resolver?.(asset);
  if (resolved !== undefined && resolved.length > 0) {
    return resolved;
  }

  if (asset.source.kind === "url") {
    return asset.source.url;
  }

  return undefined;
}

export function findImageAsset(
  assets: readonly Asset[],
  assetId: string
): ImageAsset | undefined {
  return assets.find(
    (asset): asset is ImageAsset =>
      asset.type === "image" && asset.id === assetId
  );
}

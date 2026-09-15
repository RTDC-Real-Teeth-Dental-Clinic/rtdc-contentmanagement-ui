/**
 * Returns a same-origin URL for a media asset.
 *
 * MinIO is only reachable from the server's Docker network, so browsers must
 * load media through the public API proxy rather than a MinIO pre-signed URL.
 */
export function publicMediaUrl(assetId: string): string {
  return `/api/media/${assetId}`;
}

/** Returns a shareable absolute URL when running in a browser. */
export function publicMediaAbsoluteUrl(assetId: string): string {
  return new URL(publicMediaUrl(assetId), window.location.origin).href;
}

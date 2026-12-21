/** The shape of the public game API (for marketing): name, picture and order only. Pure. */
import { imageSrc } from "./media-ref";

export interface PublicItem {
  id: string;
  name: string;
  image: string | null;
  order: number;
}

/** A provider also carries its icon (the small square picture); image is its logo, the same as the games page shows. */
export interface PublicProvider extends PublicItem {
  icon: string | null;
}

/**
 * A stored picture as an absolute address anyone can load. CDN and aggregator pictures are already
 * absolute; uploaded and bundled ones live on the member site (`siteUrl`, with a trailing slash), and are
 * left out (null) when it is not configured.
 */
export function publicImage(ref: string | null | undefined, siteUrl: string | null): string | null {
  if (!ref) return null;
  if (/^https:\/\//.test(ref)) return imageSrc(ref) ?? ref;
  const path = imageSrc(ref);
  return path && siteUrl ? new URL(path.replace(/^\//, ""), siteUrl).toString() : null;
}

import "server-only";
import { isProductId } from "@/domain/game-products";
import { publicImage, type PublicItem, type PublicProvider } from "@/domain/public-games";
import { memo } from "@/server/cache";
import { q, tolerateMissingTable } from "@/server/db";
import { memberSiteUrl } from "@/server/member-site";

/** Providers members can play now, in lobby order; order is the position (1, 2, ...). Cached 60 s. */
export function publicProviders(): Promise<PublicProvider[]> {
  return memo("games:public:providers", 60_000, () =>
    tolerateMissingTable(async () => {
      const site = memberSiteUrl();
      const rows = await q<{ product_id: string; name: string; logo: string | null; icon: string | null }>(
        "SELECT product_id, name, logo, icon FROM game_products WHERE enabled = 1 AND available = 1 ORDER BY sort, name",
      );
      return rows.map((r, i) => ({ id: r.product_id, name: r.name, image: publicImage(r.logo, site), icon: publicImage(r.icon, site), order: i + 1 }));
    }, []),
  );
}

/** One provider's games in the provider's own order; null when there is no such open provider. */
export async function publicGames(productId: string): Promise<PublicItem[] | null> {
  if (!isProductId(productId)) return null;
  return memo(`games:public:games:${productId}`, 60_000, () =>
    tolerateMissingTable(async () => {
      const open = await q("SELECT 1 FROM game_products WHERE product_id = ? AND enabled = 1 AND available = 1", productId);
      if (open.length === 0) return null;
      const rows = await q<{ code: string; name: string; img: string | null; rank_no: number }>(
        "SELECT code, name, img, rank_no FROM game_catalog WHERE product_id = ? ORDER BY rank_no, id",
        productId,
      );
      const site = memberSiteUrl();
      return rows.map((r) => ({ id: r.code, name: r.name, image: publicImage(r.img, site), order: Number(r.rank_no) }));
    }, null),
  );
}

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { readSeasons, seasonNow, type Seasons } from "@/domain/seasons";
import { DEFAULT_THEME, mainThemeOf, type MainThemeId, type ThemeId } from "@/domain/themes";
import { json, q1 } from "@/server/db";

/**
 * What staff chose on the theme page: the site's main theme (a retired one read as the nearest kept) and the days
 * each holiday theme shows instead. Cached and tagged "theme": saving either calls updateTag("theme"), so this
 * instance switches at once and others within a minute. Falls back to the defaults when the database cannot be
 * reached (for example during a build without database access).
 *
 * `stale` must stay at least 5 minutes: every page reads this outside Suspense (see getBranding).
 */
export async function getThemeSetting(): Promise<{ id: MainThemeId; seasons: Seasons }> {
  "use cache";
  cacheTag("theme");
  cacheLife({ stale: 300, revalidate: 60, expire: 86_400 });
  try {
    const row = await q1<{ value: string }>("SELECT `value` FROM settings WHERE `key` = 'theme'");
    const stored = json.parse<{ id?: unknown; seasons?: unknown }>(row?.value, {});
    return { id: mainThemeOf(stored.id), seasons: readSeasons(stored.seasons) };
  } catch {
    return { id: mainThemeOf(DEFAULT_THEME), seasons: readSeasons(undefined) };
  }
}

/**
 * The theme showing now, the member site's and the back office's own colours alike: a holiday theme between its
 * days, else the main theme. Cached like the setting (the clock is read inside the cache, as Next requires), so a
 * holiday begins and ends within minutes of midnight (Bangkok).
 */
export async function getThemeId(): Promise<ThemeId> {
  "use cache";
  cacheTag("theme");
  cacheLife({ stale: 300, revalidate: 60, expire: 86_400 });
  const { id, seasons } = await getThemeSetting();
  return seasonNow(seasons, Date.now()) ?? id;
}

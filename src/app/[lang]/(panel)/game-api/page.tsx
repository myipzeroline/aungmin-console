import { headers } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { Table, Td, Th } from "@/components/admin/ui";
import { CopyButton } from "@/components/ui/action-button";
import { PageHeader, SectionTitle, Skeleton } from "@/components/ui/primitives";
import { fmt, formatNumber } from "@/i18n/format";
import { getI18n, titled } from "@/i18n/rsc";
import { requireEmployee } from "@/server/session";
import { publicGames, publicProviders } from "@/server/services/public-games";

export const generateMetadata = () => titled((t) => t.admin.shell.gameApi.title);

/** This site's own address, as the visitor reached it (behind a proxy: the forwarded host). */
async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

const SHOWN = 500;
const open = (id: string) => `/game-api?provider=${encodeURIComponent(id)}`;

/** The providers first; a provider chosen from the list (?provider=) opens its games. */
export default async function GameApiPage({ searchParams }: { searchParams: Promise<{ provider?: string }> }) {
  const ga = (await getI18n()).t.admin.shell.gameApi;
  return (
    <>
      <PageHeader title={ga.title} description={ga.description} />
      <Suspense fallback={<Skeleton className="h-[640px] rounded-card" />}>
        <GameApiBody searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function GameApiBody({ searchParams }: { searchParams: Promise<{ provider?: string }> }) {
  await requireEmployee("games.manage");
  const [{ t }, base, providers, { provider }] = await Promise.all([getI18n(), origin(), publicProviders(), searchParams]);
  const ga = t.admin.shell.gameApi;
  const list = `${base}/api/public/providers`;
  const gamesOf = (id: string) => `${list}/${encodeURIComponent(id)}/games`;
  const chosen = providers.find((p) => p.id === provider) ?? null;
  const games = chosen ? ((await publicGames(chosen.id)) ?? []) : [];

  return (
    <>
      <div className="flex flex-col gap-8">
        <section className="flex flex-col gap-3 rounded-card border border-line bg-surface px-4 py-3 text-sm">
          {(chosen
            ? [[chosen.name, gamesOf(chosen.id)]]
            : [
                [ga.providersUrl, list],
                [ga.gamesUrl, `${list}/{id}/games`],
              ]
          ).map(([label, url]) => (
            <div key={url} className="flex flex-wrap items-center gap-2">
              <div className="mr-auto min-w-0">
                <p className="text-ink-3">{label}</p>
                <p className="break-all font-mono">{url}</p>
              </div>
              {!url.includes("{id}") && (
                <>
                  <CopyButton text={url} />
                  <a href={url} target="_blank" rel="noreferrer" className="text-brand underline">
                    {ga.open}
                  </a>
                </>
              )}
            </div>
          ))}
        </section>

        {!chosen && (
          <section className="flex flex-col gap-3">
            <SectionTitle>{ga.providers}</SectionTitle>
            {providers.length === 0 ? (
              <p className="text-sm text-ink-3">{ga.empty}</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th align="right">{ga.order}</Th>
                    <Th>{ga.logo}</Th>
                    <Th>{ga.icon}</Th>
                    <Th>{ga.name}</Th>
                    <Th>{ga.id}</Th>
                    <Th>{ga.games}</Th>
                  </tr>
                </thead>
                <tbody>
                  {providers.map((p) => (
                    <tr key={p.id}>
                      <Td align="right">{p.order}</Td>
                      <Td>
                        {p.image ? (
                          <span className="grid h-11 w-20 place-items-center overflow-hidden rounded-control bg-ink p-1">
                            {/* eslint-disable-next-line @next/next/no-img-element -- remote CDN picture, shown small */}
                            <img src={p.image} alt="" className="max-h-full max-w-full object-contain" />
                          </span>
                        ) : (
                          <span className="text-ink-3">{ga.noImage}</span>
                        )}
                      </Td>
                      <Td>
                        {p.icon ? (
                          <span className="grid size-11 place-items-center overflow-hidden rounded-control bg-ink p-1">
                            {/* eslint-disable-next-line @next/next/no-img-element -- remote CDN picture, shown small */}
                            <img src={p.icon} alt="" className="max-h-full max-w-full object-contain" />
                          </span>
                        ) : (
                          <span className="text-ink-3">{ga.noImage}</span>
                        )}
                      </Td>
                      <Td>
                        <Link href={open(p.id)} className="font-medium text-brand underline">
                          {p.name}
                        </Link>
                      </Td>
                      <Td>
                        <span className="font-mono">{p.id}</span>
                      </Td>
                      <Td>
                        <Link href={open(p.id)} className="text-brand underline">
                          {ga.open}
                        </Link>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </section>
        )}

        {chosen && (
          <section className="flex flex-col gap-3">
            <Link href="/game-api" className="text-sm text-brand underline">
              {ga.back}
            </Link>
            <SectionTitle>{fmt(ga.gameList, { name: chosen.name })}</SectionTitle>
            {games.length === 0 ? (
              <p className="text-sm text-ink-3">{ga.noGames}</p>
            ) : (
              <>
                {games.length > SHOWN && (
                  <p className="text-sm text-ink-3">{fmt(ga.capped, { shown: formatNumber(SHOWN), total: formatNumber(games.length) })}</p>
                )}
                <Table>
                  <thead>
                    <tr>
                      <Th align="right">{ga.order}</Th>
                      <Th>{ga.image}</Th>
                      <Th>{ga.name}</Th>
                      <Th>{ga.gameId}</Th>
                      <Th>{ga.imageUrl}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {games.slice(0, SHOWN).map((g) => (
                      <tr key={g.id}>
                        <Td align="right">{g.order}</Td>
                        <Td>
                          {g.image ? (
                            // eslint-disable-next-line @next/next/no-img-element -- remote picture, shown small
                            <img src={g.image} alt="" width={48} height={48} loading="lazy" className="h-12 w-12 rounded object-cover" />
                          ) : (
                            <span className="text-ink-3">{ga.noImage}</span>
                          )}
                        </Td>
                        <Td>{g.name}</Td>
                        <Td>
                          <span className="font-mono">{g.id}</span>
                        </Td>
                        <Td>
                          {g.image ? (
                            <div className="flex items-center gap-2">
                              <span className="max-w-[260px] truncate font-mono text-xs text-ink-3">{g.image}</span>
                              <CopyButton text={g.image} />
                            </div>
                          ) : null}
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </>
            )}
          </section>
        )}
      </div>
    </>
  );
}

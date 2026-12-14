import { Suspense } from "react";
import { ProviderItem, SyncCatalogButton } from "@/components/admin/provider-manager";
import { PageHeader, SectionTitle, Skeleton } from "@/components/ui/primitives";
import { CATEGORIES } from "@/domain/kickoff-lobby";
import { fmt, formatDateTime, formatNumber } from "@/i18n/format";
import { getI18n, titled } from "@/i18n/rsc";
import { getAdminLobby } from "@/server/data/admin";

export const generateMetadata = () => titled((t) => t.admin.content.lobby.title);

/** Kickoff's providers as the member site's game lobby shows them, tab by tab, with staff's choices. */
export default async function AdminLobbyPage() {
  const lb = (await getI18n()).t.admin.content.lobby;
  return (
    <>
      <PageHeader title={lb.title} description={lb.description} />
      <Suspense fallback={<Skeleton className="h-96 rounded-card" />}>
        <LobbyBody />
      </Suspense>
    </>
  );
}

async function LobbyBody() {
  const [{ providers, ready, configured, state, cdn }, { lang, t }] = await Promise.all([getAdminLobby(), getI18n()]);
  const lb = t.admin.content.lobby;
  if (!ready) return <p className="rounded-card border border-warning bg-warning-soft px-4 py-3 text-sm">{lb.notReady}</p>;
  const untabbed = providers.filter((p) => p.category === null);
  return (
    <div className="flex flex-col gap-8">
      <section aria-label={lb.catalog} className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface px-4 py-3">
        <div className="mr-auto text-sm">
          <p className={configured ? "font-medium" : "font-medium text-warning"}>{configured ? lb.catalog : lb.notConfigured}</p>
          <p className="text-ink-2">
            {state.syncedAt
              ? fmt(lb.catalogLine, { providers: formatNumber(state.providers), games: formatNumber(state.games), time: formatDateTime(state.syncedAt, lang) })
              : lb.neverSynced}
          </p>
          {!cdn && <p className="text-xs text-ink-3">{lb.cdnOff}</p>}
        </div>
        <SyncCatalogButton disabled={!configured} />
      </section>

      {CATEGORIES.map((c) => {
        const list = providers.filter((p) => p.category === c);
        return (
          <section key={c} aria-labelledby={`lobby-${c}`}>
            <SectionTitle id={`lobby-${c}`}>{fmt(lb.categoryTitle, { name: lb.categories[c], n: list.filter((p) => !p.hidden && !p.gone).length })}</SectionTitle>
            {list.length === 0 ? (
              <p className="rounded-card border border-line bg-surface px-4 py-6 text-center text-sm text-ink-3">{lb.empty}</p>
            ) : (
              <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
                {list.map((p) => (
                  <ProviderItem key={p.lobbyId} p={p} />
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {untabbed.length > 0 && (
        <section aria-labelledby="lobby-none">
          <SectionTitle id="lobby-none">{fmt(lb.untabbed, { n: untabbed.length })}</SectionTitle>
          <p className="mb-2 text-sm text-ink-3">{lb.untabbedHint}</p>
          <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {untabbed.map((p) => (
              <ProviderItem key={p.lobbyId} p={p} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

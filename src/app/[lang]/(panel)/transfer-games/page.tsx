import { Suspense } from "react";
import { TransferCheckButton, TransferGameSettings, TransferLogo, TransferMovesTable } from "@/components/admin/transfer-games";
import { Table, Td, Th } from "@/components/admin/ui";
import { Badge, Card, Money, PageHeader, SectionTitle, Skeleton } from "@/components/ui/primitives";
import { TRANSFER_GAME_NAME } from "@/domain/transfer-games";
import { fmt, formatDate, formatDateTime } from "@/i18n/format";
import { getI18n, titled } from "@/i18n/rsc";
import { cn } from "@/lib/cn";
import { getAdminTransferGames, type AdminTransferProduct } from "@/server/data/transfer-games";

export const generateMetadata = () => titled((t) => t.admin.content.transferGames.title);

/** Below this the agent's credit is shown as running out: members' moves in come out of it. */
const AGENT_LOW = 10_000_00;

export default async function TransferGamesPage() {
  const tg = (await getI18n()).t.admin.content.transferGames;
  return (
    <>
      <PageHeader title={tg.title} description={tg.description} />
      <Suspense fallback={<Skeleton className="h-[640px] rounded-card" />}>
        <TransferGamesBody />
      </Suspense>
    </>
  );
}

async function TransferGamesBody() {
  const [data, { lang, t }] = await Promise.all([getAdminTransferGames(), getI18n()]);
  const tg = t.admin.content.transferGames;
  return (
    <div className="flex flex-col gap-8">
      {!data.ready && <p className="rounded-card border border-warning bg-warning-soft px-4 py-3 text-sm">{tg.notReady}</p>}
      {!data.secretReady && <p className="rounded-card border border-warning bg-warning-soft px-4 py-3 text-sm">{tg.secretMissing}</p>}

      <section aria-label={tg.title} className="grid gap-4 lg:grid-cols-2">
        {data.products.map((p) => (
          <ProductCard key={p.id} product={p} lang={lang} syncedAt={data.syncedAt} />
        ))}
      </section>

      <section aria-labelledby="transfer-open">
        <SectionTitle id="transfer-open" action={<TransferCheckButton />}>
          {tg.openMoves}
          {data.open.length > 0 && (
            <Badge tone="warning" className="ml-2 align-middle">
              {data.open.length}
            </Badge>
          )}
        </SectionTitle>
        <p className="mb-3 max-w-prose text-sm text-ink-2">{tg.openHint}</p>
        <TransferMovesTable moves={data.open} showMember settle />
      </section>

      <section aria-labelledby="transfer-recent">
        <SectionTitle id="transfer-recent">{tg.recent}</SectionTitle>
        <TransferMovesTable moves={data.recent} showMember />
      </section>

      <section aria-labelledby="transfer-daily">
        <SectionTitle id="transfer-daily">{tg.daily}</SectionTitle>
        <p className="mb-3 text-sm text-ink-2">{tg.dailyHint}</p>
        {data.daily.length === 0 ? (
          <p className="rounded-card border border-line bg-surface px-4 py-6 text-center text-sm text-ink-3">{tg.noDaily}</p>
        ) : (
          <Table minWidth={640}>
            <thead>
              <tr>
                <Th>{tg.col.day}</Th>
                <Th>{tg.col.game}</Th>
                <Th align="right">{tg.col.players}</Th>
                <Th align="right">{tg.col.bets}</Th>
                <Th align="right">{tg.col.houseWin}</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.daily.map((d) => (
                <tr key={`${d.day}-${d.product}`}>
                  <Td className="whitespace-nowrap">{formatDate(Date.parse(`${d.day}T12:00:00+07:00`), lang)}</Td>
                  <Td>{TRANSFER_GAME_NAME[d.product]}</Td>
                  <Td align="right" className="tnum">
                    {d.players.toLocaleString("en-US")}
                  </Td>
                  <Td align="right" className="tnum">
                    <Money satang={d.bets} decimals="auto" />
                  </Td>
                  <Td align="right" className={cn("font-semibold tnum", d.houseWin < 0 ? "text-danger" : "text-success")}>
                    <Money satang={d.houseWin} decimals="auto" sign />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </section>
    </div>
  );
}

/** One game: its connection, the agent's credit, accounts and today's money, and what members see. */
async function ProductCard({ product: p, lang, syncedAt }: { product: AdminTransferProduct; lang: Parameters<typeof formatDate>[1]; syncedAt: number | null }) {
  const { t } = await getI18n();
  const tg = t.admin.content.transferGames;
  const low = p.agent?.ok === true && p.agent.balance < AGENT_LOW;
  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-3 text-lg font-semibold">
          <TransferLogo product={p.id} className="h-10" />
          {p.name}
        </h2>
        <div className="flex flex-wrap gap-2">
          {p.configured ? <Badge tone="success">{tg.connected}</Badge> : <Badge tone="warning">{tg.notConfigured}</Badge>}
          {p.setting.shown ? <Badge tone="brand">{tg.shown}</Badge> : <Badge tone="neutral">{tg.hidden}</Badge>}
        </div>
      </div>

      {!p.configured ? (
        <p className="rounded-control bg-warning-soft px-3 py-2.5 text-sm">{fmt(tg.notConfiguredHint, { game: p.name })}</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3">
            <div className={cn("rounded-control border p-3", low ? "border-warning bg-warning-soft" : "border-line")}>
              <dt className="text-xs text-ink-3">{tg.agentCredit}</dt>
              {p.agent?.ok ? (
                <dd>
                  <span className="text-xl font-semibold tnum">
                    <Money satang={p.agent.balance} decimals="auto" />
                  </span>
                  <span className="block text-xs text-ink-3 tnum">
                    {fmt(tg.agentCredits, { n: (p.agent.credits / 100).toLocaleString("en-US", { minimumFractionDigits: 2 }) })}
                  </span>
                  {low && <span className="mt-1 block text-xs font-medium text-warning">{tg.agentLow}</span>}
                </dd>
              ) : (
                <dd className="text-sm text-warning">{fmt(tg.agentUnknown, { game: p.name })}</dd>
              )}
            </div>
            <div className="rounded-control border border-line p-3">
              <dt className="text-xs text-ink-3">{tg.accounts}</dt>
              <dd className="text-xl font-semibold tnum">{fmt(tg.accountsLine, { n: p.accounts.total.toLocaleString("en-US") })}</dd>
              {p.accounts.disabled > 0 && <dd className="text-xs text-ink-3">{fmt(tg.accountsLocked, { n: p.accounts.disabled })}</dd>}
            </div>
            <div className="rounded-control border border-line p-3">
              <dt className="text-xs text-ink-3">{tg.todayIn}</dt>
              <dd className="text-lg font-semibold tnum">
                <Money satang={p.today.into} decimals="auto" />
              </dd>
            </div>
            <div className="rounded-control border border-line p-3">
              <dt className="text-xs text-ink-3">{tg.todayOut}</dt>
              <dd className="text-lg font-semibold tnum">
                <Money satang={p.today.out} decimals="auto" />
              </dd>
            </div>
          </dl>
          <ul className="flex flex-col gap-1 text-sm text-ink-2">
            <li>{fmt(tg.rate, { rate: p.rate })}</li>
            <li className={p.reports ? undefined : "text-warning"}>{p.reports ? tg.reportsOn : tg.reportsOff}</li>
            {p.reports && syncedAt && (
              <li className="text-xs text-ink-3">
                {p.sync?.error
                  ? fmt(tg.syncError, { time: formatDateTime(syncedAt, lang) })
                  : fmt(tg.synced, { time: formatDateTime(syncedAt, lang), players: (p.sync?.players ?? 0).toLocaleString("en-US") })}
              </li>
            )}
          </ul>
        </>
      )}

      <div className="border-t border-line pt-4">
        <h3 className="mb-3 text-sm font-semibold text-ink-2">{tg.settings}</h3>
        <TransferGameSettings product={p.id} name={p.name} setting={p.setting} />
      </div>
    </Card>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { AddBankAccount, BankAccountTools, BankAutoSwitch } from "@/components/admin/bank-accounts";
import { BankLogo } from "@/components/admin/bank-logo";
import { Badge, Card, Money, PageHeader, SectionTitle, Skeleton } from "@/components/ui/primitives";
import { fmt, formatStamp } from "@/i18n/format";
import { bankName, bankShort } from "@/i18n/labels";
import { getI18n, titled } from "@/i18n/rsc";
import { isNoticeSource } from "@/domain/bank-notices";
import { getBanksPage } from "@/server/data/admin";

export const generateMetadata = () => titled((t) => t.admin.content.banks.title);

export default async function AdminBanksPage({ searchParams }: PageProps<"/[lang]/banks">) {
  const b = (await getI18n()).t.admin.content.banks;
  return (
    <>
      <PageHeader title={b.title} description={b.description} />
      <Suspense fallback={<Skeleton className="h-[520px] rounded-card" />}>
        <BanksBody searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function BanksBody({ searchParams }: Pick<PageProps<"/[lang]/banks">, "searchParams">) {
  const sp = await searchParams;
  const selected = Number(Array.isArray(sp.account) ? sp.account[0] : sp.account) || undefined;
  const [data, { t }] = await Promise.all([getBanksPage(selected), getI18n()]);
  const b = t.admin.content.banks;
  const groups = (["deposit", "withdraw"] as const).map((kind) => ({ kind, accounts: data.accounts.filter((a) => a.kind === kind) }));
  return (
    <div className="flex flex-col gap-8">
      {data.can.manage && <AddBankAccount line={data.line} />}
      {groups.map(({ kind, accounts }) => (
        <section key={kind} aria-labelledby={`banks-${kind}`}>
          <SectionTitle id={`banks-${kind}`}>
            {kind === "deposit" ? b.deposit : b.withdraw}
            <span className="ml-2 text-sm font-normal text-ink-3">
              {b.total} <Money satang={accounts.filter((a) => a.archivedAt === null).reduce((s, a) => s + a.balance, 0)} />
            </span>
          </SectionTitle>
          {accounts.length === 0 ? (
            <Card className="px-4 py-6 text-center text-sm text-ink-3">{b.none}</Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {accounts.map((a) => (
                <Card key={a.id} className={`flex flex-col gap-3 p-4 ${a.id === data.current?.id ? "ring-2 ring-brand" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                    <BankLogo code={a.bankCode} size={40} className="mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {bankName(a.bankCode, t)}
                        {!a.active && a.archivedAt === null && <Badge tone="neutral" className="ml-2">{b.inactive}</Badge>}
                        {a.archivedAt !== null && <Badge tone="danger" className="ml-2">{b.archived}</Badge>}
                      </p>
                      <p className="tnum text-sm tracking-[0.04em]">{a.accountNo}</p>
                      <p className="truncate text-sm text-ink-2">{a.accountName}</p>
                      {a.note && <p className="mt-1 text-xs text-ink-3">{a.note}</p>}
                      {a.notify && a.archivedAt === null && (
                        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-3">
                          <Badge tone={a.autoCredit ? "success" : "neutral"}>{a.autoCredit ? b.lineBadge : b.autoOffBadge}</Badge>
                          {data.line.names[a.notify.mid] ?? a.notify.mid}
                          <span>
                            ·{" "}
                            {data.line.lastNotice[a.id] ? fmt(b.lineLast, { time: formatStamp(data.line.lastNotice[a.id]) }) : b.lineNever}
                          </span>
                        </p>
                      )}
                    </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-ink-3">{b.balance}</p>
                      <Money satang={a.balance} className={`text-lg font-semibold ${a.balance < 0 ? "text-danger" : ""}`} />
                    </div>
                  </div>
                  {a.kind === "deposit" && a.archivedAt === null && data.line.ready && data.can.manage && (
                    <BankAutoSwitch
                      id={a.id}
                      label={`${bankShort(a.bankCode, t)} ${a.accountNo} · ${a.accountName}`}
                      on={!!a.notify && a.autoCredit}
                      blocked={a.notify ? undefined : isNoticeSource(a.bankCode) ? b.autoNeedsLine : b.lineUnsupported}
                    />
                  )}
                  {a.balance < 0 && <p className="text-xs text-danger">{b.negative}</p>}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link
                      href={`/banks?account=${a.id}#history`}
                      className="inline-flex h-9 items-center rounded-control border border-line-strong bg-surface px-3 text-sm font-semibold text-brand hover:underline"
                    >
                      {b.viewHistory}
                    </Link>
                  </div>
                  {a.archivedAt === null && (data.can.manage || data.can.adjust) && (
                    <BankAccountTools
                      account={{
                        id: a.id,
                        kind: a.kind,
                        bankCode: a.bankCode,
                        accountNo: a.accountNo,
                        accountName: a.accountName,
                        active: a.active,
                        sort: a.sort,
                        note: a.note,
                        balance: a.balance,
                        notify: a.notify ? { source: a.notify.source, mid: a.notify.mid } : null,
                      }}
                      canManage={data.can.manage}
                      canAdjust={data.can.adjust}
                      line={data.line}
                    />
                  )}
                </Card>
              ))}
            </div>
          )}
        </section>
      ))}

      {data.current && (
        <section id="history" aria-labelledby="banks-history">
          <SectionTitle id="banks-history">
            {fmt(b.history, { account: `${bankShort(data.current.bankCode, t)} ${data.current.accountNo}` })}
          </SectionTitle>
          <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(
              [
                [b.balance, data.current.balance, ""],
                [b.colIn, data.moves.reduce((s, m) => s + Math.max(0, Number(m.amount)), 0), "text-success"],
                [b.colOut, data.moves.reduce((s, m) => s + Math.max(0, -Number(m.amount)), 0), "text-danger"],
              ] as const
            ).map(([label, satang, tone]) => (
              <Card key={label} className="px-4 py-3">
                <p className="text-xs text-ink-3">{label}</p>
                <Money satang={satang} className={`text-lg font-semibold ${tone}`} />
              </Card>
            ))}
          </div>
          <p className="mb-2 text-xs text-ink-3">{b.statementHint}</p>
          <Card className="overflow-x-auto">
            {data.moves.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-ink-3">{b.noMoves}</p>
            ) : (
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-ink-3">
                    <th className="px-4 py-2 font-medium">{b.colTime}</th>
                    <th className="px-4 py-2 font-medium">{b.colKind}</th>
                    <th className="px-4 py-2 font-medium">{b.colRef}</th>
                    <th className="px-4 py-2 text-right font-medium">{b.colIn}</th>
                    <th className="px-4 py-2 text-right font-medium">{b.colOut}</th>
                    <th className="px-4 py-2 text-right font-medium">{b.colBalance}</th>
                    <th className="px-4 py-2 font-medium">{b.colStaff}</th>
                    <th className="px-4 py-2 font-medium">{b.colNote}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.moves.map((m) => (
                    <tr key={m.id} className="align-top">
                      <td className="tnum px-4 py-2 whitespace-nowrap text-ink-2">{formatStamp(Number(m.created_at))}</td>
                      <td className="px-4 py-2 whitespace-nowrap">{b.kinds[m.kind]}</td>
                      <td className="tnum px-4 py-2 text-ink-2">{m.ref ?? "-"}</td>
                      <td className="px-4 py-2 text-right">
                        {Number(m.amount) > 0 ? <Money satang={Number(m.amount)} className="font-semibold text-success" /> : "-"}
                      </td>
                      <td className="px-4 py-2 text-right">
                        {Number(m.amount) < 0 ? <Money satang={-Number(m.amount)} className="font-semibold text-danger" /> : "-"}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <Money satang={Number(m.balance_after)} className={Number(m.balance_after) < 0 ? "text-danger" : ""} />
                      </td>
                      <td className="px-4 py-2">{m.staff ?? "-"}</td>
                      <td className="px-4 py-2 break-words text-ink-2">{m.note ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </section>
      )}
    </div>
  );
}

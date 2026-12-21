import { Suspense } from "react";
import { TransferGameReport } from "@/components/admin/transfer-report";
import { Skeleton } from "@/components/ui/primitives";
import { fmt } from "@/i18n/format";
import { titled } from "@/i18n/rsc";
import { getTransferGameReport } from "@/server/data/transfer-games";

export const generateMetadata = () => titled((t) => fmt(t.admin.content.transferGames.report.title, { game: "Pussy888" }));

/** Reports › Pussy888: its money moves and its play per day (the other game has its own report). */
export default function PussyReportPage({ searchParams }: PageProps<"/[lang]/reports/pussy888">) {
  return (
    <Suspense fallback={<Skeleton className="h-[640px] rounded-card" />}>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}

async function Body({ searchParams }: Pick<PageProps<"/[lang]/reports/pussy888">, "searchParams">) {
  return <TransferGameReport d={await getTransferGameReport("pussy888", await searchParams)} />;
}

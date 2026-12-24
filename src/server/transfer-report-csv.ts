import "server-only";
import { connection } from "next/server";
import { serverI18n } from "@/i18n/server";
import { toCsv } from "@/server/csv";
import { getTransferGameReport } from "@/server/data/transfer-games";
import type { ReportColumn } from "@/server/data/reports";
import { audit } from "@/server/services/audit";
import { employeeFor, getEmployee } from "@/server/session";
import { rangeEnds, rangeFileName } from "@/domain/periods";
import { TRANSFER_REPORT_SLUG } from "@/domain/transfer-games";
import type { TransferProduct } from "@/server/transfer-api";

/** The most rows one CSV holds (newest first); a longer period is exported in parts. */
const EXPORT_ROWS = 20_000;

/**
 * CSV of one game's money moves, as filtered on its report. Needs an employee session with reports.export;
 * every export is written to the audit log.
 */
export async function transferReportCsv(product: TransferProduct, request: Request): Promise<Response> {
  await connection();
  if (!(await getEmployee())) return new Response("Not found", { status: 404 });
  const viewer = await employeeFor("reports.export");
  if (!viewer) return new Response("Forbidden", { status: 403 });
  const d = await getTransferGameReport(product, Object.fromEntries(new URL(request.url).searchParams), EXPORT_ROWS);
  const { t } = await serverI18n();
  const tg = t.admin.content.transferGames;
  const c = tg.col;
  const columns: ReportColumn[] = [
    { key: "at", label: c.time, kind: "datetime" },
    { key: "member", label: c.member, kind: "text" },
    { key: "phone", label: tg.report.phone, kind: "text" },
    { key: "username", label: tg.member.username, kind: "text" },
    { key: "way", label: tg.report.way, kind: "text" },
    { key: "amount", label: c.amount, kind: "baht" },
    { key: "status", label: c.status, kind: "text" },
    { key: "by", label: c.by, kind: "text" },
    { key: "order", label: c.order, kind: "text" },
    { key: "message", label: tg.report.message, kind: "text" },
  ];
  const rows = d.rows.map((m) => ({
    at: m.createdAt,
    member: m.name,
    phone: m.phone,
    username: m.username,
    way: m.amount > 0 ? tg.into : tg.outOf,
    amount: m.amount,
    status: tg.status[m.status],
    by: [m.reason === "member" ? tg.by.member : m.reason === "close" ? tg.by.close : tg.by.staff, m.staff].filter(Boolean).join(" · "),
    order: m.orderId,
    message: m.message,
  }));
  const f = d.filter;
  const slug = TRANSFER_REPORT_SLUG[product];
  await audit(viewer.id, "report.export", slug, { ...rangeEnds(f.range), view: f.view, q: f.search || undefined, rows: rows.length });
  return new Response(toCsv(columns, rows, t.admin.reports.bahtUnit), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}-${f.view}-${rangeFileName(f.range)}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

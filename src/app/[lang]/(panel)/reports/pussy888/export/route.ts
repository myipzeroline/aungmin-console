import { connection } from "next/server";
import { employeeFor, getEmployee } from "@/server/session";
import { transferReportCsv } from "@/server/transfer-report-csv";

/** CSV of Pussy888's money moves, as filtered on its report: staff with reports.export only. */
export async function GET(request: Request) {
  await connection();
  if (!(await getEmployee())) return new Response("Not found", { status: 404 });
  if (!(await employeeFor("reports.export"))) return new Response("Forbidden", { status: 403 });
  return transferReportCsv("pussy888", request);
}

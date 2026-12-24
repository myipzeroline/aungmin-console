import { expect, test, vi } from "vitest";
import { pendingCounts } from "./finance";

const db = vi.hoisted(() => ({ q1: vi.fn() }));
vi.mock("@/server/db", async (original) => ({ ...(await original<typeof import("@/server/db")>()), q1: db.q1 }));

/** Each count's condition, and what the database answers it with. */
const answers: [string, number][] = [
  ["d.status = 'pending'", 2],
  ["bank_notices", 1],
  ["d.status = 'awaiting'", 4],
  ["w.status = 'pending'", 3],
];

test("the menu's deposits are the ones to check and the ones not paid yet together; its withdrawals the ones to pay", async () => {
  db.q1.mockImplementation(async (sql: string) => ({ n: answers.find(([part]) => sql.includes(part))?.[1] ?? 0 }));
  expect(await pendingCounts()).toEqual({ deposits: 7, withdrawals: 3 });
});

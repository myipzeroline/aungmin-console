import { expect, test } from "vitest";
import { slowQueryLine } from "@/server/db";

test("a query slower than the limit is noted with its first 200 characters on one line, never its values", () => {
  const sql = `SELECT d.id, d.amount
               FROM deposits d WHERE d.status = ? AND d.user_id = ?`;
  expect(slowQueryLine(sql, 812.4, 500)).toBe("[db] slow query 812 ms: SELECT d.id, d.amount FROM deposits d WHERE d.status = ? AND d.user_id = ?");
  expect(slowQueryLine(`SELECT ${"x, ".repeat(200)}1`, 900, 500)).toHaveLength("[db] slow query 900 ms: ".length + 200);
});

test("a quick query is not noted, and a limit of 0 turns the notes off", () => {
  expect(slowQueryLine("SELECT 1", 499, 500)).toBeNull();
  expect(slowQueryLine("SELECT 1", 5_000, 0)).toBeNull();
});

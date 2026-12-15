import test from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_URL ??= "postgres://ci:ci@localhost:5432/ci";

test("nothing is deleted unless a valid period is set", async () => {
  const { retentionDays } = await import("./retention");
  for (const bad of [undefined, "", "0", "-5", "abc", "30 days", "1.5", "99999"]) assert.equal(retentionDays(bad), null);
  assert.equal(retentionDays("30"), 30);
});

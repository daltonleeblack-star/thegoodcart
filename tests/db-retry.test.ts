import { test } from "node:test";
import assert from "node:assert/strict";
import { isTransientDbError, isReadOperation, withReadRetry } from "../src/lib/db-retry";

test("recognizes the Neon wake-up errors seen in production", () => {
  assert.equal(isTransientDbError({ code: "P1017", message: "Server has closed the connection." }), true);
  assert.equal(isTransientDbError({ code: "P2024", message: "x" }), true);
  assert.equal(isTransientDbError({ name: "PrismaClientInitializationError", message: "Can't reach database server at `x`" }), true);
  assert.equal(
    isTransientDbError({ message: "Timed out fetching a new connection from the connection pool." }),
    true,
  );
});

test("ignores ordinary errors", () => {
  assert.equal(isTransientDbError({ code: "P2002", message: "Unique constraint failed" }), false);
  assert.equal(isTransientDbError(new Error("boom")), false);
  assert.equal(isTransientDbError(null), false);
  assert.equal(isTransientDbError("Server has closed the connection"), false);
});

test("only reads count as retryable", () => {
  assert.equal(isReadOperation("findMany"), true);
  assert.equal(isReadOperation("findUnique"), true);
  assert.equal(isReadOperation("count"), true);
  assert.equal(isReadOperation("create"), false);
  assert.equal(isReadOperation("update"), false);
  assert.equal(isReadOperation("upsert"), false);
});

test("retries a read once after a transient error", async () => {
  let calls = 0;
  const result = await withReadRetry("findMany", async () => {
    calls++;
    if (calls === 1) throw { code: "P1017", message: "Server has closed the connection." };
    return ["ok"];
  }, 0);
  assert.deepEqual(result, ["ok"]);
  assert.equal(calls, 2);
});

test("gives up after one retry", async () => {
  let calls = 0;
  await assert.rejects(
    withReadRetry("findMany", async () => {
      calls++;
      throw { code: "P1001", message: "Can't reach database server" };
    }, 0),
  );
  assert.equal(calls, 2);
});

test("never retries writes or non-transient errors", async () => {
  let writes = 0;
  await assert.rejects(
    withReadRetry("create", async () => {
      writes++;
      throw { code: "P1017", message: "Server has closed the connection." };
    }, 0),
  );
  assert.equal(writes, 1);

  let reads = 0;
  await assert.rejects(
    withReadRetry("findMany", async () => {
      reads++;
      throw new Error("boom");
    }, 0),
  );
  assert.equal(reads, 1);
});

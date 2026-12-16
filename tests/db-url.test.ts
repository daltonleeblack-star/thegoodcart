import { test } from "node:test";
import assert from "node:assert/strict";
import { withConnectTimeout } from "../src/lib/db-url";

test("adds a connect timeout to a Neon pooled URL", () => {
  const out = withConnectTimeout("postgresql://u:p@ep-x-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&pgbouncer=true")!;
  const u = new URL(out);
  assert.equal(u.searchParams.get("connect_timeout"), "15");
  assert.equal(u.searchParams.get("sslmode"), "require");
  assert.equal(u.searchParams.get("pgbouncer"), "true");
  assert.equal(u.username, "u");
  assert.equal(u.password, "p");
});

test("adds it when the URL has no query string", () => {
  assert.equal(withConnectTimeout("postgres://u:p@localhost:5432/db"), "postgres://u:p@localhost:5432/db?connect_timeout=15");
});

test("keeps a connect timeout that is already set", () => {
  const url = "postgresql://u:p@host/db?connect_timeout=30";
  assert.equal(withConnectTimeout(url), url);
});

test("leaves missing, unparseable and non-Postgres URLs alone", () => {
  assert.equal(withConnectTimeout(undefined), undefined);
  assert.equal(withConnectTimeout(""), "");
  assert.equal(withConnectTimeout("not a url"), "not a url");
  assert.equal(withConnectTimeout("mysql://u:p@host/db"), "mysql://u:p@host/db");
});

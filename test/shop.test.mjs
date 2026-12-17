// Shopping plans under /shop, through a local wrangler dev of src/index.ts
// with a test push key. Needs `npm run build` first, like routes.test.mjs.

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unstable_dev } from "wrangler";

const built = existsSync(new URL("../src/generated/resume.ts", import.meta.url));
const skip = !built && "run npm run build first";
const PUSH = "test-push-key";
const sha = (s) => createHash("sha256").update(s).digest("hex");
const newKey = () => randomBytes(32).toString("base64url");
// The smallest plan atlas could send: one stop, one item.
const MIN = { title: "x", stops: [{ aisle: "Aisle 1", items: [{ id: "i1", name: "Rice" }] }] };
let worker;

before(async () => {
  if (!built) return;
  worker = await unstable_dev("src/index.ts", {
    experimental: { disableExperimentalWarning: true },
    logLevel: "error",
    vars: { TODAY_PUSH_HASH: sha(PUSH) },
    // Its own Durable Object storage, so it never locks the one routes.test.mjs uses.
    persistTo: mkdtempSync(join(tmpdir(), "shop-test-")),
  });
});
after(async () => worker?.stop());

const push = (body, key = PUSH) =>
  worker.fetch("/shop/push", {
    method: "POST",
    headers: { "x-today-key": key, "content-type": "application/json" },
    body: JSON.stringify(body),
  });

test("a pushed plan is served at its own key, and only there", { skip }, async () => {
  const key = newKey();
  const plan = { title: "Fast week groceries", total: 12.5, stops: [{ aisle: "Aisle 17", items: [{ id: "a", name: "Fava beans" }] }] };
  const res = await push({ key, plan });
  assert.equal(res.status, 201);
  const { expires } = await res.json();
  const days = (Date.parse(expires) - Date.now()) / 86400000;
  assert.ok(days > 6.9 && days <= 7, `default life is 7 days, got ${days}`);

  const data = await worker.fetch(`/shop/${key}/data`);
  assert.equal(data.status, 200);
  assert.equal(data.headers.get("cache-control"), "no-store");
  const got = await data.json();
  assert.equal(got.title, "Fast week groceries");
  assert.equal(got.expires, expires);

  const page = await worker.fetch(`/shop/${key}`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Shopping plan/);
  assert.equal(page.headers.get("referrer-policy"), "no-referrer");

  assert.equal((await worker.fetch(`/shop/${newKey()}`)).status, 404);
  assert.equal((await worker.fetch(`/shop/${newKey()}/data`)).status, 404);
});

test("a wrong push key, a bad plan key or a missing plan is refused", { skip }, async () => {
  assert.equal((await push({ key: newKey(), plan: MIN }, "wrong")).status, 404);
  assert.equal((await push({ key: "short", plan: MIN })).status, 400);
  assert.equal((await push({ key: newKey() })).status, 400);
  assert.equal((await worker.fetch("/shop/push")).status, 404);
  assert.equal((await worker.fetch("/shop")).status, 404);
});

test("a plan can be deleted, and expiry is capped at 30 days", { skip }, async () => {
  const key = newKey();
  const far = new Date(Date.now() + 90 * 86400000).toISOString();
  const res = await push({ key, plan: MIN, expires: far });
  const days = (Date.parse((await res.json()).expires) - Date.now()) / 86400000;
  assert.ok(days <= 30.001, `capped, got ${days}`);
  assert.equal((await push({ key, delete: true })).status, 204);
  assert.equal((await worker.fetch(`/shop/${key}/data`)).status, 404);
});

test("a push that is not an object, or whose plan is a list, is refused (#18)", { skip }, async () => {
  assert.equal((await push(null)).status, 400);
  assert.equal((await push([1, 2])).status, 400);
  assert.equal((await push({ key: newKey(), plan: [1, 2] })).status, 400);
});

test("a plan the page cannot draw is refused, not stored (#23)", { skip }, async () => {
  const item = { id: "i1", name: "Rice" };
  const bad = [
    {},
    { title: "no items", stops: [] },
    { stops: "nope" },
    { stops: [null] },
    { stops: [{ aisle: "Aisle 1", items: "nope" }] },
    { stops: [{ aisle: "Aisle 1", items: [null] }] },
    { stops: [{ aisle: "Aisle 1", items: [item] }], online: "nope" },
    { stops: [], online: [null] },
    { stops: [{ aisle: "Aisle 1", items: [item] }], meals: {} },
    { stops: [{ aisle: "Aisle 1", items: [item] }], meals: [{ name: "Soup", how: "simmer" }] },
    { stops: [{ aisle: "Aisle 1", items: [item] }], meals: [{ name: "Soup", uses: "rice" }] },
  ];
  for (const plan of bad) {
    const key = newKey();
    const res = await push({ key, plan });
    assert.equal(res.status, 400, JSON.stringify(plan));
    assert.equal((await worker.fetch(`/shop/${key}/data`)).status, 404, JSON.stringify(plan));
  }
  // An online-only plan, as atlas builds one, still goes through.
  assert.equal((await push({ key: newKey(), plan: { stops: [], online: [item] } })).status, 201);
});

test("a Today snapshot that is not an object is refused (#23)", { skip }, async () => {
  const send = (body) => worker.fetch("/today/push", { method: "POST", headers: { "x-today-key": PUSH }, body });
  for (const body of ["null", "[]", "3", '"x"']) assert.equal((await send(body)).status, 400, body);
});

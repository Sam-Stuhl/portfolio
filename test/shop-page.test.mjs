// The shopping plan page's own script against a stub DOM: what it shows for a
// plan shaped like atlas/shopping/plan.py's, and when the data does not load.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../src/shop/page.html", import.meta.url), "utf8");
const script = html.slice(html.indexOf("<script>") + 8, html.lastIndexOf("</script>"));

function el(extra = {}) {
  const classes = new Set();
  return {
    innerHTML: "", textContent: "", hidden: false, style: {}, dataset: {},
    classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)), contains: (c) => classes.has(c) },
    addEventListener() {}, setAttribute() {}, removeAttribute() {}, querySelector: () => el(),
    ...extra,
  };
}

/** Runs the page with `fetch` answering as given (or failing, given an Error) and `saved` checks on the phone. */
async function load(answer, saved = {}) {
  const els = {};
  const stops = [];
  const document = {
    title: "", body: el(), addEventListener() {},
    getElementById: (id) => (els[id] ??= el()),
    // The page asks for its stop cards after rendering; hand back one per
    // data-stop attribute the render wrote.
    querySelectorAll: (sel) => {
      if (sel !== ".stop[data-stop]") return [];
      if (!stops.length) for (const [, s] of els.app.innerHTML.matchAll(/data-stop="([^"]*)"/g)) stops.push(el({ dataset: { stop: s } }));
      return stops;
    },
  };
  const localStorage = { getItem: () => JSON.stringify(saved), setItem() {} };
  new Function("document", "location", "fetch", "localStorage", script)(
    document, { pathname: "/shop/key" }, async () => { if (answer instanceof Error) throw answer; return answer; }, localStorage);
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { app: els.app, stops };
}

const ok = (plan) => ({ ok: true, status: 200, json: async () => plan });
const text = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("an unpriced item bought more than once shows its quantity, not a dangling 'x' (#16)", async () => {
  const { app } = await load(ok({
    title: "Trip", total: 0.6,
    stops: [{ aisle: "Aisle 1", items: [
      { id: "i1", name: "Lentils", qty: 3, each: null, line: null },
      { id: "i2", name: "Bananas", qty: 3, each: 0.2, line: 0.6 },
    ] }],
  }));
  const shown = text(app.innerHTML);
  assert.match(shown, /Lentils Qty 3 /);
  assert.doesNotMatch(shown, /3 x (?!\$)/);
  assert.match(shown, /Bananas \$0\.60 3 x \$0\.20/);
});

test("a fully checked Online card hides with the rest (#17)", async () => {
  const plan = { title: "Trip", total: 1, stops: [{ aisle: "Aisle 1", items: [{ id: "i1", name: "Rice", line: 1 }] }],
    online: [{ id: "i1001", name: "Saffron", line: 9.99 }] };
  const { app, stops } = await load(ok(plan), { i1001: true });
  assert.match(app.innerHTML, /data-stop="online"/);
  const online = stops.find((s) => s.dataset.stop === "online");
  assert.ok(online.classList.contains("done"), "the Online card is done");
  assert.ok(!stops.find((s) => s.dataset.stop === "0").classList.contains("done"), "Aisle 1 is not");
});

test("a plan that is gone says so; a failed load says to reload (#15)", async () => {
  const gone = await load({ ok: false, status: 404, json: async () => ({}) });
  assert.match(gone.app.innerHTML, /gone or the link is wrong/);

  for (const answer of [{ ok: false, status: 502, json: async () => ({}) }, new TypeError("Failed to fetch")]) {
    const { app } = await load(answer);
    assert.doesNotMatch(app.innerHTML, /gone/);
    assert.match(app.innerHTML, /Couldn't load the plan/);
  }
});

test("a store photo that fails to load becomes the plain no-photo tile (#22)", async () => {
  const listeners = {};
  const app = el({ addEventListener: (type, fn, capture) => { listeners[type + (capture ? ":capture" : "")] = fn; } });
  const document = {
    title: "", body: el(), addEventListener() {},
    getElementById: (id) => (id === "app" ? app : el()),
    querySelectorAll: () => [],
    createElement: (tag) => { const attrs = {}; return { tag, className: "", attrs, setAttribute: (k, v) => { attrs[k] = v; } }; },
  };
  const plan = { title: "Trip", stops: [{ aisle: "Produce", items: [{ id: "i1", name: "Bananas", image: "https://images.cdn.shoprite.com/gone.jpg" }] }] };
  new Function("document", "location", "fetch", "localStorage", script)(
    document, { pathname: "/shop/key" }, async () => ok(plan), { getItem: () => "{}", setItem() {} });
  await new Promise((resolve) => setTimeout(resolve, 0));

  const onError = listeners["error:capture"];
  assert.ok(onError, "the page listens for image errors (they do not bubble, so on capture)");
  let replaced = null;
  const thumb = { replaceWith: (node) => { replaced = node; } };
  onError({ target: { tagName: "IMG", closest: (sel) => (sel === ".thumb" ? thumb : null) } });
  assert.ok(replaced, "the photo button is swapped out");
  assert.equal(replaced.tag, "span");
  assert.equal(replaced.className, "thumb none");
  assert.equal(replaced.attrs["aria-hidden"], "true");

  // An error from anything that is not a thumbnail photo is left alone.
  replaced = null;
  onError({ target: { tagName: "IMG", closest: () => null } });
  onError({ target: { tagName: "SCRIPT", closest: () => thumb } });
  assert.equal(replaced, null);
});

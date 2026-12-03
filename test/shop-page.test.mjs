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

// What the Today page says when its data does not load (#20): only a 404
// means ATLAS has not sent a snapshot; anything else is the phone's
// connection, and a dashboard already on screen stays and says how old it is.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../src/today/page.html", import.meta.url), "utf8");
const script = html.slice(html.indexOf("<script>") + 8, html.lastIndexOf("</script>"));

const NOW = Date.parse("2026-12-17T15:00:00Z"); // 10 am in New York
const snapshot = {
  generated_at: "2026-12-17T14:58:00Z", date: "2026-12-17", tz: "America/New_York",
  day: [], tomorrow: [], due: [], exams: [], needs: [],
};

/** Runs the page; `answers` is what each fetch gets in turn (an Error to fail). Returns the stale banner text after each load. */
async function run(answers) {
  process.env.TZ = "America/New_York";
  class FixedDate extends Date {
    constructor(...args) { if (args.length) super(...args); else super(NOW); }
    static now() { return NOW; }
  }
  const els = {};
  const el = () => ({ innerHTML: "", textContent: "", hidden: false, className: "",
    addEventListener(type, fn) { this.on = fn; }, querySelector() { return el(); } });
  const document = { hidden: false, addEventListener() {}, getElementById: (id) => (els[id] ??= el()) };
  let i = 0;
  const fetch = async () => {
    const a = answers[i++];
    if (a instanceof Error) throw a;
    return a;
  };
  new Function("document", "location", "fetch", "setInterval", "Date", script)(
    document, { pathname: "/today/key" }, fetch, () => 0, FixedDate);
  const banners = [];
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  await settle();
  banners.push(els.stale.innerHTML.replace(/<[^>]+>/g, ""));
  for (let n = 1; n < answers.length; n++) {
    els.refresh.on();
    await settle();
    banners.push(els.stale.innerHTML.replace(/<[^>]+>/g, ""));
  }
  return banners;
}

const ok = { ok: true, status: 200, json: async () => snapshot };
const offline = new TypeError("Failed to fetch");

test("no snapshot yet (404) still says ATLAS has not sent it", async () => {
  const [banner] = await run([{ ok: false, status: 404, json: async () => ({}) }]);
  assert.match(banner, /ATLAS has not sent/);
});

test("losing signal after a load keeps the dashboard and does not blame ATLAS", async () => {
  const [first, second] = await run([ok, offline]);
  assert.equal(first, "");
  assert.doesNotMatch(second, /ATLAS has not sent/);
  assert.match(second, /Couldn't reach samstuhl\.com/);
  assert.match(second, /9:58\sAM/);
});

test("a failed first load, or a server error, is not blamed on ATLAS either", async () => {
  for (const answer of [offline, { ok: false, status: 502, json: async () => ({}) }]) {
    const [banner] = await run([answer]);
    assert.doesNotMatch(banner, /ATLAS has not sent/);
    assert.match(banner, /Couldn't reach samstuhl\.com/);
  }
});

test("a good load after a failure clears the banner", async () => {
  const banners = await run([ok, offline, ok]);
  assert.equal(banners[2], "");
});

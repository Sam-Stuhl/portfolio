// CSS rules the shopping plan page relies on to stay readable on a phone.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../src/shop/page.html", import.meta.url), "utf8");
const css = html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
const rule = (selector) => {
  const m = css.match(new RegExp(`(?:^|\\n)\\s*${selector.replace(/[.*]/g, "\\$&")}\\s*\\{([^}]*)\\}`));
  return m ? m[1] : "";
};

test("a long unbroken product name wraps inside its column, not under the price (#21)", () => {
  assert.match(rule(".name"), /overflow-wrap:\s*anywhere/);
});

// Shopping plans: Sam's in-store plan for one trip, pushed here by ATLAS.
//
// ATLAS's shopping assistant (atlas src/atlas/shopping/) builds a plan: the
// store, every item in walking order with its aisle and price, the total, and,
// when the trip came out of a longer conversation, why each item is on it and
// what meals it feeds. It POSTs the plan to /shop/push with the same push key
// the Today dashboard uses, and the page lives at /shop/<plan key>.
//
// Each plan has its own random 256-bit key, made on the mini. This Worker
// never stores it: a plan is filed under the key's SHA-256, so the storage
// alone cannot rebuild a link. A plan lives 7 days by default (ATLAS sends
// `expires`, capped at 30), and an alarm deletes it after that.

import { DurableObject } from "cloudflare:workers";
import PAGE from "./page.html";

export interface ShopEnv {
  SHOP: DurableObjectNamespace<ShopStore>;
  TODAY_PUSH_HASH: string;
}

const MAX_PLAN = 256 * 1024;
const MAX_PLANS = 200;
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_LIFE_MS = 7 * DAY_MS;
const MAX_LIFE_MS = 30 * DAY_MS;

interface Stored {
  body: string;
  expires: number;
  made: number;
}

export class ShopStore extends DurableObject {
  async read(id: string): Promise<string | null> {
    const plan = await this.ctx.storage.get<Stored>(`plan:${id}`);
    if (!plan) return null;
    if (plan.expires <= Date.now()) {
      await this.ctx.storage.delete(`plan:${id}`);
      return null;
    }
    return plan.body;
  }

  async write(id: string, body: string, expires: number): Promise<void> {
    await this.ctx.storage.put(`plan:${id}`, { body, expires, made: Date.now() } satisfies Stored);
    await this.sweep();
  }

  async remove(id: string): Promise<void> {
    await this.ctx.storage.delete(`plan:${id}`);
  }

  async alarm(): Promise<void> {
    await this.sweep();
  }

  /** Drop expired plans and the oldest beyond MAX_PLANS, then wake for the next expiry. */
  private async sweep(): Promise<void> {
    const now = Date.now();
    const plans = await this.ctx.storage.list<Stored>({ prefix: "plan:" });
    const live: [string, Stored][] = [];
    for (const [key, plan] of plans) {
      if (plan.expires <= now) await this.ctx.storage.delete(key);
      else live.push([key, plan]);
    }
    live.sort((a, b) => b[1].made - a[1].made);
    for (const [key] of live.slice(MAX_PLANS)) await this.ctx.storage.delete(key);
    const next = Math.min(...live.slice(0, MAX_PLANS).map(([, p]) => p.expires));
    if (Number.isFinite(next)) await this.ctx.storage.setAlarm(next);
  }
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compare in time that does not depend on where the strings differ. */
function same(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const PRIVATE: Record<string, string> = {
  "cache-control": "no-store",
  "x-robots-tag": "noindex, nofollow",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "x-content-type-options": "nosniff",
};

const CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "connect-src 'self'",
  "img-src 'self' data: https://images.cdn.shoprite.com https://assets.wakefern.com https://storage.googleapis.com https://i5.walmartimages.com https://target.scene7.com https://m.media-amazon.com",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

const notFound = () =>
  new Response("not found\n", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });

// A plan key: 43 url-safe base64 characters (32 random bytes), nothing else.
const KEY = /^[A-Za-z0-9_-]{32,64}$/;

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Why the page could not draw this plan, or null when it can. The shape is the
 * one atlas/shopping/plan.py's build() makes: a stops list whose stops hold an
 * items list, optional online and meals lists, and at least one item. A plan
 * the page would throw on is refused here, so ATLAS hears about it instead of
 * Sam's phone saying to check his signal (#23).
 */
function unplannable(plan: Record<string, unknown>): string | null {
  if (!Array.isArray(plan.stops)) return "stops is not a list";
  for (const key of ["online", "meals"]) {
    if (plan[key] !== undefined && !Array.isArray(plan[key])) return `${key} is not a list`;
  }
  const items: unknown[] = [];
  for (const stop of plan.stops) {
    if (!isObject(stop) || !Array.isArray(stop.items)) return "a stop has no items list";
    items.push(...stop.items);
  }
  items.push(...((plan.online as unknown[] | undefined) ?? []));
  if (!items.length) return "no items";
  if (!items.every(isObject)) return "an item is not an object";
  for (const meal of (plan.meals as unknown[] | undefined) ?? []) {
    if (!isObject(meal)) return "a meal is not an object";
    for (const key of ["how", "uses"]) {
      if (meal[key] && !Array.isArray(meal[key])) return `a meal's ${key} is not a list`;
    }
  }
  return null;
}

function store(env: ShopEnv) {
  return env.SHOP.get(env.SHOP.idFromName("sam"));
}

/** Everything under /shop. Returns null for any other path. */
export async function shop(request: Request, env: ShopEnv, pathname: string): Promise<Response | null> {
  if (pathname !== "/shop" && !pathname.startsWith("/shop/")) return null;
  const parts = pathname.split("/").filter(Boolean); // ["shop", key, "data"?]

  if (parts.length === 2 && parts[1] === "push") {
    if (request.method !== "POST") return notFound();
    const pushKey = request.headers.get("x-today-key") ?? "";
    if (!same(await sha256(pushKey), env.TODAY_PUSH_HASH)) return notFound();
    const text = await request.text();
    if (text.length > MAX_PLAN) return new Response("too large\n", { status: 413 });
    let body: { key?: unknown; plan?: unknown; expires?: unknown; delete?: unknown };
    try {
      body = JSON.parse(text);
    } catch {
      return new Response("not json\n", { status: 400 });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) return new Response("not an object\n", { status: 400 });
    if (typeof body.key !== "string" || !KEY.test(body.key)) return new Response("bad key\n", { status: 400 });
    const id = await sha256(body.key);
    if (body.delete === true) {
      await store(env).remove(id);
      return new Response(null, { status: 204 });
    }
    if (!body.plan || typeof body.plan !== "object" || Array.isArray(body.plan)) return new Response("no plan\n", { status: 400 });
    const problem = unplannable(body.plan as Record<string, unknown>);
    if (problem) return new Response(`${problem}\n`, { status: 400 });
    const now = Date.now();
    const asked = typeof body.expires === "string" ? Date.parse(body.expires) : NaN;
    const expires = Number.isFinite(asked) ? Math.min(Math.max(asked, now + 60_000), now + MAX_LIFE_MS) : now + DEFAULT_LIFE_MS;
    await store(env).write(id, JSON.stringify({ ...body.plan, expires: new Date(expires).toISOString() }), expires);
    return new Response(JSON.stringify({ expires: new Date(expires).toISOString() }), {
      status: 201,
      headers: { "content-type": "application/json" },
    });
  }

  if (request.method !== "GET" && request.method !== "HEAD") return notFound();
  if (parts.length < 2 || parts.length > 3 || !KEY.test(parts[1])) return notFound();
  const plan = await store(env).read(await sha256(parts[1]));
  if (!plan) return notFound();

  if (parts.length === 3) {
    if (parts[2] !== "data") return notFound();
    return new Response(plan, { headers: { ...PRIVATE, "content-type": "application/json; charset=utf-8" } });
  }

  return new Response(request.method === "HEAD" ? null : PAGE, {
    headers: { ...PRIVATE, "content-type": "text/html; charset=utf-8", "content-security-policy": CSP },
  });
}

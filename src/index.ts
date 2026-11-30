// samstuhl.com
//
// Today this serves the résumé as HTML and the same résumé as a PDF download,
// plus two small pages for ATLAS's Google sign-in (/atlas and /privacy, see
// pages.ts). Both are baked into the bundle at build time, so a request
// touches Cloudflare and nothing else.
//
// The custom domain claims the whole apex, so everything else gets a bare 404.
// That is deliberate: the portfolio site does not exist yet, and a 404 is a
// cleaner "nothing here" than a Cloudflare origin error.

import { HTML_ETAG, PDF_ETAG, RESUME_HTML } from "./generated/resume";
import resumePdf from "../build/assets/resume.pdf";
import favicon from "./favicon.svg";
import faviconPng from "./favicon-32.png";
import appleTouchIcon from "./apple-touch-icon.png";
import { ATLAS_HTML, PRIVACY_HTML } from "./pages";
import { today, type TodayEnv } from "./today/route";
import { shop, type ShopEnv } from "./shop/route";

export { TodayStore } from "./today/route";
export { ShopStore } from "./shop/route";

const PDF_FILENAME = "Samuel-Stuhl-Resume.pdf";
const CACHE = "public, max-age=300, must-revalidate";

// The brand mark, in the three forms browsers actually ask for. Sources and the
// originals carrying their content credentials are in docs/brand/.
const ICONS: Record<string, { body: string | ArrayBuffer; type: string }> = {
  "/favicon.svg": { body: favicon, type: "image/svg+xml; charset=utf-8" },
  "/favicon-32.png": { body: faviconPng, type: "image/png" },
  "/apple-touch-icon.png": { body: appleTouchIcon, type: "image/png" },
};

/** 304 when the client already has this exact build. */
function notModified(request: Request, etag: string): boolean {
  const ifNoneMatch = request.headers.get("if-none-match");
  if (!ifNoneMatch) return false;
  // Compare on the opaque value alone: our tags are weak, and an intermediary
  // may hand back either form.
  const bare = (tag: string) => tag.trim().replace(/^W\//, "");
  return ifNoneMatch.split(",").map(bare).includes(bare(etag));
}

function send(request: Request, body: BodyInit, etag: string, headers: HeadersInit): Response {
  const common = { etag, "cache-control": CACHE, ...Object.fromEntries(new Headers(headers)) };
  if (notModified(request, etag)) {
    return new Response(null, { status: 304, headers: common });
  }
  // A HEAD must carry the same headers as its GET but no body.
  return new Response(request.method === "HEAD" ? null : body, { headers: common });
}

export default {
  async fetch(request: Request, env: TodayEnv & ShopEnv): Promise<Response> {
    const { pathname } = new URL(request.url);

    // Sam's Today dashboard, pushed here by ATLAS (src/today/route.ts). It
    // answers only its own keys and 404s everything else under /today.
    const dashboard = await today(request, env, pathname);
    if (dashboard) return dashboard;

    // Shopping plans, one page per trip, pushed by ATLAS's shopping assistant
    // (src/shop/route.ts). Each answers only its own key.
    const plan = await shop(request, env, pathname);
    if (plan) return plan;

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("method not allowed\n", {
        status: 405,
        headers: { allow: "GET, HEAD", "content-type": "text/plain; charset=utf-8" },
      });
    }

    // A trailing slash on any page goes to the page, not a 404.
    if (["/resume/", "/atlas/", "/privacy/"].includes(pathname)) {
      return Response.redirect(new URL(pathname.slice(0, -1), request.url).toString(), 308);
    }

    if (pathname === "/resume") {
      return send(request, RESUME_HTML, HTML_ETAG, {
        "content-type": "text/html; charset=utf-8",
      });
    }

    // Google's OAuth consent screen needs a homepage and a privacy policy on a
    // domain Sam owns before ATLAS can leave Testing (2026-09-28).
    const pages: Record<string, string> = { "/atlas": ATLAS_HTML, "/privacy": PRIVACY_HTML };
    if (pathname in pages) {
      return new Response(request.method === "HEAD" ? null : pages[pathname], {
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": CACHE },
      });
    }

    const icon = ICONS[pathname];
    if (icon) {
      return new Response(request.method === "HEAD" ? null : icon.body, {
        headers: { "content-type": icon.type, "cache-control": "public, max-age=86400" },
      });
    }

    if (pathname === "/resume.pdf") {
      return send(request, resumePdf, PDF_ETAG, {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="${PDF_FILENAME}"`,
      });
    }

    return new Response("not found\n", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },
} satisfies ExportedHandler<TodayEnv & ShopEnv>;

/**
 * 301 only for URLs that are not the canonical path (slash, /index.html, or
 * any other case of a real route). Canonical pages are not in the matcher, so
 * they stay static files. Other hosts fall through: the legacy domain is
 * untouched.
 */
import { canonicalRedirect } from "./src/lib/canonical-redirect";

/** Same signal as `@vercel/functions` `next()`: keep serving the static file. */
function next(): Response {
  return new Response(null, { headers: { "x-middleware-next": "1" } });
}

export const config = {
  matcher: [
    // Uppercase or a trailing slash, and not a file or an asset hash.
    "/((?!assets/)(?!.*\\.[A-Za-z0-9]+$)(?:.*[A-Z].*|.+/))",
    "/index.html",
    "/index.html/",
    "/:indexHtml([Ii][Nn][Dd][Ee][Xx].[Hh][Tt][Mm][Ll])",
    "/:indexHtml([Ii][Nn][Dd][Ee][Xx].[Hh][Tt][Mm][Ll])/",
  ],
};

export default function middleware(request: Request) {
  const url = new URL(request.url);
  const dest = canonicalRedirect(url.hostname, url.pathname);
  if (!dest) return next();
  const target = new URL(dest);
  target.search = url.search;
  return Response.redirect(target, 301);
}

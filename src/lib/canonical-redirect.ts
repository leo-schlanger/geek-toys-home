/**
 * One hop to the canonical URL on the main host only.
 *
 * www of the main host is included. The legacy host is not: it must keep
 * serving the same paths (Leo, 06/11/2026). A project-wide trailingSlash
 * would redirect it too.
 *
 * Fixed paths come from App.tsx (the test checks). Anything under a dynamic
 * prefix is folded too: the gallery API treats the slug as case-sensitive, so
 * /galeria/Geekpop-night-k-pop is a 200 shell that JS then marks noindex.
 */
import { SITE_URL } from "./seo";

const APEX = new URL(SITE_URL);

export const CANONICAL_HOSTS = new Set([APEX.host, `www.${APEX.host}`]);

/** Extensionless routes, no params. Keep in step with <Route path> in App.tsx. */
export const FIXED_PATHS = ["/", "/termos", "/privacidade", "/galeria", "/links"];

/** `path` in App.tsx up to and including the slash before `:param`. */
export const DYNAMIC_PREFIXES = ["/galeria/"];

const FIXED = new Set(FIXED_PATHS);

function known(path: string): boolean {
  if (FIXED.has(path)) return true;
  return DYNAMIC_PREFIXES.some((prefix) => path.startsWith(prefix) && path.length > prefix.length && !path.slice(prefix.length).includes("/"));
}

/**
 * Absolute canonical URL, or null when this request must be served as-is
 * (already canonical, another host, or a file).
 */
export function canonicalRedirect(host: string, pathname: string): string | null {
  if (!CANONICAL_HOSTS.has(host.toLowerCase())) return null;
  if (pathname.startsWith("/assets/")) return null;

  let path = pathname;
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);

  if (/^\/index\.html$/i.test(path)) path = "/";
  else if (/\.[a-z0-9]+$/i.test(path)) return null;

  const folded = path.toLowerCase();
  if (known(folded) && path !== folded) path = folded;

  if (path === pathname) return null;
  return `${SITE_URL}${path}`;
}

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CANONICAL_HOSTS,
  DYNAMIC_PREFIXES,
  FIXED_PATHS,
  canonicalRedirect,
} from "./canonical-redirect";

const APEX = "https://geekpoptoys.com.br";
const HOSTS = [...CANONICAL_HOSTS];
const LEGACY = ["geeketoys.com.br", "www.geeketoys.com.br", "geek-toys-home.vercel.app"];

function routesInApp(): string[] {
  const src = readFileSync(join(process.cwd(), "src/App.tsx"), "utf8");
  return [...src.matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1]);
}

/** Every spelling of the letters; punctuation stays put. */
function caseVariants(path: string): string[] {
  const chars = [...path];
  const letters = chars.flatMap((c, i) => (/[a-z]/i.test(c) ? [i] : []));
  const out: string[] = [];
  const total = 1 << letters.length;
  for (let mask = 0; mask < total; mask++) {
    const next = chars.slice();
    letters.forEach((i, bit) => {
      next[i] = mask & (1 << bit) ? chars[i].toUpperCase() : chars[i].toLowerCase();
    });
    out.push(next.join(""));
  }
  return out;
}

describe("canonical redirect (family: every fixed route × case × slash × host)", () => {
  const appPaths = routesInApp();

  it("FIXED_PATHS is every App route that has no param", () => {
    expect(new Set(FIXED_PATHS)).toEqual(new Set(appPaths.filter((p) => !p.includes(":") && p !== "*")));
  });

  it("DYNAMIC_PREFIXES covers every param route", () => {
    for (const p of appPaths.filter((path) => path.includes(":"))) {
      const prefix = p.slice(0, p.indexOf(":") );
      expect(DYNAMIC_PREFIXES).toContain(prefix);
    }
  });

  it.each(FIXED_PATHS)("%s: only the exact path is served; every other spelling 301s", (route) => {
    for (const variant of caseVariants(route)) {
      const paths = route === "/" ? [variant] : [variant, `${variant}/`];
      for (const path of paths) {
        for (const host of HOSTS) {
          const dest = canonicalRedirect(host, path);
          if (path === route) expect(dest, host).toBeNull();
          else expect(dest, `${host} ${path}`).toBe(`${APEX}${route}`);
        }
        for (const host of LEGACY) expect(canonicalRedirect(host, path), host).toBeNull();
      }
    }
  });

  it("gallery slugs fold case and slash; a missing page is not invented", () => {
    for (const slug of ["noite", "ab"]) {
      for (const variant of caseVariants(`/galeria/${slug}`)) {
        const canonical = `${APEX}/galeria/${slug}`;
        for (const path of [variant, `${variant}/`]) {
          for (const host of HOSTS) {
            const dest = canonicalRedirect(host, path);
            if (path === `/galeria/${slug}`) expect(dest).toBeNull();
            else expect(dest).toBe(canonical);
          }
          for (const host of LEGACY) expect(canonicalRedirect(host, path)).toBeNull();
        }
      }
    }
    expect(canonicalRedirect("geekpoptoys.com.br", "/galeria/Geekpop-night-k-pop")).toBe(
      `${APEX}/galeria/geekpop-night-k-pop`,
    );
    expect(canonicalRedirect("geekpoptoys.com.br", "/contato")).toBeNull();
    expect(canonicalRedirect("geekpoptoys.com.br", "/Contato")).toBeNull();
    expect(canonicalRedirect("geekpoptoys.com.br", "/contato/")).toBe(`${APEX}/contato`);
  });

  it("index.html is the home; files and asset hashes are not redirected", () => {
    for (const path of ["/index.html", "/index.html/", "/INDEX.HTML", "/Index.html", "/INDEX.HTML/"]) {
      expect(canonicalRedirect("geekpoptoys.com.br", path)).toBe(`${APEX}/`);
      expect(canonicalRedirect("www.geeketoys.com.br", path)).toBeNull();
    }
    for (const path of ["/assets/index-Bf0DLhpo.js", "/logo.jpg", "/favicon.ico", "/boot.js", "/sitemap.xml"]) {
      expect(canonicalRedirect("geekpoptoys.com.br", path)).toBeNull();
    }
  });
});

describe("middleware matcher skips canonical pages and files", () => {
  const src = readFileSync(join(process.cwd(), "middleware.ts"), "utf8");
  const start = src.indexOf("matcher: [");
  const block = src.slice(start, src.indexOf("],", start));
  const patterns = [...block.matchAll(/"((?:\\.|[^"\\])*)"/g)].map((m) => JSON.parse(`"${m[1]}"`));

  function runs(pathname: string): boolean {
    return patterns.some((pattern) => {
      if (pattern === "/index.html" || pattern === "/index.html/") return pathname === pattern;
      if (pattern.includes("[Ii]")) return /^\/index\.html\/?$/i.test(pathname);
      const re = new RegExp(`^${pattern}$`);
      return re.test(pathname);
    });
  }

  it("the matcher is the host-agnostic pattern, not a catch-all", () => {
    expect(patterns.some((p) => p.includes("(?!assets/)"))).toBe(true);
    expect(patterns.some((p) => p.includes("[A-Z]"))).toBe(true);
    for (const path of ["/", "/termos", "/privacidade", "/galeria", "/links", "/galeria/geekpop-night-k-pop"]) {
      expect(runs(path), path).toBe(false);
    }
    for (const path of [
      "/Termos",
      "/termos/",
      "/GALERIA",
      "/galeria/",
      "/galeria/Geekpop-night-k-pop",
      "/index.html",
      "/INDEX.HTML",
      "/index.html/",
    ]) {
      expect(runs(path), path).toBe(true);
    }
    for (const path of ["/assets/index-Bf0DLhpo.js", "/logo.jpg", "/favicon.ico", "/boot.js", "/sitemap.xml"]) {
      expect(runs(path), path).toBe(false);
    }
  });
});

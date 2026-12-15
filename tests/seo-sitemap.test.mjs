import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(rootDir, "public");
const outDir = path.join(rootDir, "out");

function walkHtml(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkHtml(full));
    else if (entry.name.endsWith(".html")) results.push(full);
  }
  return results;
}

describe("Sitemap, Robots & Canonical SEO Hygiene", () => {
  it("public/sitemap.xml is well-formed XML with unique trailing-slash HTTPS URLs", () => {
    const xml = fs.readFileSync(path.join(publicDir, "sitemap.xml"), "utf8");
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
    assert.ok(xml.trimEnd().endsWith("</urlset>"), "sitemap.xml must close <urlset>");
    assert.ok(!xml.includes("<image:title>"), "deprecated <image:title> must not be present");

    const urlOpen = [...xml.matchAll(/<url>/g)].length;
    const urlClose = [...xml.matchAll(/<\/url>/g)].length;
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(urlOpen, locs.length, "mismatched <url> open tags");
    assert.equal(urlClose, locs.length, "mismatched </url> close tags");
    assert.ok(locs.length >= 76, `expected at least 76 sitemap URLs, got ${locs.length}`);
    assert.equal(new Set(locs).size, locs.length, "sitemap.xml contains duplicate <loc> URLs");

    for (const loc of locs) {
      assert.ok(loc.startsWith("https://ritualdev.in/"), `unexpected scheme/host: ${loc}`);
      assert.ok(loc.endsWith("/"), `missing trailing slash: ${loc}`);
    }

    const lastmods = [...xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
    assert.equal(lastmods.length, locs.length);
    for (const mod of lastmods) {
      assert.match(mod, /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?Z)?$/);
    }
  });

  it("public/robots.txt declares valid rules and the HTTPS sitemap", () => {
    const robots = fs.readFileSync(path.join(publicDir, "robots.txt"), "utf8");
    assert.ok(robots.includes("Sitemap: https://ritualdev.in/sitemap.xml"));
    assert.ok(!robots.includes("Content-Signal:"));
  });

  it("every indexable built out/ page has a self canonical and appears in sitemap.xml", (t) => {
    if (!fs.existsSync(outDir)) {
      t.skip("out/ directory not built yet");
      return;
    }

    const xml = fs.readFileSync(path.join(outDir, "sitemap.xml"), "utf8");
    assert.ok(!xml.includes("\r\n"), "built out/sitemap.xml must use LF line endings");
    const smLocs = new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));

    for (const file of walkHtml(outDir)) {
      const rel = path.relative(outDir, file).replace(/\\/g, "/");
      if (rel === "404.html" || rel.startsWith("404/") || rel.startsWith("_not-found/")) {
        continue;
      }

      const route = rel === "index.html" ? "/" : `/${rel.replace(/index\.html$/, "")}`;
      const fullUrl = `https://ritualdev.in${route}`;
      const html = fs.readFileSync(file, "utf8");

      const robotsMatch = html.match(/<meta[^>]+name=["']robots["'][^>]*content=["']([^"']+)["']/i);
      const isNoindex = robotsMatch && /noindex/i.test(robotsMatch[1]);
      const canonicalMatch = html.match(
        /<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']|<link[^>]+href=["']([^"']+)["'][^>]*rel=["']canonical["']/i,
      );
      const canonical = canonicalMatch ? canonicalMatch[1] || canonicalMatch[2] : null;

      assert.ok(canonical, `Missing <link rel="canonical"> on ${route}`);

      if (isNoindex) {
        assert.ok(!smLocs.has(fullUrl), `noindex route ${fullUrl} must not be in sitemap.xml`);
      } else {
        assert.equal(canonical, fullUrl, `Canonical mismatch on ${route}: got ${canonical}`);
        assert.ok(smLocs.has(fullUrl), `Indexable route ${fullUrl} is missing from sitemap.xml`);
      }
    }
  });
});

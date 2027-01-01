#!/usr/bin/env node
/**
 * Submits all canonical URLs from public/sitemap.xml (plus /llms.txt) to IndexNow.
 * Usage: node scripts/submit-indexnow.mjs [--dry-run]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const HOST = "ritualdev.in";
const KEY = "9c4d7a1e8b304f2a9e51d8c730a2b614";
const DRY_RUN = process.argv.includes("--dry-run");
const ENDPOINTS = ["https://api.indexnow.org/indexnow", "https://www.bing.com/indexnow"];

const keyPath = path.join(root, "public", `${KEY}.txt`);
if (!fs.existsSync(keyPath)) {
  console.error(`Missing IndexNow key file at ${keyPath}`);
  process.exit(1);
}

const sitemapPath = path.join(root, "public", "sitemap.xml");
if (!fs.existsSync(sitemapPath)) {
  console.error(`Missing sitemap at ${sitemapPath} — run npm run build first.`);
  process.exit(1);
}

const xml = fs.readFileSync(sitemapPath, "utf8");
const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
const urlList = [...new Set([...locs, `https://${HOST}/llms.txt`, `https://${HOST}/llms-full.txt`])];

const payload = {
  host: HOST,
  key: KEY,
  keyLocation: `https://${HOST}/${KEY}.txt`,
  urlList,
};

if (DRY_RUN) {
  console.log(`[indexnow] Dry run (${urlList.length} URLs):`, JSON.stringify(payload, null, 2));
  process.exit(0);
}

let anyOk = false;
for (const endpoint of ENDPOINTS) {
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
    const text = await res.text();
    console.log(`[indexnow] ${endpoint} -> HTTP ${res.status} (${urlList.length} URLs)`, text || "OK");
    if (res.ok) anyOk = true;
  } catch (err) {
    console.warn(`[indexnow] ${endpoint} warning:`, err.message);
  }
}

if (!anyOk) {
  process.exit(1);
}

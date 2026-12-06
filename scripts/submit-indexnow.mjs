import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const KEY = "9c4d7a1e8b304f2a9e51d8c730a2b614";

const urlList = [
  "https://ritualdev.in/",
  "https://ritualdev.in/agentshield/",
  "https://ritualdev.in/dbshield/",
  "https://ritualdev.in/skillprism/",
  "https://ritualdev.in/promptshield/",
  "https://ritualdev.in/fineprint/",
  "https://ritualdev.in/mcp-builder/",
  "https://ritualdev.in/devshelf/",
  "https://ritualdev.in/devshelf/poly/",
  "https://ritualdev.in/devshelf/awesome-ai-agent-security/",
];

const keyPath = path.join(root, "public", `${KEY}.txt`);
if (!fs.existsSync(keyPath)) {
  console.error(`Missing IndexNow key file at ${keyPath}`);
  process.exit(1);
}

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({
    host: "ritualdev.in",
    key: KEY,
    keyLocation: `https://ritualdev.in/${KEY}.txt`,
    urlList,
  }),
});

console.log(`IndexNow status: ${res.status} ${res.statusText}`);
if (!res.ok) {
  console.error(await res.text());
  process.exit(1);
}

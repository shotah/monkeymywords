/**
 * Print the D1 database UUID from `.cloudflare/d1-database-id`.
 * Run `scripts/ensure-local-d1-id.mjs` first if the file may be missing.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const idPath = path.join(root, ".cloudflare", "d1-database-id");

if (!fs.existsSync(idPath)) {
  console.error("Missing .cloudflare/d1-database-id — run node scripts/ensure-local-d1-id.mjs");
  process.exit(1);
}

process.stdout.write(fs.readFileSync(idPath, "utf8").trim());

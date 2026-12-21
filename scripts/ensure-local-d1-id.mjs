/**
 * Persist a version-4 D1 database UUID for local `cf d1` commands.
 *
 * `cf d1 migrations apply` only accepts RFC 4122 version-4 UUIDs that appear in
 * the evaluated worker config (see `cloudflare.config.ts` reading this file) —
 * not Miniflare SQLite filenames.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const idPath = path.join(root, ".cloudflare", "d1-database-id");

fs.mkdirSync(path.dirname(idPath), { recursive: true });

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let id = fs.existsSync(idPath) ? fs.readFileSync(idPath, "utf8").trim() : "";

if (!UUID_V4.test(id)) {
  id = crypto.randomUUID();
  fs.writeFileSync(idPath, `${id}\n`, "utf8");
}

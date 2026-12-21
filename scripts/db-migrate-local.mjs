import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const d1Dir = path.join(root, ".cloudflare", "state", "v3", "d1", "miniflare-D1DatabaseObject");
const sqliteMarker = path.join(root, ".cloudflare", "d1-sqlite-basename");

function snapshotMtimes() {
  const map = new Map();
  if (!fs.existsSync(d1Dir)) return map;
  for (const file of fs.readdirSync(d1Dir)) {
    if (!file.endsWith(".sqlite") || file === "metadata.sqlite") continue;
    map.set(file, fs.statSync(path.join(d1Dir, file)).mtimeMs);
  }
  return map;
}

function detectSqliteBasename(before) {
  if (!fs.existsSync(d1Dir)) return null;
  let best = null;
  let bestMtime = 0;
  for (const file of fs.readdirSync(d1Dir)) {
    if (!file.endsWith(".sqlite") || file === "metadata.sqlite") continue;
    const mtime = fs.statSync(path.join(d1Dir, file)).mtimeMs;
    const prev = before.get(file) ?? 0;
    if (mtime <= prev) continue;
    const full = path.join(d1Dir, file);
    try {
      const db = new Database(full, { readonly: true });
      db.prepare("SELECT 1 FROM d1_migrations LIMIT 1").get();
      db.close();
      if (mtime > bestMtime) {
        bestMtime = mtime;
        best = file;
      }
    } catch {
      /* ignore */
    }
  }
  return best;
}

execSync("node scripts/ensure-local-d1-id.mjs", { cwd: root, stdio: "pipe" });
const id = execSync("node scripts/resolve-local-d1-id.mjs", {
  cwd: root,
  encoding: "utf8",
}).trim();

const before = snapshotMtimes();
execSync(`npx cf d1 migrations apply ${id} --local`, {
  cwd: root,
  stdio: "inherit",
});

let basename = detectSqliteBasename(before);
if (!basename && fs.existsSync(sqliteMarker)) {
  basename = fs.readFileSync(sqliteMarker, "utf8").trim();
}
if (!basename) {
  for (const file of fs.existsSync(d1Dir) ? fs.readdirSync(d1Dir) : []) {
    if (!file.endsWith(".sqlite") || file === "metadata.sqlite") continue;
    try {
      const db = new Database(path.join(d1Dir, file), { readonly: true });
      db.prepare("SELECT 1 FROM d1_migrations LIMIT 1").get();
      db.close();
      basename = file;
      break;
    } catch {
      /* skip */
    }
  }
}
if (basename) {
  fs.mkdirSync(path.dirname(sqliteMarker), { recursive: true });
  fs.writeFileSync(sqliteMarker, `${basename}\n`, "utf8");
}

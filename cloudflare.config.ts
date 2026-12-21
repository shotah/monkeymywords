import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bindings, defineConfig, defineWorker } from "cf/config";

function readLocalD1Id(): string | undefined {
  try {
    const idFile = path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      ".cloudflare",
      "d1-database-id",
    );
    const id = fs.readFileSync(idFile, "utf8").trim();
    return id.length > 0 ? id : undefined;
  } catch {
    return undefined;
  }
}

const localD1Id = readLocalD1Id();

/** Remote D1 UUID from CI or local automation (never commit production IDs). */
const remoteD1Id = process.env.CLOUDFLARE_D1_DATABASE_ID?.trim();
const d1Id = localD1Id ?? (remoteD1Id && remoteD1Id.length > 0 ? remoteD1Id : undefined);

export default defineConfig({
  worker: defineWorker({
    name: "monkeymywords",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-21",
    compatibilityFlags: ["nodejs_compat"],
    domains: ["monkeymywords.bldhosting.com"],
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      AVATARS: bindings.r2({ name: "monkeymywords-avatars" }),
      DB: bindings.d1({
        ...(d1Id ? { id: d1Id } : {}),
        name: "monkeymywords-db",
      }),
      BETTER_AUTH_SECRET: bindings.secret(),
      BETTER_AUTH_URL: bindings.secret(),
    },
  }),
});

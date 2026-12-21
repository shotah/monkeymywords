import { readFileSync, readdirSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const REPO_ROOT = join(import.meta.dirname, "..");

const WALK_ROOTS = ["app", "lib", "scripts"] as const;

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".mts"]);

/** Raw D1 `.prepare(` is only allowed in remote HTTP transport for Drizzle remote seed. */
const PREPARE_ALLOWLIST = new Set(["scripts/lib/remote-d1.ts"]);

function listSourceFiles(): string[] {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (SOURCE_EXTENSIONS.has(extname(entry.name))) {
        files.push(full);
      }
    }
  };
  for (const root of WALK_ROOTS) {
    walk(join(REPO_ROOT, root));
  }
  return files.sort();
}

function relPath(abs: string): string {
  return relative(REPO_ROOT, abs).replace(/\\/g, "/");
}

const sourceFiles = listSourceFiles();

describe("D1 query source contract", () => {
  it("discovers app/, lib/, and scripts/ TypeScript sources", () => {
    expect(sourceFiles.length).toBeGreaterThan(10);
    expect(sourceFiles.map(relPath)).toContain("lib/db.ts");
    expect(sourceFiles.map(relPath)).toContain("lib/db/schema.ts");
  });

  it("does not use raw D1 .prepare( outside the remote transport shim", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles) {
      const route = relPath(file);
      if (PREPARE_ALLOWLIST.has(route)) continue;
      const source = readFileSync(file, "utf8");
      if (source.includes(".prepare(")) {
        offenders.push(route);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("does not call env.DB.prepare in app/lib/seed sources", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles) {
      const source = readFileSync(file, "utf8");
      if (source.includes("env.DB.prepare")) {
        offenders.push(relPath(file));
      }
    }
    expect(offenders).toEqual([]);
  });
});

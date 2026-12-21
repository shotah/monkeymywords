import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const REPO_ROOT = join(import.meta.dirname, "..");
const APP_ROOT = join(REPO_ROOT, "app");
const CHANGE_PASSWORD_PAGE = "app/account/change-password/page.tsx";
const PAGE_GATES = [
  "requirePageSession",
  "requirePageRole",
  "requirePageMustChangePassword",
  "redirectIfSignedIn",
] as const;

function listPageFiles(): string[] {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name === "page.tsx") {
        files.push(full);
      }
    }
  };
  walk(APP_ROOT);
  return files.sort();
}

function relPath(abs: string): string {
  return relative(REPO_ROOT, abs).replace(/\\/g, "/");
}

function readRepoFile(rel: string): string {
  return readFileSync(join(REPO_ROOT, rel), "utf8");
}

const pageFiles = listPageFiles();

describe("must-change password page source contract", () => {
  it("app/not-found.tsx redirects signed-in must-change users", () => {
    const source = readRepoFile("app/not-found.tsx");
    expect(source).toContain("redirectIfMustChangePassword");
  });

  it("root layout mounts the must-change client lock", () => {
    const source = readRepoFile("app/layout.tsx");
    expect(source).toContain("MustChangePasswordLock");
    expect(source).toContain("mustChangePassword");
  });

  it("AppShell does not send must-change users to /", () => {
    const source = readRepoFile("components/AppShell.tsx");
    expect(source).toContain("ACCOUNT_CHANGE_PASSWORD_PATH");
    expect(source).toMatch(/session\?\.mustChangePassword \? ACCOUNT_CHANGE_PASSWORD_PATH : "\/"/);
    expect(source).toContain("href={homeHref}");
    expect(source).not.toMatch(/href=["']\/["']/);
  });

  it("discovers every app page", () => {
    const paths = pageFiles.map(relPath);
    expect(paths).toContain(CHANGE_PASSWORD_PAGE);
    expect(paths.length).toBeGreaterThanOrEqual(9);
  });

  it.each(
    pageFiles
      .map((file) => relPath(file))
      .filter((pagePath) => pagePath !== CHANGE_PASSWORD_PAGE)
      .map((pagePath) => ({ pagePath })),
  )("$pagePath uses an existing page-auth gate", ({ pagePath }) => {
    const source = readRepoFile(pagePath);
    expect(PAGE_GATES.some((gate) => source.includes(gate))).toBe(true);
  });

  it("change-password page uses requirePageMustChangePassword", () => {
    const source = readRepoFile(CHANGE_PASSWORD_PAGE);
    expect(source).toContain("requirePageMustChangePassword");
  });
});

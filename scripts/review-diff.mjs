#!/usr/bin/env node
/**
 * Print every working-tree diff for agent review.
 * Includes staged, unstaged, and untracked text files.
 * Never prints secret files such as `.dev.vars`.
 *
 * Usage:
 *   node scripts/review-diff.mjs
 *   node scripts/review-diff.mjs -- app components
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const SECRET_NAMES = new Set([".dev.vars", ".dev.vars.local"]);
const SKIP_PREFIXES = [".cloudflare/", "node_modules/", ".next/", ".vinext/"];
const MAX_UNTRACKED_BYTES = 200_000;

const pathFilters = process.argv.slice(2).filter((arg) => arg !== "--");

function git(args) {
  const result = spawnSync("git", args, {
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || "").trim();
    throw new Error(detail || `git ${args.join(" ")} failed`);
  }
  return result.stdout;
}

function isSecret(filePath) {
  const base = path.basename(filePath);
  return SECRET_NAMES.has(base) || base.startsWith(".dev.vars");
}

function isSkipped(filePath) {
  return SKIP_PREFIXES.some(
    (prefix) => filePath === prefix.slice(0, -1) || filePath.startsWith(prefix),
  );
}

function matchesFilter(filePath) {
  if (pathFilters.length === 0) return true;
  return pathFilters.some((filter) => {
    const normalized = filter.endsWith("/") ? filter.slice(0, -1) : filter;
    return filePath === normalized || filePath.startsWith(`${normalized}/`);
  });
}

function section(title, body) {
  const text = body.trimEnd();
  process.stdout.write(`\n## ${title}\n\n`);
  process.stdout.write(text ? `${text}\n` : "(none)\n");
}

function redactDiff(diffText) {
  if (!diffText.trim()) return "";
  const chunks = diffText.split(/(?=^diff --git )/m);
  return chunks
    .map((chunk) => {
      const match = chunk.match(/^diff --git a\/(.+?) b\/(.+)$/m);
      const filePath = match?.[2] ?? match?.[1];
      if (filePath && isSecret(filePath)) {
        return `diff --git a/${filePath} b/${filePath}\n[redacted secret file]\n`;
      }
      return chunk;
    })
    .join("");
}

function listLines(text) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

const status = git(["status", "--short", "--untracked-files=all"])
  .split("\n")
  .filter((line) => {
    const filePath = line.slice(3).trim();
    return filePath && matchesFilter(filePath) && !isSkipped(filePath);
  })
  .join("\n");
const stagedNames = listLines(git(["diff", "--cached", "--name-only"]));
const unstagedNames = listLines(git(["diff", "--name-only"]));
const untrackedNames = listLines(git(["ls-files", "--others", "--exclude-standard"]));

const visible = (files) => files.filter((file) => matchesFilter(file) && !isSkipped(file));

process.stdout.write("# Review diff dump\n");
section("Status", status);
section("Staged files", visible(stagedNames).join("\n"));
section("Unstaged files", visible(unstagedNames).join("\n"));
section("Untracked files", visible(untrackedNames).join("\n"));

const stagedDiff = redactDiff(git(["diff", "--cached", "--", ...pathFilters]));
const unstagedDiff = redactDiff(git(["diff", "--", ...pathFilters]));
section("Staged diff", stagedDiff);
section("Unstaged diff", unstagedDiff);

const untrackedChunks = [];
for (const file of visible(untrackedNames)) {
  if (isSecret(file)) {
    untrackedChunks.push(`diff --git a/${file} b/${file}\n[redacted secret file]\n`);
    continue;
  }
  if (!existsSync(file)) continue;
  const stats = statSync(file);
  if (!stats.isFile()) continue;
  if (stats.size > MAX_UNTRACKED_BYTES) {
    untrackedChunks.push(
      `diff --git a/${file} b/${file}\n[skipped large untracked file: ${stats.size} bytes]\n`,
    );
    continue;
  }
  if (readFileSync(file).includes(0)) {
    untrackedChunks.push(`diff --git a/${file} b/${file}\n[skipped binary untracked file]\n`);
    continue;
  }
  const result = spawnSync("git", ["diff", "--no-index", "--", "/dev/null", file], {
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0 && result.status !== 1) {
    throw new Error(
      (result.stderr || result.stdout || `git diff --no-index ${file} failed`).trim(),
    );
  }
  untrackedChunks.push(result.stdout || "");
}
section("Untracked diff", untrackedChunks.join("\n"));

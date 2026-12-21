/**
 * Print a high-entropy Better Auth secret (32 random bytes, base64).
 * Equivalent to `openssl rand -base64 32`. Does not write files.
 */
import { randomBytes } from "node:crypto";

process.stdout.write(`${randomBytes(32).toString("base64")}\n`);

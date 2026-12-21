/**
 * Local-only Playwright screenshot runner for the catalog in screenshot-catalog.ts.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { LOCALE_COOKIE } from "../lib/locale";
import { THEME_COOKIE, THEME_STORAGE_KEY } from "../lib/theme";
import { ANIMALS_DECK } from "../lib/vocab";
import { LOCAL_DEMO_ACCOUNTS } from "./lib/local-demo-accounts";
import { parseDevVarsFile, requireAuthSeedFromRecord, type SeedAdmin } from "./lib/seed-config";
import {
  DEFAULT_SCREENSHOT_OUT_DIR,
  DEFAULT_SCREENSHOT_VIEWPORT,
  SCREENSHOT_LOCALES,
  SCREENSHOT_SHOTS,
  resolveScreenshotBaseUrl,
  screenshotFileName,
  type ScreenshotLocale,
  type ScreenshotRole,
  type ScreenshotShot,
} from "./lib/screenshot-catalog";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const ROLE_CAPTURE_ORDER: readonly ScreenshotRole[] = ["public", "admin", "teacher", "student"];

const HEALTH_POLL_MS = 1_000;
const HEALTH_TIMEOUT_MS = 90_000;
const LOADING_GONE_TIMEOUT_MS = 45_000;
const DEV_SERVER_LOG_TAIL_CHARS = 12_000;
/** Gap between measured site header bottom and scroll target (README / gh-pages). */
const SCROLL_TO_SELECTOR_HEADER_GAP_PX = 8;

type DevServerLog = {
  append(text: string): void;
  tail(): string;
};

type ManagedDevServer = {
  pid: number;
  exitCode: number | null;
  killed: boolean;
  once: (event: "exit", listener: () => void) => void;
  stdout: { on(event: "data", listener: (chunk: Buffer) => void): void } | null;
  stderr: { on(event: "data", listener: (chunk: Buffer) => void): void } | null;
};

function createDevServerLog(): DevServerLog {
  let buffer = "";
  return {
    append(text) {
      buffer += text;
      if (buffer.length > DEV_SERVER_LOG_TAIL_CHARS) {
        buffer = buffer.slice(-DEV_SERVER_LOG_TAIL_CHARS);
      }
    },
    tail: () => buffer,
  };
}

function killProcessGroup(pid: number, signal: NodeJS.Signals): void {
  if (process.platform === "win32") {
    try {
      process.kill(pid, signal);
    } catch {
      // process already gone
    }
    return;
  }
  try {
    process.kill(-pid, signal);
  } catch {
    try {
      process.kill(pid, signal);
    } catch {
      // process already gone
    }
  }
}

type RoleCredentials = {
  email: string;
  password: string;
};

function loadDevVars(): SeedAdmin {
  const devVarsPath = path.join(root, ".dev.vars");
  if (!fs.existsSync(devVarsPath)) {
    throw new Error(
      "Missing .dev.vars; copy .dev.vars.example to .dev.vars and set required keys.",
    );
  }
  const text = fs.readFileSync(devVarsPath, "utf8");
  return requireAuthSeedFromRecord(parseDevVarsFile(text), ".dev.vars").seedAdmin;
}

function credentialsForRole(role: ScreenshotRole, seedAdmin: SeedAdmin): RoleCredentials | null {
  if (role === "public") return null;
  if (role === "admin") {
    return { email: seedAdmin.email, password: seedAdmin.password };
  }
  if (role === "teacher") {
    return {
      email: LOCAL_DEMO_ACCOUNTS.teacher.email,
      password: LOCAL_DEMO_ACCOUNTS.teacher.password,
    };
  }
  return {
    email: LOCAL_DEMO_ACCOUNTS.student.email,
    password: LOCAL_DEMO_ACCOUNTS.student.password,
  };
}

async function checkHealth(baseUrl: string): Promise<boolean> {
  try {
    const response = await fetch(`${baseUrl}/api/health`);
    if (!response.ok) return false;
    const body = (await response.json()) as { ok?: boolean };
    return body.ok === true;
  } catch {
    return false;
  }
}

function formatHealthTimeoutError(
  baseUrl: string,
  timeoutMs: number,
  serverLog: DevServerLog | undefined,
): string {
  let message = `Timed out after ${timeoutMs}ms waiting for ${baseUrl}/api/health`;
  const tail = serverLog?.tail().trim();
  if (tail) {
    message += `\n\n--- dev server log (tail) ---\n${tail}`;
  }
  return message;
}

async function waitForHealth(
  baseUrl: string,
  timeoutMs: number,
  serverLog?: DevServerLog,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await checkHealth(baseUrl)) return;
    await new Promise((resolve) => setTimeout(resolve, HEALTH_POLL_MS));
  }
  throw new Error(formatHealthTimeoutError(baseUrl, timeoutMs, serverLog));
}

function attachDevServerLogging(child: ManagedDevServer, serverLog: DevServerLog): void {
  const append = (chunk: Uint8Array) => serverLog.append(new TextDecoder().decode(chunk));
  child.stdout?.on("data", append);
  child.stderr?.on("data", append);
}

function startDevServer(): ManagedDevServer {
  const child = spawn("npm", ["run", "dev"], {
    cwd: root,
    stdio: "pipe",
    env: process.env,
    detached: process.platform !== "win32",
  });
  if (child.pid === undefined) {
    throw new Error("Failed to start dev server: missing child pid.");
  }
  return child as ManagedDevServer;
}

async function stopDevServer(child: ManagedDevServer): Promise<void> {
  if (child.exitCode !== null || child.killed) return;
  killProcessGroup(child.pid, "SIGTERM");
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      if (child.exitCode === null && !child.killed) {
        killProcessGroup(child.pid, "SIGKILL");
      }
      resolve();
    }, 10_000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

/** If Playwright’s bundled Chromium fails, try common system browser paths (e.g. Steam Deck / Flatpak host). */
async function launchChromium(): Promise<Browser> {
  try {
    return await chromium.launch({ headless: true });
  } catch (playwrightError) {
    const candidates = [
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser",
      "/usr/bin/google-chrome-stable",
      "/usr/bin/google-chrome",
    ];
    for (const executablePath of candidates) {
      if (!fs.existsSync(executablePath)) continue;
      console.warn(
        `Playwright Chromium launch failed; falling back to system browser at ${executablePath}`,
      );
      try {
        return await chromium.launch({ headless: true, executablePath });
      } catch {
        // try next candidate
      }
    }
    throw playwrightError;
  }
}

function cookieDomain(baseUrl: string): string {
  return new URL(baseUrl).hostname;
}

async function applyThemeAndLocale(
  context: BrowserContext,
  page: Page,
  baseUrl: string,
  shot: ScreenshotShot,
  locale: ScreenshotLocale,
): Promise<void> {
  const domain = cookieDomain(baseUrl);
  await context.addCookies([
    { name: THEME_COOKIE, value: shot.theme, domain, path: "/" },
    { name: LOCALE_COOKIE, value: locale, domain, path: "/" },
  ]);
  await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await page.evaluate(
    ({ themeKey, theme, localeKey, locale }) => {
      localStorage.setItem(themeKey, theme);
      localStorage.setItem(localeKey, locale);
    },
    {
      themeKey: THEME_STORAGE_KEY,
      theme: shot.theme,
      localeKey: LOCALE_COOKIE,
      locale,
    },
  );
}

async function waitForLoadingGone(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const text = document.body?.innerText ?? "";
      return !text.includes("加载中…") && !text.includes("Loading…");
    },
    { timeout: LOADING_GONE_TIMEOUT_MS },
  );
}

async function signInWithLoginForm(
  page: Page,
  baseUrl: string,
  credentials: RoleCredentials,
): Promise<void> {
  await page.goto(`${baseUrl}/login`, { waitUntil: "networkidle" });
  await page.waitForSelector('input[name="email"]');
  await page.locator('input[name="email"]').fill(credentials.email);
  await page.locator('input[name="password"]').fill(credentials.password);
  await page.getByRole("button", { name: /^(登录|Sign in)$/i }).click();
  await page.waitForURL((url) => url.pathname !== "/login", {
    timeout: 60_000,
  });
}

async function ensureStudentProgressSeeded(
  context: BrowserContext,
  baseUrl: string,
): Promise<void> {
  const meResponse = await context.request.get(`${baseUrl}/api/progress/me`);
  if (!meResponse.ok()) {
    throw new Error(`GET /api/progress/me failed with status ${meResponse.status()}`);
  }
  const summary = (await meResponse.json()) as { lessons?: unknown[] };
  if (Array.isArray(summary.lessons) && summary.lessons.length > 0) {
    return;
  }

  const words = ANIMALS_DECK.words.map((word, index) => ({
    wordId: word.id,
    correct: index !== 0,
  }));
  const postResponse = await context.request.post(`${baseUrl}/api/progress/attempts`, {
    data: {
      gameId: "word-match",
      lessonId: ANIMALS_DECK.id,
      direction: "zh-to-en",
      startedAt: Math.floor(Date.now() / 1000) - 120,
      words,
    },
  });
  if (!postResponse.ok()) {
    throw new Error(`POST /api/progress/attempts failed with status ${postResponse.status()}`);
  }
}

async function captureShot(
  page: Page,
  context: BrowserContext,
  baseUrl: string,
  shot: ScreenshotShot,
  locale: ScreenshotLocale,
  outDir: string,
): Promise<string> {
  await applyThemeAndLocale(context, page, baseUrl, shot, locale);
  const target = `${baseUrl}${shot.path}`;
  await page.goto(target, { waitUntil: "domcontentloaded" });

  const pathname = new URL(page.url()).pathname;
  if (shot.role !== "public" && pathname === "/login") {
    throw new Error(`Screenshot "${shot.id}" redirected to /login (session missing or expired).`);
  }
  if (shot.role === "public" && shot.path === "/login" && pathname === "/login") {
    // expected
  }

  if (shot.waitForSelector) {
    await page.waitForSelector(shot.waitForSelector);
  } else {
    await page.waitForSelector("h1");
  }
  await waitForLoadingGone(page);

  if (shot.scrollToSelector) {
    await page.waitForSelector(shot.scrollToSelector);
    await page.addStyleTag({
      content: "header { position: sticky !important; top: 0 !important; z-index: 50 !important; }",
    });
    await page.evaluate(
      ({ selector, headerGapPx }) => {
        const element = document.querySelector(selector);
        if (!element) return;

        const header = document.querySelector("header");
        const headerHeight = header?.getBoundingClientRect().height ?? 92;
        const topOffsetPx = headerHeight + headerGapPx;

        const elementTop = element.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({
          top: Math.max(0, elementTop - topOffsetPx),
          left: 0,
        });
      },
      {
        selector: shot.scrollToSelector,
        headerGapPx: SCROLL_TO_SELECTOR_HEADER_GAP_PX,
      },
    );
  }

  const fileName = screenshotFileName(shot, locale);
  const filePath = path.join(outDir, fileName);
  await page.screenshot({ path: filePath, fullPage: shot.fullPage });
  console.log(filePath);
  return fileName;
}

function deleteObsoleteScreenshotFiles(outDir: string): void {
  for (const shot of SCREENSHOT_SHOTS) {
    const legacyPath = path.join(outDir, `${shot.id}.png`);
    if (fs.existsSync(legacyPath)) {
      fs.unlinkSync(legacyPath);
      console.log(`Removed obsolete ${legacyPath}`);
    }
  }
}

async function main() {
  const baseUrl = resolveScreenshotBaseUrl(process.env.SCREENSHOT_BASE_URL);
  const outDir = path.resolve(
    root,
    process.env.SCREENSHOT_OUT_DIR?.trim() || DEFAULT_SCREENSHOT_OUT_DIR,
  );
  fs.mkdirSync(outDir, { recursive: true });

  const seedAdmin = loadDevVars();

  let devChild: ManagedDevServer | null = null;
  let browser: Browser | null = null;

  try {
    if (!(await checkHealth(baseUrl))) {
      const serverLog = createDevServerLog();
      devChild = startDevServer();
      attachDevServerLogging(devChild, serverLog);
      await waitForHealth(baseUrl, HEALTH_TIMEOUT_MS, serverLog);
    }

    browser = await launchChromium();
    const browserContextDefaults = {
      viewport: DEFAULT_SCREENSHOT_VIEWPORT,
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
    };

    for (const role of ROLE_CAPTURE_ORDER) {
      const shots = SCREENSHOT_SHOTS.filter((shot) => shot.role === role);
      if (shots.length === 0) continue;

      const context = await browser.newContext(browserContextDefaults);
      try {
        const page = await context.newPage();
        const credentials = credentialsForRole(role, seedAdmin);

        if (credentials) {
          await signInWithLoginForm(page, baseUrl, credentials);
          if (role === "student") {
            await ensureStudentProgressSeeded(context, baseUrl);
          }
        }

        for (const shot of shots) {
          for (const locale of SCREENSHOT_LOCALES) {
            await captureShot(page, context, baseUrl, shot, locale, outDir);
          }
        }
      } finally {
        await context.close();
      }
    }

    deleteObsoleteScreenshotFiles(outDir);
  } finally {
    if (browser) await browser.close();
    if (devChild) await stopDevServer(devChild);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

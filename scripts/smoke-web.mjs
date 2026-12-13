// Clicks through the exported web build in a phone-sized Chromium and fails on any page error.
// Run after `npx expo export -p web`:  node scripts/smoke-web.mjs
// Needs Playwright with Chromium: npm install --no-save playwright && npx playwright install --with-deps chromium
// Set SMOKE_SCREENSHOTS=1 to print small JPEG screenshots into the log as base64.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";

const DIST = new URL("../dist/", import.meta.url).pathname;
const BASE = "/Snugglebox/";
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".webp": "image/webp",
  ".wav": "audio/wav",
  ".ttf": "font/ttf",
  ".ico": "image/x-icon",
};

const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (!path.startsWith(BASE)) {
    res.writeHead(302, { Location: BASE }).end();
    return;
  }
  let file = normalize(join(DIST, path.slice(BASE.length)));
  if (!file.startsWith(DIST)) return res.writeHead(403).end();
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
  } catch {
    if (!extname(file)) file = join(DIST, "index.html"); // single-page app fallback
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const SAVE_KEY = "@snugglebox/save/v1";
const results = [];
const pageErrors = [];
const consoleErrors = [];
let failed = false;

function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failed = true;
}

async function shot(page, name) {
  if (process.env.SMOKE_SCREENSHOTS !== "1") return;
  const data = (await page.screenshot({ type: "jpeg", quality: 55 })).toString("base64");
  console.log(`SHOT-BEGIN ${name}`);
  for (let i = 0; i < data.length; i += 8000) console.log(data.slice(i, i + 8000));
  console.log(`SHOT-END ${name}`);
}

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  permissions: ["clipboard-read", "clipboard-write"],
});
const page = await context.newPage();
page.on("pageerror", (error) => pageErrors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text());
});

try {
  // 1. A new player names their box.
  await page.goto(`${origin}${BASE}`);
  await page.getByPlaceholder("Your name").fill("Tester");
  await page.getByText("That's me", { exact: true }).click();
  await page.getByText("Open a free box", { exact: true }).waitFor({ timeout: 15000 });
  check("welcome screen leads to the box", true);
  await shot(page, "box-home");

  // 2. Opening a box: the button says Skip while the box wiggles.
  await page.getByText("Open a free box", { exact: true }).click();
  const skipVisible = await page
    .getByText("Skip", { exact: true })
    .waitFor({ timeout: 800 })
    .then(() => true, () => false);
  check("button says Skip during the animation", skipVisible);
  await shot(page, "box-busy");
  await page.getByText("Sweet", { exact: true }).waitFor({ timeout: 5000 });
  const reveal = await page.locator("body").innerText();
  check("reveal card shows a headline and stardust", /✦ \+\d+/.test(reveal));
  await shot(page, "reveal");
  const share = page.getByRole("button", { name: "Share this friend" });
  const sweet = page.getByText("Sweet", { exact: true });
  for (const [width, height] of [[667, 375], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const reward = page.getByText(/✦ \+\d+$/).last();
    await reward.scrollIntoViewIfNeeded();
    const [award, close, link] = await Promise.all([reward.boundingBox(), sweet.boundingBox(), share.boundingBox()]);
    check(
      `landscape reveal fits at ${width} × ${height}`,
      award && close && link && award.y >= 0 && award.y + award.height <= close.y && link.y + link.height <= height,
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText("Sweet", { exact: true }).click();

  // 3. Tapping the box mid-animation skips straight to the friend.
  await page.getByText(/^Open\s+·\s+✦ 100$/).click();
  const started = Date.now();
  await page.getByRole("button", { name: "Skip the animation" }).click();
  await page.getByText("Sweet", { exact: true }).waitFor({ timeout: 5000 });
  check("tapping the box skips the animation", Date.now() - started < 1000, `${Date.now() - started} ms`);
  await page.getByText("Sweet", { exact: true }).click();

  // 4. Rates sheet text matches the rules.
  await page.getByRole("button", { name: "Stardust and drop rates" }).click();
  const rates = await page.locator("body").innerText();
  check("rates explain the pity rule", rates.includes("promised at least once every 20 opens"));
  check("rates explain the Mochi color promise", rates.includes("bakes a new color"));
  for (const [tier, amount] of Object.entries({ Common: 6, Rare: 16, Epic: 42, Legendary: 110 })) {
    check(`rates show the ${tier} duplicate payout`, rates.includes(`${tier} duplicate · ✦ ${amount}`));
  }
  await shot(page, "rates");
  await page.getByText("Got it", { exact: true }).click();

  // 5. Settings has no developer notes. A bug report can be sent without a rating.
  await page.getByRole("button", { name: "Settings" }).click();
  const settings = await page.locator("body").innerText();
  check("settings has no developer note", !settings.includes("src/config.ts"));
  await page.getByRole("button", { name: "Feedback" }).click();
  await page.getByRole("button", { name: "Report a bug" }).click();
  await page.getByPlaceholder("What happened, and what did you expect?").fill("Smoke test bug report");
  await page.getByText("Send bug report", { exact: true }).click();
  await page.getByText("Copy note", { exact: true }).waitFor({ timeout: 5000 });
  const thanks = await page.locator("body").innerText();
  check("thank-you screen offers a fallback", thanks.includes("Didn't open?") && thanks.includes("@"));
  await page.getByText("Copy note", { exact: true }).click();
  await page.getByText("Copied", { exact: true }).waitFor({ timeout: 3000 });
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  check("Copy note puts the report on the clipboard", clip.includes("Smoke test bug report"));
  await shot(page, "feedback-sent");

  // 6. Out of stardust: tapping the box explains how to get more.
  await page.evaluate(
    ([key]) => {
      const saved = JSON.parse(localStorage.getItem(key));
      saved.state.stardust = 0;
      saved.state.lastFreeClaimAt = Date.now();
      localStorage.setItem(key, JSON.stringify(saved));
    },
    [SAVE_KEY],
  );
  await page.reload();
  await page.getByText("Need ✦ 100", { exact: true }).waitFor({ timeout: 15000 });
  await page.getByRole("button", { name: "Not enough stardust. Show how to get more" }).click();
  await page.getByText("Drop rates", { exact: true }).waitFor({ timeout: 3000 });
  check("tapping the box when broke opens the rates", true);
  await page.getByText("Got it", { exact: true }).click();

  // 7. A save from before the rename still shows the seal, under its new name.
  await page.evaluate(
    ([key]) => {
      const saved = JSON.parse(localStorage.getItem(key));
      saved.state.creatures = { "squishmallow-seal": { poses: [1], pulls: 2 } };
      saved.state.recent = [{ creatureId: "squishmallow-seal", pose: 1, tier: "rare", at: 1 }];
      localStorage.setItem(key, JSON.stringify(saved));
    },
    [SAVE_KEY],
  );
  await page.goto(`${origin}${BASE}collection`);
  await page.getByText("Roly Seal", { exact: true }).first().waitFor({ timeout: 15000 });
  const dex = await page.locator("body").innerText();
  check(
    "old saves keep the seal as Roly Seal",
    dex.includes("1/33 friends") && dex.includes("×2") && !/squishmallow/i.test(dex),
  );
  await shot(page, "dex");
} catch (error) {
  check("flow finished", false, error instanceof Error ? error.message.split("\n")[0] : String(error));
  await shot(page, "failure");
}

check("no uncaught page errors", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
await browser.close();
server.close();

console.log(results.join("\n"));
if (consoleErrors.length) console.log(`console errors (not failing):\n  ${consoleErrors.slice(0, 10).join("\n  ")}`);
process.exit(failed ? 1 : 0);

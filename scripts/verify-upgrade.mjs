// Headless checks for the plush upgrade: console, assets, overflow, and screenshots.
// Run after `npx expo export -p web`.
import { createServer } from "node:http";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";

const DIST = new URL("../dist/", import.meta.url).pathname;
const OUT = "/opt/cursor/artifacts";
const BASE = "/Snugglebox/";
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".webp": "image/webp",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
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
    if (!extname(file)) file = join(DIST, "index.html");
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
await mkdir(OUT, { recursive: true });

const SAVE_KEY = "@snugglebox/save/v1";
const results = [];
let failed = false;
function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failed = true;
}

const browser = await chromium.launch();

async function openPage(viewport) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile: viewport.width < 500,
    hasTouch: viewport.width < 500,
    acceptDownloads: true,
  });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  const broken = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) broken.push(`${response.status()} ${response.url()}`);
  });
  return { context, page, pageErrors, consoleErrors, broken };
}

async function overflow(page) {
  return page.evaluate(() => {
    const root = document.getElementById("root");
    const doc = document.documentElement;
    return {
      doc: doc.scrollWidth - doc.clientWidth,
      body: document.body.scrollWidth - document.body.clientWidth,
      root: root ? root.scrollWidth - root.clientWidth : 0,
    };
  });
}

const rich = {
  v: 1,
  state: {
    stardust: 2400,
    pity: 3,
    mochiDry: 0,
    totalPulls: 12,
    lastFreeClaimAt: Date.now() - 5 * 60 * 60 * 1000,
    creatures: {
      miso: { poses: [1, 2], pulls: 3 },
      "mochi-bun": { poses: [1], pulls: 2 },
      celeste: { poses: [1], pulls: 1 },
      toastie: { poses: [1], pulls: 1 },
      sorbet: { poses: [1], pulls: 1 },
    },
    mochiColors: { vanilla: 1, sakura: 1 },
    recent: [{ creatureId: "miso", pose: 1, tier: "common", at: 1 }],
    fresh: [],
    soundOn: false,
    hapticsOn: false,
    musicOn: false,
    playerName: "Pip",
    lastGiftDay: "2026-12-11",
    snuggleDay: null,
    snugglesToday: 0,
    goalsClaimed: [],
    backupTipSeen: true,
    selectedBox: "classic",
    streak: 3,
    goldenTickets: 0,
    bonds: { miso: 4, celeste: 5 },
    accessories: { celeste: "star-crown" },
    shelf: ["miso", "toastie", "celeste"],
  },
};

async function seed(page, state) {
  await page.addInitScript(
    ([key, saved]) => {
      localStorage.setItem(key, JSON.stringify(saved));
    },
    [SAVE_KEY, state],
  );
}

const mobile = { width: 390, height: 844 };
const desktop = { width: 1280, height: 900 };

try {
  const phone = await openPage(mobile);
  await seed(phone.page, rich);
  await phone.page.goto(`${origin}${BASE}`, { waitUntil: "networkidle" });
  await phone.page.getByText("Open a free box", { exact: true }).waitFor({ timeout: 15000 });
  const boxText = await phone.page.locator("body").innerText();
  check("mobile box shows themed boxes", /Classic/.test(boxText) && /Bakery/.test(boxText) && /Starlight/.test(boxText) && /Golden/.test(boxText));
  check("mobile streak tracker is on the box", boxText.includes("Daily streak") && boxText.includes("free Golden Box"));
  const boxOverflow = await overflow(phone.page);
  check("mobile box has no horizontal overflow", boxOverflow.doc <= 1 && boxOverflow.root <= 1, JSON.stringify(boxOverflow));
  await phone.page.screenshot({ path: `${OUT}/box-mobile.png`, fullPage: false });
  await phone.page.getByText("Daily streak").scrollIntoViewIfNeeded();
  await phone.page.screenshot({ path: `${OUT}/streak-mobile.png` });

  const pityBefore = "3/20";
  await phone.page.getByText("Open a free box", { exact: true }).click();
  await phone.page.getByText("Skip", { exact: true }).waitFor({ timeout: 1500 });
  const mid = await phone.page.locator("body").innerText();
  check("pity stays on the pre-pull count while Skip is showing", mid.includes(pityBefore), mid.match(/\d+\/20/)?.[0] ?? "missing");
  await phone.page.getByRole("button", { name: "Skip the animation" }).click();
  await phone.page.getByText("Sweet", { exact: true }).waitFor({ timeout: 4000 });
  const revealed = await phone.page.locator("body").innerText();
  const pityNow = revealed.match(/\d+\/20/)?.[0] ?? "";
  check("pity changes only once the reveal card is up", pityNow !== pityBefore, pityNow);
  await phone.page.screenshot({ path: `${OUT}/reveal-mobile.png` });
  await phone.page.getByRole("button", { name: "Share this friend" }).click();
  await phone.page.getByText(/Card saved!|Shared!/).waitFor({ timeout: 8000 });
  check("share card confirms", true);
  await phone.page.screenshot({ path: `${OUT}/share-mobile.png` });
  await phone.page.getByText("Sweet", { exact: true }).click();

  await phone.page.getByRole("tab", { name: /Pals/ }).click();
  await phone.page.getByText("???", { exact: true }).first().waitFor({ timeout: 8000 });
  const pals = await phone.page.locator("body").innerText();
  check("locked pals are hidden as ???", pals.includes("???") && pals.includes("Miso") && pals.includes("Celeste"));
  check("owned legendary name is still visible", pals.includes("Celeste"));
  const palsOverflow = await overflow(phone.page);
  check("mobile pals has no horizontal overflow", palsOverflow.doc <= 1 && palsOverflow.root <= 1, JSON.stringify(palsOverflow));
  await phone.page.screenshot({ path: `${OUT}/pals-mobile.png` });

  await phone.page.getByRole("button", { name: "Celeste" }).click();
  await phone.page.getByText("Star Crown", { exact: true }).waitFor({ timeout: 4000 });
  const detail = await phone.page.locator("body").innerText();
  check("accessory can be equipped from the detail card", detail.includes("Wearing") || detail.includes("Wear"));
  await phone.page.screenshot({ path: `${OUT}/accessory-mobile.png` });
  await phone.page.getByText("Close", { exact: true }).click();

  await phone.page.getByRole("tab", { name: "Shelf" }).click();
  await phone.page.getByText("Playroom", { exact: true }).waitFor({ timeout: 8000 });
  const shelf = await phone.page.locator("body").innerText();
  check("shelf lists the saved favorites", shelf.includes("Miso") && shelf.includes("Sitting"));
  await phone.page.getByRole("button", { name: "Say hello" }).first().click();
  const shelfOverflow = await overflow(phone.page);
  check("mobile shelf has no horizontal overflow", shelfOverflow.doc <= 1 && shelfOverflow.root <= 1, JSON.stringify(shelfOverflow));
  await phone.page.screenshot({ path: `${OUT}/shelf-mobile.png` });

  check("mobile has no page errors", phone.pageErrors.length === 0, phone.pageErrors.slice(0, 4).join(" | "));
  check("mobile has no console errors", phone.consoleErrors.length === 0, phone.consoleErrors.slice(0, 6).join(" | "));
  check("mobile has no broken assets", phone.broken.length === 0, phone.broken.slice(0, 6).join(" | "));
  await phone.context.close();

  const longName = { ...rich, state: { ...rich.state, playerName: "MaximilianChristophe" } };
  const long = await openPage(mobile);
  await seed(long.page, longName);
  await long.page.goto(`${origin}${BASE}collection`, { waitUntil: "networkidle" });
  await long.page.getByRole("tab", { name: /MaximilianChristophe/ }).waitFor({ timeout: 15000 });
  const longOverflow = await overflow(long.page);
  check("long pals tab does not overflow the phone", longOverflow.doc <= 1 && longOverflow.root <= 1, JSON.stringify(longOverflow));
  const tabBox = await long.page.getByRole("tab", { name: /MaximilianChristophe/ }).boundingBox();
  check("long pals tab stays inside the screen", Boolean(tabBox) && tabBox.x >= -1 && tabBox.x + tabBox.width <= mobile.width + 1, JSON.stringify(tabBox));
  await long.page.screenshot({ path: `${OUT}/pals-long-name-mobile.png` });
  check("long-name page has no console errors", long.consoleErrors.length === 0, long.consoleErrors.slice(0, 4).join(" | "));
  await long.context.close();

  const desk = await openPage(desktop);
  await seed(desk.page, rich);
  await desk.page.goto(`${origin}${BASE}`, { waitUntil: "networkidle" });
  await desk.page.getByText("Open a free box", { exact: true }).waitFor({ timeout: 15000 });
  const deskOverflow = await overflow(desk.page);
  check("desktop box has no horizontal overflow", deskOverflow.doc <= 1 && deskOverflow.root <= 1, JSON.stringify(deskOverflow));
  await desk.page.screenshot({ path: `${OUT}/box-desktop.png` });
  await desk.page.getByRole("tab", { name: "Shelf" }).click();
  await desk.page.getByText("Playroom", { exact: true }).waitFor({ timeout: 8000 });
  const deskShelf = await overflow(desk.page);
  check("desktop shelf has no horizontal overflow", deskShelf.doc <= 1 && deskShelf.root <= 1, JSON.stringify(deskShelf));
  await desk.page.screenshot({ path: `${OUT}/shelf-desktop.png` });
  check("desktop has no page errors", desk.pageErrors.length === 0, desk.pageErrors.slice(0, 4).join(" | "));
  check("desktop has no console errors", desk.consoleErrors.length === 0, desk.consoleErrors.slice(0, 6).join(" | "));
  check("desktop has no broken assets", desk.broken.length === 0, desk.broken.slice(0, 6).join(" | "));
  await desk.context.close();
} catch (error) {
  check("verification finished", false, error instanceof Error ? error.stack?.split("\n").slice(0, 4).join(" ") : String(error));
}

await writeFile(`${OUT}/verify-upgrade.txt`, results.join("\n") + "\n");
console.log(results.join("\n"));
await browser.close();
server.close();
process.exit(failed ? 1 : 0);

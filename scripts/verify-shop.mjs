import { createServer } from "node:http";
import { mkdir, readFile, stat } from "node:fs/promises";
import { join, normalize } from "node:path";
import { chromium } from "playwright";

const DIST = new URL("../dist/", import.meta.url).pathname;
const OUT = "/opt/cursor/artifacts";
const BASE = "/Snugglebox/";
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = normalize(join(DIST, path.startsWith(BASE) ? path.slice(BASE.length) : "index.html"));
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
  } catch {
    file = join(DIST, "index.html");
  }
  try {
    res.writeHead(200).end(await readFile(file));
  } catch {
    res.writeHead(404).end("missing");
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
await mkdir(OUT, { recursive: true });

const SAVE_KEY = "@snugglebox/save/v1";
const save = {
  v: 1,
  state: {
    stardust: 4000,
    pity: 0,
    mochiDry: 0,
    totalPulls: 4,
    lastFreeClaimAt: Date.now(),
    creatures: { miso: { poses: [1], pulls: 1 }, toastie: { poses: [1], pulls: 1 } },
    mochiColors: {},
    recent: [],
    fresh: [],
    soundOn: false,
    hapticsOn: false,
    musicOn: false,
    playerName: "Pip",
    lastGiftDay: null,
    goalsClaimed: [],
    backupTipSeen: true,
    selectedBox: "classic",
    streak: 0,
    goldenTickets: 0,
    bonds: { miso: 2 },
    accessories: {},
    shelf: ["miso", "toastie"],
    room: "pastel",
    rooms: ["bakery", "starry", "garden"],
    cosmetics: ["flower-crown"],
    cozyPass: false,
  },
};

const results = [];
let failed = false;
function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failed = true;
}

const browser = await chromium.launch();
async function session(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  const broken = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) broken.push(`${response.status()} ${response.url()}`);
  });
  await page.addInitScript(([key, value]) => localStorage.setItem(key, JSON.stringify(value)), [SAVE_KEY, save]);
  return { context, page, errors, broken };
}
async function overflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

try {
  for (const asset of ["og-image.png", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "favicon-48.png", "favicon-64.png"]) {
    const status = await fetch(`${origin}${BASE}${asset}`).then((response) => response.status);
    check(`asset ${asset}`, status === 200, String(status));
  }
  const manifest = await fetch(`${origin}${BASE}manifest.json`).then((response) => response.json());
  check("manifest name is FuzPalz", manifest.name === "FuzPalz" && manifest.short_name === "FuzPalz");
  check("manifest icons use /Snugglebox", String(manifest.icons?.[0]?.src || "").startsWith("/Snugglebox/"));

  const phone = await session({ width: 390, height: 844 });
  await phone.page.goto(`${origin}${BASE}shop`, { waitUntil: "networkidle" });
  await phone.page.getByText("Wish Craft", { exact: true }).waitFor({ timeout: 15000 });
  const shop = await phone.page.locator("body").innerText();
  check("shop lists craft prices", shop.includes("✦150") && shop.includes("✦1200"));
  check("owned pal is marked Owned", shop.includes("Owned"));
  check("shop shows rooms and pass", shop.includes("Bakery Kitchen") && shop.includes("Cozy Supporter Pass"));
  check("iap preview is labeled", shop.includes("Mobile IAP Preview (no real charge)"));
  check("mobile shop does not overflow", (await overflow(phone.page)) <= 1);
  await phone.page.screenshot({ path: `${OUT}/shop-mobile.png` });
  await phone.page.getByText("Miso").first().scrollIntoViewIfNeeded();
  await phone.page.getByRole("button", { name: "✦150" }).first().click();
  await phone.page.getByText("Crafted with care").waitFor({ timeout: 5000 });
  await phone.page.screenshot({ path: `${OUT}/craft-reveal-mobile.png` });
  await phone.page.getByText("Sweet", { exact: true }).click();

  await phone.page.goto(`${origin}${BASE}shelf`, { waitUntil: "networkidle" });
  await phone.page.getByText("Playroom", { exact: true }).waitFor({ timeout: 8000 });
  await phone.page.getByRole("button", { name: "Bakery Kitchen" }).click();
  await phone.page.screenshot({ path: `${OUT}/room-bakery-mobile.png` });
  await phone.page.getByRole("button", { name: "Starry Cloud Room" }).click();
  await phone.page.screenshot({ path: `${OUT}/room-starry-mobile.png` });
  await phone.page.getByRole("button", { name: "Cozy Garden" }).click();
  await phone.page.screenshot({ path: `${OUT}/room-garden-mobile.png` });
  check("mobile shelf does not overflow", (await overflow(phone.page)) <= 1);
  check("mobile shop flow has no errors", phone.errors.length === 0, phone.errors.slice(0, 4).join(" | "));
  check("mobile shop flow has no broken assets", phone.broken.length === 0, phone.broken.slice(0, 4).join(" | "));
  await phone.context.close();

  const desk = await session({ width: 1280, height: 900 });
  await desk.page.goto(`${origin}${BASE}shop`, { waitUntil: "networkidle" });
  await desk.page.getByText("Wish Craft", { exact: true }).waitFor({ timeout: 15000 });
  check("desktop shop does not overflow", (await overflow(desk.page)) <= 1);
  await desk.page.screenshot({ path: `${OUT}/shop-desktop.png` });
  await desk.page.goto(`${origin}${BASE}shelf`);
  await desk.page.getByText("Playroom", { exact: true }).waitFor({ timeout: 8000 });
  await desk.page.getByRole("button", { name: "Cozy Living Room" }).click();
  await desk.page.screenshot({ path: `${OUT}/room-pastel-desktop.png` });
  check("desktop shelf has no errors", desk.errors.length === 0, desk.errors.slice(0, 4).join(" | "));
  check("desktop shelf has no broken assets", desk.broken.length === 0, desk.broken.slice(0, 4).join(" | "));
  await desk.context.close();
} catch (error) {
  check("shop verification finished", false, error instanceof Error ? error.message.split("\n")[0] : String(error));
}

console.log(results.join("\n"));
await browser.close();
server.close();
process.exit(failed ? 1 : 0);

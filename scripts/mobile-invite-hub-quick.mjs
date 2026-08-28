#!/usr/bin/env node
/** Quick hub smoke test on 3 devices — skips Lighthouse. */
import { existsSync } from "node:fs";

const CHROME =
  process.env.CHROME_PATH ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const BASE_URL = process.argv[2] ?? "https://www.bleiydavo.com";
const guestName = process.argv[3] ?? "Davo";

const DEVICES = [
  { label: "iOS — iPhone 14 Pro", width: 393, height: 852, dpr: 3, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" },
  { label: "Android — Google Pixel 7", width: 412, height: 915, dpr: 2.625, ua: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36" },
  { label: "Android — Samsung Galaxy S23", width: 360, height: 780, dpr: 3, ua: "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36" },
];
const HUB_TABS = ["Orden", "Menú", "Galería", "Mesa y grupo", "Bingo"];

async function loginGuest(page, baseUrl, name) {
  await page.goto(`${baseUrl}/login`, { waitUntil: "networkidle2", timeout: 45000 });
  await page.waitForSelector('input[name="name"]');
  await page.click('input[name="name"]', { clickCount: 3 });
  await page.type('input[name="name"]', name, { delay: 10 });
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => location.pathname.includes("/invite"), { timeout: 30000 });
}

if (!existsSync(CHROME)) {
  console.error("Chrome no encontrado:", CHROME);
  process.exit(1);
}

const puppeteer = await import("puppeteer-core");
const browser = await puppeteer.default.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

let failed = 0;
for (const device of DEVICES) {
  const page = await browser.newPage();
  await page.setUserAgent(device.ua);
  await page.setViewport({
    width: device.width,
    height: device.height,
    deviceScaleFactor: device.dpr,
    isMobile: true,
    hasTouch: true,
  });
  try {
    await loginGuest(page, BASE_URL, guestName);
    await page.waitForSelector(".mem-hub-nav", { timeout: 20000 });
    const hub = await page.evaluate(() => ({
      nav: document.querySelectorAll(".mem-hub-nav__item").length,
      countdown: document.querySelectorAll(".mem-countdown-cell").length,
      overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
    }));
    const tabResults = [];
    for (const label of HUB_TABS) {
      const ok = await page.evaluate((l) => {
        const btn = [...document.querySelectorAll(".mem-hub-nav__item")].find((b) =>
          b.textContent?.includes(l)
        );
        if (!btn) return false;
        btn.click();
        return true;
      }, label);
      await new Promise((r) => setTimeout(r, 1500));
      const panel = await page.evaluate(() => {
        const nav = document.querySelector(".mem-hub-nav");
        const navRect = nav?.getBoundingClientRect();
        return {
          overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
          navClipped: nav ? navRect.bottom > window.innerHeight + 2 : false,
        };
      });
      tabResults.push({ label, ok, ...panel });
    }
    const bad = tabResults.filter((t) => !t.ok || t.overflowX || t.navClipped);
    const icon = bad.length || hub.overflowX ? "⚠️" : "✅";
    console.log(
      `${icon} ${device.label} — hub nav:${hub.nav} countdown:${hub.countdown} — tabs: ${tabResults.map((t) => (t.ok ? t.label : `FAIL:${t.label}`)).join(", ")}`
    );
    if (hub.overflowX) console.log("   ⚠️ Scroll horizontal en hub");
    for (const b of bad) {
      if (!b.ok) console.log(`   ❌ Tab «${b.label}» no encontrado`);
      if (b.overflowX) console.log(`   ⚠️ Scroll horizontal en «${b.label}»`);
      if (b.navClipped) console.log(`   ⚠️ Nav cortado en «${b.label}»`);
    }
    if (bad.length || hub.overflowX) failed++;
  } catch (e) {
    console.log(`❌ ${device.label} — ${e.message}`);
    failed++;
  }
  await page.close();
}

await browser.close();
process.exit(failed > 0 ? 1 : 0);

#!/usr/bin/env node
/**
 * Mobile verification audit — iOS + Android (Pixel, Samsung) emulation.
 *
 * Usage:
 *   npm run audit:mobile
 *   node scripts/mobile-audit.mjs https://www.bleiydavo.com
 *
 * Hub autenticado (bingo, galería, nav):
 *   MOBILE_AUDIT_GUEST_NAME / MOBILE_AUDIT_GUEST_B_NAME en .env.local
 *   o auto-resuelve invitados tipo A/B desde Supabase (service role).
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const BASE_URL = process.argv[2] ?? "https://www.bleiydavo.com";
const CHROME =
  process.env.CHROME_PATH ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const HUB_TABS = ["Orden", "Menú", "Galería", "Mesa y grupo", "Bingo"];

const PAGES = ["/login", "/invite", "/gallery"];
const LIGHTHOUSE_CATEGORIES = [
  "performance",
  "accessibility",
  "best-practices",
  "seo",
];

const DEVICES = [
  { id: "iphone-14-pro", label: "iOS — iPhone 14 Pro", width: 393, height: 852, dpr: 3, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" },
  { id: "pixel-7", label: "Android — Google Pixel 7", width: 412, height: 915, dpr: 2.625, ua: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36" },
  { id: "galaxy-s23", label: "Android — Samsung Galaxy S23", width: 360, height: 780, dpr: 3, ua: "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36" },
];

function loadEnvLocal() {
  const path = join(ROOT, ".env.local");
  if (!existsSync(path)) return {};
  const env = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

async function resolveAuditGuests(env) {
  const explicitA = process.env.MOBILE_AUDIT_GUEST_NAME || env.MOBILE_AUDIT_GUEST_NAME;
  const explicitB = process.env.MOBILE_AUDIT_GUEST_B_NAME || env.MOBILE_AUDIT_GUEST_B_NAME;
  if (explicitA) {
    return { guestA: explicitA, guestB: explicitB ?? null, source: "env" };
  }

  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return { guestA: null, guestB: null, source: "none", note: "Define MOBILE_AUDIT_GUEST_NAME o Supabase en .env.local" };
  }

  const { createClient } = await import("@supabase/supabase-js");
  const sb = createClient(url, key);

  const { data: types } = await sb.from("invitation_types").select("id, slug");
  const typeA = types?.find((t) => t.slug === "invitation_type_a");
  const typeB = types?.find((t) => t.slug === "invitation_type_b");

  async function findGuest(typeId) {
    const { data } = await sb
      .from("guests")
      .select("name")
      .eq("invitation_type_id", typeId)
      .eq("approval_status", "approved")
      .eq("active", true)
      .not("profile_id", "is", null)
      .limit(1)
      .maybeSingle();
    return data?.name?.trim() ?? null;
  }

  const guestA = typeA ? await findGuest(typeA.id) : null;
  const guestB = typeB ? await findGuest(typeB.id) : null;
  return { guestA, guestB, source: "supabase" };
}

function collectPageChecks() {
  return {
    viewportContent: document.querySelector('meta[name="viewport"]')?.getAttribute("content") ?? "",
    overflowX: (() => {
      const scrollW = Math.max(document.body.scrollWidth, document.documentElement.scrollWidth);
      const clientW = document.documentElement.clientWidth;
      return scrollW > clientW + 2;
    })(),
    scrollW: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth),
    clientW: document.documentElement.clientWidth,
    smallTapTargets: [...document.querySelectorAll("button,a,input,select,textarea,[role=button]")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0;
      })
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width < 44 || r.height < 44;
      }).length,
    manifestLink: !!document.querySelector('link[rel="manifest"]'),
    themeColor: document.querySelector('meta[name="theme-color"]')?.getAttribute("content") ?? null,
    title: document.title,
    hasHubNav: !!document.querySelector(".mem-hub-nav"),
    hasBingo: !!document.querySelector(".mem-bingo"),
    hasGallery: !!document.querySelector(".mem-gallery"),
    bingoPages: document.querySelectorAll(".mem-bingo-pagenav__btn").length,
    partyMode: document.querySelector(".mem-hub")?.getAttribute("data-party-mode") === "true",
  };
}

async function loginGuest(page, baseUrl, guestName) {
  await page.goto(`${baseUrl.replace(/\/$/, "")}/login`, { waitUntil: "networkidle2", timeout: 45000 });
  await page.waitForSelector('input[name="name"]', { timeout: 10000 });
  await page.click('input[name="name"]', { clickCount: 3 });
  await page.type('input[name="name"]', guestName, { delay: 15 });
  await page.click('button[type="submit"]');
  try {
    await page.waitForFunction(() => location.pathname.includes("/invite"), { timeout: 30000 });
    return { ok: true };
  } catch {
    const errText = await page.evaluate(() => {
      const box = document.querySelector(".border-red-200");
      return box?.textContent?.trim() ?? null;
    });
    return { ok: false, error: errText ?? "No redirigió a /invite" };
  }
}

function collectInviteFunctionalChecks() {
  const hubNav = document.querySelector(".mem-hub-nav");
  const hubNavRect = hubNav?.getBoundingClientRect();
  const viewportH = window.innerHeight;
  const viewportW = window.innerWidth;

  const countdownCells = document.querySelectorAll(".mem-countdown-cell").length;
  const hero = !!document.querySelector(".mem-hero-wrap");
  const rsvpSection = !!document.getElementById("rsvp");
  const hub = !!document.querySelector(".mem-hub");
  const memoriesAnim = !!document.querySelector(".mem-anim");

  const countdownVisible = [...document.querySelectorAll(".mem-countdown-cell")].some((el) => {
    const r = el.getBoundingClientRect();
    return r.top < viewportH && r.bottom > 0 && r.width > 0 && r.height > 0;
  });

  const navItems = document.querySelectorAll(".mem-hub-nav__item").length;
  const navSmallTargets = [...document.querySelectorAll(".mem-hub-nav__item")].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44);
  }).length;

  const navClippedBelow = hubNav
    ? hubNavRect.bottom > viewportH + 2
    : false;

  const navOverlapsContent = (() => {
    if (!hubNav) return false;
    const panel = document.querySelector(".mem-hub-panel:not([hidden])");
    if (!panel) return false;
    const panelRect = panel.getBoundingClientRect();
    return panelRect.bottom > hubNavRect.top + 4;
  })();

  return {
    mode: hub ? "hub" : memoriesAnim ? "invitation" : "unknown",
    countdownCells,
    countdownVisible,
    hero,
    rsvpSection,
    hubNavPresent: !!hubNav,
    navItems,
    navClippedBelow,
    navOverlapsContent,
    navSmallTargets,
    installSheet: !!document.querySelector(".mem-hub-install-sheet"),
    canScroll: document.documentElement.scrollHeight > viewportH + 40,
    noInvitationMsg: document.body.innerText.includes("No hay invitación asignada"),
    loginError: document.body.innerText.includes("No encontramos tu invitación"),
    viewportW,
    viewportH,
  };
}

async function scrollInvitePage(page) {
  const scrollSteps = await page.evaluate(async () => {
    const max = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
    const step = Math.max(200, Math.floor(window.innerHeight * 0.85));
    let y = 0;
    const stops = [];
    while (y < max) {
      window.scrollTo(0, y);
      stops.push(y);
      await new Promise((r) => setTimeout(r, 120));
      y += step;
    }
    window.scrollTo(0, max);
    stops.push(max);
    await new Promise((r) => setTimeout(r, 200));
    window.scrollTo(0, 0);
    return stops.length;
  });
  return scrollSteps;
}

async function runInviteDeviceAudit(browser, baseUrl, guestName, device) {
  const page = await browser.newPage();
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.setUserAgent(device.ua);
  await page.setViewport({
    width: device.width,
    height: device.height,
    deviceScaleFactor: device.dpr,
    isMobile: true,
    hasTouch: true,
  });

  const t0 = Date.now();
  const login = await loginGuest(page, baseUrl, guestName);
  if (!login.ok) {
    await page.close();
    return {
      device: device.label,
      deviceId: device.id,
      guestName,
      loginError: login.error,
      loadMs: Date.now() - t0,
    };
  }

  await page.waitForFunction(
    () =>
      !!document.querySelector(".mem-hub-nav") ||
      !!document.querySelector(".mem-anim") ||
      document.body.innerText.includes("No hay invitación asignada"),
    { timeout: 20000 }
  ).catch(() => null);

  const inviteTop = await page.evaluate(collectInviteFunctionalChecks);
  const scrollSteps = await scrollInvitePage(page);
  const inviteAfterScroll = await page.evaluate(collectInviteFunctionalChecks);
  const layout = await page.evaluate(collectPageChecks);

  let tabs = [];
  if (inviteTop.hubNavPresent) {
    tabs = await auditHubTabs(page);
  } else if (inviteTop.rsvpSection) {
    await page.evaluate(() => {
      document.getElementById("rsvp")?.scrollIntoView({ behavior: "instant", block: "center" });
    });
    await new Promise((r) => setTimeout(r, 800));
  }

  const inviteRsvpInView = await page.evaluate(() => {
    const el = document.getElementById("rsvp");
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.top < innerHeight && r.bottom > 0;
  });

  await page.close();

  const issues = [];
  if (inviteTop.noInvitationMsg) issues.push("Mensaje «No hay invitación asignada»");
  if (inviteTop.mode === "unknown") issues.push("No se detectó invitación ni hub");
  if (inviteTop.mode === "invitation" && !inviteTop.hero) issues.push("Hero no visible");
  if (inviteTop.mode === "invitation" && inviteTop.countdownCells > 0 && !inviteTop.countdownVisible) {
    issues.push("Countdown en DOM pero no visible en viewport inicial");
  }
  if (inviteTop.mode === "invitation" && !inviteTop.rsvpSection) issues.push("Sección RSVP (#rsvp) ausente");
  if (inviteTop.hubNavPresent && inviteTop.navClippedBelow) issues.push("Nav inferior cortado bajo el viewport");
  if (inviteAfterScroll.hubNavPresent && inviteAfterScroll.navOverlapsContent) {
    issues.push("Nav inferior tapa contenido del panel activo");
  }
  if (inviteTop.navSmallTargets > 0) issues.push(`${inviteTop.navSmallTargets} tabs del hub < 44px`);
  if (layout.overflowX) issues.push(`Scroll horizontal (${layout.scrollW}px > ${layout.clientW}px)`);
  if (layout.smallTapTargets > 0) issues.push(`${layout.smallTapTargets} targets táctiles < 44px`);

  return {
    device: device.label,
    deviceId: device.id,
    guestName,
    loadMs: Date.now() - t0,
    loginError: null,
    scrollSteps,
    inviteTop,
    inviteAfterScroll,
    inviteRsvpInView,
    tabs,
    layout,
    issues,
    consoleErrors: consoleErrors.slice(0, 8),
  };
}

async function auditHubTabs(page) {
  const tabResults = [];
  for (const label of HUB_TABS) {
    const clicked = await page.evaluate((tabLabel) => {
      const btn = [...document.querySelectorAll(".mem-hub-nav__item")].find((b) =>
        b.textContent?.includes(tabLabel)
      );
      if (!btn) return false;
      btn.click();
      return true;
    }, label);
    await new Promise((r) => setTimeout(r, 2000));
    const checks = await page.evaluate(collectPageChecks);
    tabResults.push({ label, clicked, checks });
  }
  return tabResults;
}

async function runHubAudit(browser, baseUrl, guestName, guestLabel, device) {
  const page = await browser.newPage();
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.setUserAgent(device.ua);
  await page.setViewport({
    width: device.width,
    height: device.height,
    deviceScaleFactor: device.dpr,
    isMobile: true,
    hasTouch: true,
  });

  const t0 = Date.now();
  const login = await loginGuest(page, baseUrl, guestName);
  if (!login.ok) {
    await page.close();
    return { guestLabel, guestName, device: device.label, loginError: login.error, loadMs: Date.now() - t0 };
  }

  await page.waitForSelector(".mem-hub-nav", { timeout: 15000 }).catch(() => null);
  const hubPresent = await page.evaluate(() => !!document.querySelector(".mem-hub-nav"));
  if (!hubPresent) {
    const preHub = await page.evaluate(() => ({
      title: document.title,
      hasMemoriesInvitation: !!document.querySelector(".mem-invitation, .mem-hero, [class*='mem-']"),
      bodySnippet: document.body.innerText.slice(0, 200),
    }));
    await page.close();
    return {
      guestLabel,
      guestName,
      device: device.label,
      loadMs: Date.now() - t0,
      loginError: null,
      hubSkipped: "Invitado sin hub (¿RSVP pendiente o preset distinto?)",
      preHub,
      tabs: [],
      checks: {},
      consoleErrors: consoleErrors.slice(0, 5),
    };
  }
  const tabs = await auditHubTabs(page);
  const checks = await page.evaluate(collectPageChecks);
  await page.close();

  return {
    guestLabel,
    guestName,
    device: device.label,
    loadMs: Date.now() - t0,
    loginError: null,
    tabs,
    checks,
    consoleErrors: consoleErrors.slice(0, 5),
  };
}

function staticChecks() {
  const findings = [];
  const pass = (msg) => findings.push({ level: "pass", msg });
  const warn = (msg) => findings.push({ level: "warn", msg });
  const fail = (msg) => findings.push({ level: "fail", msg });

  const layout = readFileSync(join(ROOT, "app/layout.tsx"), "utf8");
  const manifest = readFileSync(join(ROOT, "app/manifest.ts"), "utf8");
  const globalsPaths = [
    join(ROOT, "app/globals.css"),
    join(ROOT, "app/styles/hub.css"),
    join(ROOT, "app/styles/invitation.css"),
  ];
  const globals = globalsPaths.map((p) => (existsSync(p) ? readFileSync(p, "utf8") : "")).join("\n");
  const hub = readFileSync(join(ROOT, "components/invitations/memories/mem-guest-hub.tsx"), "utf8");

  if (layout.includes('width: "device-width"')) pass("Viewport width=device-width configurado");
  else fail("Falta viewport width=device-width");

  if (layout.includes("viewportFit: \"cover\"")) pass("viewportFit=cover (notch / safe-area iOS)");
  else warn("Sin viewportFit=cover — puede haber franjas en iPhone con notch");

  if (layout.includes("appleWebApp")) pass("appleWebApp metadata para iOS");
  else warn("Sin appleWebApp metadata");

  if (manifest.includes("maskable")) pass("Icono maskable PWA (Android)");
  else warn("Sin icono maskable para Android");

  if (globals.includes("safe-area-inset")) pass("CSS safe-area-inset presente");
  else warn("Sin safe-area-inset en CSS");

  if (globals.includes("touch-action: manipulation")) pass("touch-action: manipulation (evita delay 300ms)");
  else warn("Sin touch-action: manipulation global");

  if (globals.includes("-webkit-tap-highlight-color")) pass("Tap highlight desactivado en controles táctiles");
  else warn("Sin -webkit-tap-highlight-color");

  if (hub.includes("100dvh")) pass("Hub usa 100dvh (altura dinámica móvil)");
  else warn("Hub sin 100dvh — barras del navegador pueden cortar contenido");

  if (globals.includes("overscroll-behavior")) pass("overscroll-behavior configurado");
  else warn("Sin overscroll-behavior — posible bounce en iOS");

  const iconsDir = join(ROOT, "public/icons");
  for (const icon of ["icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"]) {
    if (existsSync(join(iconsDir, icon))) pass(`Icono PWA: ${icon}`);
    else fail(`Falta icono PWA: ${icon}`);
  }

  return findings;
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: "utf8", ...opts });
  return { ok: r.status === 0, status: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

function runLighthouse(url, outJson) {
  if (!existsSync(CHROME)) {
    return { error: `Chrome no encontrado en ${CHROME}` };
  }
  const args = [
    url,
    `--output=json`,
    `--output-path=${outJson}`,
    `--form-factor=mobile`,
    "--screenEmulation.mobile=true",
    `--only-categories=${LIGHTHOUSE_CATEGORIES.join(",")}`,
    "--chrome-flags=--headless=new --no-sandbox --disable-gpu",
    "--quiet",
  ];
  const r = run("npx", ["--yes", "lighthouse", ...args], {
    env: { ...process.env, CHROME_PATH: CHROME },
    timeout: 120000,
  });
  if (!existsSync(outJson)) {
    return { error: r.stderr || r.stdout || "Lighthouse no generó JSON" };
  }
  try {
    const data = JSON.parse(readFileSync(outJson, "utf8"));
    const scores = {};
    for (const [k, v] of Object.entries(data.categories ?? {})) {
      scores[k] = Math.round((v.score ?? 0) * 100);
    }
    const issues = Object.values(data.audits ?? {})
      .filter((a) => a.score !== null && a.score < 1 && ["binary", "numeric", "metricSavings"].includes(a.scoreDisplayMode))
      .map((a) => ({ title: a.title, value: a.displayValue ?? "", score: a.score }))
      .slice(0, 12);
    return { scores, issues };
  } catch (e) {
    return { error: String(e) };
  }
}

async function runPuppeteerChecks(baseUrl) {
  let puppeteer;
  try {
    puppeteer = await import("puppeteer-core");
  } catch {
    const install = run("npm", ["install", "--no-save", "puppeteer-core@24"], { cwd: ROOT, timeout: 120000 });
    if (!install.ok) return { error: "No se pudo instalar puppeteer-core" };
    puppeteer = await import("puppeteer-core");
  }

  if (!existsSync(CHROME)) return { error: `Chrome no encontrado: ${CHROME}` };

  const browser = await puppeteer.default.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-gpu"],
  });

  const results = [];

  try {
    for (const device of DEVICES) {
      for (const path of PAGES) {
        const url = `${baseUrl.replace(/\/$/, "")}${path}`;
        const page = await browser.newPage();
        const consoleErrors = [];
        const failedRequests = [];

        page.on("console", (msg) => {
          if (msg.type() === "error") consoleErrors.push(msg.text());
        });
        page.on("requestfailed", (req) => {
          failedRequests.push({ url: req.url(), err: req.failure()?.errorText });
        });

        await page.setUserAgent(device.ua);
        await page.setViewport({
          width: device.width,
          height: device.height,
          deviceScaleFactor: device.dpr,
          isMobile: true,
          hasTouch: true,
        });

        let navError = null;
        const t0 = Date.now();
        try {
          const resp = await page.goto(url, { waitUntil: "networkidle2", timeout: 45000 });
          if (!resp) navError = "Sin respuesta HTTP";
          else if (resp.status() >= 400) navError = `HTTP ${resp.status()}`;
        } catch (e) {
          navError = e.message;
        }
        const loadMs = Date.now() - t0;

        const checks = await page.evaluate(collectPageChecks);

        await page.close();

        results.push({
          device: device.label,
          path,
          url,
          loadMs,
          navError,
          consoleErrors: consoleErrors.slice(0, 5),
          failedRequests: failedRequests.slice(0, 5),
          checks,
        });
      }
    }
  } finally {
    await browser.close();
  }

  return { results };
}

function printReport({ staticFindings, lighthouse, puppeteer, hub, invite, guests }) {
  console.log("\n══════════════════════════════════════════════════════");
  console.log("  MOBILE AUDIT — iOS + Android (Pixel / Samsung)");
  console.log("══════════════════════════════════════════════════════\n");

  console.log("## 1. Configuración estática (código)\n");
  for (const f of staticFindings) {
    const icon = f.level === "pass" ? "✅" : f.level === "warn" ? "⚠️" : "❌";
    console.log(`${icon} ${f.msg}`);
  }

  console.log("\n## 2. Lighthouse móvil (producción)\n");
  for (const [page, data] of Object.entries(lighthouse)) {
    console.log(`### ${page}`);
    if (data.error) {
      console.log(`  ❌ ${data.error}\n`);
      continue;
    }
    const s = data.scores;
    console.log(`  Performance: ${s.performance} | A11y: ${s.accessibility} | Best: ${s["best-practices"]} | SEO: ${s.seo}`);
    if (data.issues?.length) {
      console.log("  Problemas:");
      for (const i of data.issues) console.log(`    - ${i.title}${i.value ? ` (${i.value})` : ""}`);
    }
    console.log();
  }

  console.log("## 3. Emulación por dispositivo (Puppeteer)\n");
  if (puppeteer.error) {
    console.log(`❌ ${puppeteer.error}\n`);
    return;
  }

  for (const r of puppeteer.results) {
    const status = r.navError ? "❌" : r.checks.overflowX ? "⚠️" : "✅";
    console.log(`${status} ${r.device} → ${r.path}`);
    console.log(`   Carga: ${r.loadMs}ms | ${r.navError ?? `HTTP OK — "${r.checks.title}"`}`);
    if (r.checks.overflowX) console.log(`   ⚠️ Scroll horizontal: ${r.checks.scrollW}px > viewport ${r.checks.clientW}px`);
    if (r.checks.smallTapTargets > 0) console.log(`   ⚠️ ${r.checks.smallTapTargets} targets táctiles < 44×44px`);
    if (!r.checks.manifestLink) console.log("   ⚠️ Sin <link rel=manifest>");
    if (r.consoleErrors.length) console.log(`   ⚠️ Console errors: ${r.consoleErrors.join(" | ")}`);
    if (r.failedRequests.length) console.log(`   ⚠️ Requests fallidos: ${r.failedRequests.map((x) => x.url).join(", ")}`);
    console.log();
  }

  console.log("## 4. Hub autenticado (invitado real)\n");
  if (guests?.note && !guests.guestA) {
    console.log(`⚠️ ${guests.note}\n`);
    return;
  }
  console.log(`Invitados: A="${guests?.guestA ?? "—"}"${guests?.guestB ? ` | B="${guests.guestB}"` : ""} (fuente: ${guests?.source ?? "—"})\n`);

  if (!hub?.length) {
    console.log("⚠️ Sin resultados de hub\n");
    return;
  }

  for (const h of hub) {
    if (h.loginError) {
      console.log(`❌ ${h.device} — ${h.guestLabel}: login falló (${h.loginError})`);
      continue;
    }
    if (h.hubSkipped) {
      console.log(`⚠️ ${h.device} — ${h.guestLabel}: ${h.hubSkipped}`);
      console.log(`   Título: "${h.preHub?.title}"`);
      continue;
    }
    const status = h.checks.overflowX ? "⚠️" : "✅";
    console.log(`${status} ${h.device} — ${h.guestLabel} (${h.loadMs}ms)`);
    console.log(`   Party mode: ${h.checks.partyMode ? "sí" : "no"} | Bingo cartones: ${h.checks.bingoPages}`);
    for (const t of h.tabs) {
      if (!t.clicked) {
        console.log(`   ❌ Tab "${t.label}" no encontrado`);
        continue;
      }
      const flag = t.checks.overflowX ? "⚠️" : "✅";
      const extras = [];
      if (t.label === "Bingo" && t.checks.bingoPages) extras.push(`${t.checks.bingoPages} cartones`);
      if (t.label === "Galería" && t.checks.hasGallery) extras.push("galería OK");
      if (t.checks.smallTapTargets > 0) extras.push(`${t.checks.smallTapTargets} targets <44px`);
      console.log(`   ${flag} ${t.label}${extras.length ? ` — ${extras.join(", ")}` : ""}`);
    }
    if (h.consoleErrors.length) console.log(`   ⚠️ Console: ${h.consoleErrors.join(" | ")}`);
    console.log();
  }

  console.log("## 5. /invite funcional — 3 dispositivos (login + scroll + hub)\n");
  if (!invite?.length) {
    console.log("⚠️ Sin resultados de /invite (define MOBILE_AUDIT_GUEST_NAME o Supabase en .env.local)\n");
    return;
  }

  for (const row of invite) {
    if (row.loginError) {
      console.log(`❌ ${row.device} — login falló: ${row.loginError}`);
      continue;
    }
    const status = row.issues.length === 0 ? "✅" : "⚠️";
    console.log(`${status} ${row.device} — ${row.guestName} (${row.loadMs}ms, modo: ${row.inviteTop.mode})`);
    console.log(
      `   Countdown: ${row.inviteTop.countdownCells} celdas${row.inviteTop.countdownVisible ? " (visible)" : ""} | Hero: ${row.inviteTop.hero ? "sí" : "no"} | RSVP: ${row.inviteTop.rsvpSection ? "sí" : "no"}`
    );
    if (row.inviteTop.hubNavPresent) {
      console.log(`   Hub nav: ${row.inviteTop.navItems} tabs | scroll: ${row.scrollSteps} pasos`);
      for (const t of row.tabs) {
        const flag = !t.clicked ? "❌" : t.checks.overflowX ? "⚠️" : "✅";
        console.log(`   ${flag} Tab «${t.label}»${!t.clicked ? " — no encontrado" : ""}`);
      }
    } else if (row.inviteRsvpInView != null) {
      console.log(`   RSVP en viewport tras scroll: ${row.inviteRsvpInView ? "sí" : "no"}`);
    }
    if (row.issues.length) {
      for (const issue of row.issues) console.log(`   ⚠️ ${issue}`);
    }
    if (row.consoleErrors.length) console.log(`   ⚠️ Console: ${row.consoleErrors.join(" | ")}`);
    console.log();
  }
}

async function main() {
  console.log(`Auditoría móvil → ${BASE_URL}`);
  const env = loadEnvLocal();
  const guests = await resolveAuditGuests(env);
  const staticFindings = staticChecks();

  const lighthouse = {};
  const tmpDir = join(ROOT, ".mobile-audit");
  mkdirSync(tmpDir, { recursive: true });
  for (const page of PAGES) {
    const outJson = join(tmpDir, `lh-${page.slice(1)}.json`);
    lighthouse[page] = runLighthouse(`${BASE_URL}${page}`, outJson);
  }

  const puppeteer = await runPuppeteerChecks(BASE_URL);

  let hub = [];
  let invite = [];
  if (guests.guestA && !puppeteer.error) {
    let puppeteerMod;
    try {
      puppeteerMod = await import("puppeteer-core");
    } catch {
      puppeteerMod = null;
    }
    if (puppeteerMod && existsSync(CHROME)) {
      const browser = await puppeteerMod.default.launch({
        executablePath: CHROME,
        headless: true,
        args: ["--no-sandbox", "--disable-gpu"],
      });
      const iphone = DEVICES[0];
      try {
        for (const device of DEVICES) {
          invite.push(await runInviteDeviceAudit(browser, BASE_URL, guests.guestA, device));
        }
        if (guests.guestB && guests.guestB !== guests.guestA) {
          for (const device of DEVICES) {
            invite.push(
              await runInviteDeviceAudit(browser, BASE_URL, guests.guestB, {
                ...device,
                label: `${device.label} (hub)`,
              })
            );
          }
        }
        hub.push(await runHubAudit(browser, BASE_URL, guests.guestA, "Invitación A", iphone));
        if (guests.guestB && guests.guestB !== guests.guestA) {
          hub.push(await runHubAudit(browser, BASE_URL, guests.guestB, "Invitación B", iphone));
        }
      } finally {
        await browser.close();
      }
    }
  }

  const report = {
    baseUrl: BASE_URL,
    guests,
    staticFindings,
    lighthouse,
    puppeteer,
    hub,
    invite,
    at: new Date().toISOString(),
  };
  writeFileSync(join(ROOT, ".mobile-audit-report.json"), JSON.stringify(report, null, 2));

  printReport({ staticFindings, lighthouse, puppeteer, hub, invite, guests });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

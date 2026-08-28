#!/usr/bin/env node
/**
 * Genera iconos PWA y favicon desde public/logo-boda.svg.
 * Uso: npm run icons:pwa
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "public/logo-boda.svg");
const OUT_DIR = path.join(ROOT, "public/icons");
const APP_DIR = path.join(ROOT, "app");

const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };

const SIZES = [
  { name: "icon-32.png", size: 32, maskable: false },
  { name: "apple-touch-icon.png", size: 180, maskable: false },
  { name: "icon-192.png", size: 192, maskable: false },
  { name: "icon-512.png", size: 512, maskable: false },
  { name: "icon-maskable-512.png", size: 512, maskable: true },
];

async function renderIcon(size, maskable) {
  const svg = await readFile(SRC);
  const innerSize = maskable ? Math.round(size * 0.78) : Math.round(size * 0.88);
  const padding = Math.round((size - innerSize) / 2);

  const logo = await sharp(svg)
    .resize(innerSize, innerSize, { fit: "contain", background: WHITE })
    .png()
    .toBuffer();

  return sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: WHITE,
    },
  })
    .composite([{ input: logo, top: padding, left: padding }])
    .png()
    .toBuffer();
}

/** ICO mínimo (PNG embebido) para /favicon.ico en navegadores legacy. */
function pngToIco(pngBuffer) {
  const pngSize = pngBuffer.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);

  const entry = Buffer.alloc(16);
  entry[0] = 32;
  entry[1] = 32;
  entry[2] = 0;
  entry[3] = 0;
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(0, 6); // 0 = PNG embebido (Vista+)
  entry.writeUInt32LE(pngSize, 8);
  entry.writeUInt32LE(22, 12);

  return Buffer.concat([header, entry, pngBuffer]);
}

await mkdir(OUT_DIR, { recursive: true });

const rendered = new Map();

for (const { name, size, maskable } of SIZES) {
  const buffer = await renderIcon(size, maskable);
  rendered.set(name, buffer);
  const outPath = path.join(OUT_DIR, name);
  await sharp(buffer).toFile(outPath);
  console.log(`Wrote ${outPath}`);
}

const icon32 = rendered.get("icon-32.png");
const apple180 = rendered.get("apple-touch-icon.png");

await writeFile(path.join(APP_DIR, "icon.png"), icon32);
console.log(`Wrote ${path.join(APP_DIR, "icon.png")}`);

await writeFile(path.join(APP_DIR, "apple-icon.png"), apple180);
console.log(`Wrote ${path.join(APP_DIR, "apple-icon.png")}`);

const ico = pngToIco(icon32);
await writeFile(path.join(APP_DIR, "favicon.ico"), ico);
await writeFile(path.join(ROOT, "public/favicon.ico"), ico);
console.log(`Wrote ${path.join(APP_DIR, "favicon.ico")}`);
console.log(`Wrote ${path.join(ROOT, "public/favicon.ico")}`);

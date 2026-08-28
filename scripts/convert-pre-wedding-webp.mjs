#!/usr/bin/env node
/**
 * Convierte fotos pre-boda a WebP de alta calidad (sin redimensionar).
 *
 * Uso:
 *   node scripts/convert-pre-wedding-webp.mjs [carpeta-origen] [carpeta-destino]
 *
 * Por defecto:
 *   origen  → ../../.cursor/projects/.../assets (Javier_Bleixen-Pre-Wedding-*.png)
 *   destino → public/media/pre-wedding/
 */
import { mkdirSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

const DEFAULT_SRC =
  process.env.PRE_WEDDING_SRC ??
  join(
    process.env.HOME ?? "",
    ".cursor/projects/Users-javiervallejo-Documents-Websites-Wedding-site/assets"
  );
const DEFAULT_OUT = join(ROOT, "public/media/pre-wedding");

const srcDir = process.argv[2] ?? DEFAULT_SRC;
const outDir = process.argv[3] ?? DEFAULT_OUT;

function sortKey(filename) {
  const n = Number(filename.match(/Pre-Wedding-(\d+)/)?.[1] ?? 0);
  return n;
}

function cleanName(filename) {
  const n = filename.match(/Pre-Wedding-(\d+)/)?.[1];
  return n ? `pre-wedding-${String(n).padStart(2, "0")}.webp` : filename.replace(/\.[^.]+$/, ".webp");
}

if (!existsSync(srcDir)) {
  console.error("Carpeta origen no encontrada:", srcDir);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

const files = readdirSync(srcDir)
  .filter((f) => f.startsWith("Javier_Bleixen-Pre-Wedding-") && /\.(png|jpe?g)$/i.test(f))
  .sort((a, b) => sortKey(a) - sortKey(b));

if (files.length === 0) {
  console.error("No se encontraron fotos Javier_Bleixen-Pre-Wedding-* en", srcDir);
  process.exit(1);
}

const summary = [];

for (const file of files) {
  const inputPath = join(srcDir, file);
  const outputName = cleanName(file);
  const outputPath = join(outDir, outputName);

  const inputMeta = await sharp(inputPath).metadata();
  const inputStat = statSync(inputPath);

  await sharp(inputPath)
    .rotate()
    .webp({
      quality: 95,
      effort: 6,
      smartSubsample: false,
    })
    .toFile(outputPath);

  const outStat = statSync(outputPath);
  const outMeta = await sharp(outputPath).metadata();

  summary.push({
    file: outputName,
    from: `${inputMeta.width}×${inputMeta.height}`,
    to: `${outMeta.width}×${outMeta.height}`,
    inputKb: Math.round(inputStat.size / 1024),
    outputKb: Math.round(outStat.size / 1024),
  });
}

console.log(`\n✓ ${summary.length} fotos → ${outDir}\n`);
for (const row of summary) {
  const saved = row.inputKb - row.outputKb;
  const pct = row.inputKb > 0 ? Math.round((saved / row.inputKb) * 100) : 0;
  console.log(
    `${row.file.padEnd(22)} ${row.from}  ${String(row.inputKb).padStart(4)} KB → ${String(row.outputKb).padStart(4)} KB  (${pct >= 0 ? "-" : "+"}${Math.abs(pct)}%)`
  );
}

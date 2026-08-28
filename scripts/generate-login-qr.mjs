/**
 * QR permanente con logo centrado dentro del código (no encima del fondo).
 * URL fija: https://www.bleiydavo.com/login
 *
 * Uso: node scripts/generate-login-qr.mjs
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const LOGIN_URL = "https://www.bleiydavo.com/login";
const LOGO_PNG = path.join(ROOT, "public/images/logo-boda-bd.png");
const OUT_COMPOSITE = path.join(ROOT, "public/images/login-bd-qr.png");
const OUT_QR_ONLY = path.join(ROOT, "public/images/login-qr.png");

async function main() {
  const qrSize = 720;

  const qrBuffer = await QRCode.toBuffer(LOGIN_URL, {
    type: "png",
    width: qrSize,
    margin: 2,
    errorCorrectionLevel: "H",
    color: { dark: "#111111", light: "#ffffff" },
  });

  const logoMeta = await sharp(LOGO_PNG).metadata();
  const logoAspect = (logoMeta.width ?? 1) / (logoMeta.height ?? 1);

  const logoWidth = Math.round(qrSize * 0.24);
  const logoHeight = Math.round(logoWidth / logoAspect);
  const logoPadX = Math.round(logoWidth * 0.12);
  const logoPadY = Math.round(logoHeight * 0.12);
  const badgeWidth = logoWidth + logoPadX * 2;
  const badgeHeight = logoHeight + logoPadY * 2;

  const logoPng = await sharp(LOGO_PNG)
    .resize(logoWidth, logoHeight, {
      fit: "contain",
      background: { r: 255, g: 255, b: 255, alpha: 0 },
    })
    .png()
    .toBuffer();

  const badge = await sharp({
    create: {
      width: badgeWidth,
      height: badgeHeight,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .composite([{ input: logoPng, top: logoPadY, left: logoPadX }])
    .png()
    .toBuffer();

  const offsetX = Math.round((qrSize - badgeWidth) / 2);
  const offsetY = Math.round((qrSize - badgeHeight) / 2);

  await sharp(qrBuffer)
    .composite([{ input: badge, top: offsetY, left: offsetX }])
    .png()
    .toFile(OUT_COMPOSITE);

  await sharp(qrBuffer).png().toFile(OUT_QR_ONLY);

  console.log(`QR permanente → ${LOGIN_URL}`);
  console.log(`QR con logo centrado → ${OUT_COMPOSITE}`);
  console.log(`QR sin logo → ${OUT_QR_ONLY}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

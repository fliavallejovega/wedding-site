const MONTHS_ES = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"] as const;

/** Dimensiones del viewBox de /logo-boda.svg. */
const LOGO_INTRINSIC_W = 932;
const LOGO_INTRINSIC_H = 834;

export function getCaptureDateLabel(): string {
  const d = new Date();
  return `${d.getDate()} ${MONTHS_ES[d.getMonth()]} · ${d.getFullYear()}`;
}

export async function buildPostcard(
  source: HTMLVideoElement | HTMLImageElement,
  sourceWidth: number,
  sourceHeight: number,
  uploaderName: string,
  accentColor: string,
  badge?: string,
  /**
   * Relación de aspecto a la que recortar la fuente (ancho / alto).
   *
   * El visor de la cámara es un 4:3 con `object-fit: cover`, pero el stream no
   * siempre lo es (muchos Android caen al fallback `{ video: true }` y entregan
   * 16:9). Sin recorte, la postal guardaba franjas laterales que el invitado
   * nunca vio en el visor. Se pasa solo desde la captura en vivo; al elegir una
   * foto de la galería se conserva el encuadre original.
   */
  cropAspect?: number,
): Promise<Blob | null> {
  if (!sourceWidth || !sourceHeight) return null;

  // Recorte centrado para que la postal coincida con lo que muestra el visor.
  let sx = 0;
  let sy = 0;
  let sw = sourceWidth;
  let sh = sourceHeight;
  if (cropAspect && cropAspect > 0) {
    const current = sourceWidth / sourceHeight;
    if (current > cropAspect) {
      sw = Math.round(sourceHeight * cropAspect);
      sx = Math.round((sourceWidth - sw) / 2);
    } else if (current < cropAspect) {
      sh = Math.round(sourceWidth / cropAspect);
      sy = Math.round((sourceHeight - sh) / 2);
    }
  }

  // Cap to 1920px on the longest side — older iOS devices (≤ iOS 12) silently
  // return null from toBlob when the canvas exceeds ~16.7 Mpx.
  const MAX_SIDE = 1920;
  const scale = Math.min(1, MAX_SIDE / Math.max(sw, sh));
  const width = Math.max(1, Math.round(sw * scale));
  const height = Math.max(1, Math.round(sh * scale));

  const BORDER = Math.round(width * 0.05);
  const FOOTER = Math.round(width * 0.24);
  const cw = width + BORDER * 2;
  const ch = height + BORDER + FOOTER;

  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, cw, ch);

  ctx.drawImage(source, sx, sy, sw, sh, BORDER, BORDER, width, height);

  // Optional badge (e.g. "BINGO")
  if (badge) {
    const badgeFontSize = Math.round(BORDER * 0.55);
    ctx.font = `700 ${badgeFontSize}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    const badgeText = badge.toUpperCase();
    const textW = ctx.measureText(badgeText).width;
    const padH = Math.round(badgeFontSize * 0.42);
    const padW = Math.round(badgeFontSize * 0.7);
    const badgeW = textW + padW * 2;
    const badgeH = badgeFontSize + padH * 2;
    const bx = cw - BORDER - badgeW - Math.round(BORDER * 0.3);
    const by = BORDER + Math.round(BORDER * 0.3);
    const r = badgeH / 2;

    ctx.fillStyle = accentColor || "#8b7355";
    ctx.beginPath();
    ctx.moveTo(bx + r, by);
    ctx.lineTo(bx + badgeW - r, by);
    ctx.arcTo(bx + badgeW, by, bx + badgeW, by + badgeH, r);
    ctx.lineTo(bx + badgeW, by + badgeH - r);
    ctx.arcTo(bx + badgeW, by + badgeH, bx + badgeW - r, by + badgeH, r);
    ctx.lineTo(bx + r, by + badgeH);
    ctx.arcTo(bx, by + badgeH, bx, by + badgeH - r, r);
    ctx.lineTo(bx, by + r);
    ctx.arcTo(bx, by, bx + r, by, r);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(badgeText, bx + badgeW / 2, by + badgeH / 2);
  }

  // Logo + date footer
  const captureDate = getCaptureDateLabel();
  const dateSize = Math.round(FOOTER * 0.11);
  const logoDateGap = Math.round(FOOTER * 0.07);
  const svgAspect = LOGO_INTRINSIC_W / LOGO_INTRINSIC_H;
  const maxLogoH = FOOTER * 0.58;
  const maxLogoW = cw * 0.52;
  let logoW = maxLogoH * svgAspect;
  let logoH = maxLogoH;
  if (logoW > maxLogoW) { logoW = maxLogoW; logoH = maxLogoW / svgAspect; }
  const groupH = logoH + logoDateGap + dateSize;
  const groupY = height + BORDER + (FOOTER - groupH) / 2;
  const logoX = (cw - logoW) / 2;
  const logoY = groupY;
  const dateY = groupY + logoH + logoDateGap;

  try {
    const logo = await new Promise<HTMLImageElement>((res, rej) => {
      const img = new Image();
      // logo-boda.svg declara width/height al 100%, así que WebKit le calcula
      // un tamaño intrínseco de 0 y drawImage no pinta nada (sin lanzar error,
      // por lo que el fallback de texto tampoco entraba). Fijar píxeles del
      // viewBox le da un tamaño concreto en todos los motores.
      img.width = LOGO_INTRINSIC_W;
      img.height = LOGO_INTRINSIC_H;
      // Y si la petición se queda colgada, la postal no puede quedarse colgada
      // con ella: a los 4 s caemos al texto.
      const timer = setTimeout(() => rej(new Error("logo timeout")), 4_000);
      img.onload = () => { clearTimeout(timer); res(img); };
      img.onerror = () => { clearTimeout(timer); rej(new Error("logo error")); };
      img.src = "/logo-boda.svg";
    });
    ctx.drawImage(logo, logoX, logoY, logoW, logoH);
  } catch {
    ctx.font = `italic ${Math.round(FOOTER * 0.28)}px Georgia, serif`;
    ctx.fillStyle = accentColor || "#8b7355";
    ctx.globalAlpha = 0.82;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("Blei y Davo", cw / 2, logoY + logoH);
    ctx.globalAlpha = 1;
  }

  ctx.font = `${dateSize}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  ctx.fillStyle = "#111111";
  ctx.globalAlpha = 1;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(captureDate.toUpperCase(), cw / 2, dateY + dateSize);

  const nameSize = Math.round(FOOTER * 0.14);
  const creditX = cw - BORDER - 4;
  const creditY = height + BORDER + FOOTER - Math.round(FOOTER * 0.1);
  ctx.font = `italic ${nameSize}px Georgia, "Times New Roman", serif`;
  ctx.fillStyle = "#c0bbb6";
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(uploaderName, creditX, creditY);

  return encodeUnderLimit(canvas);
}

/**
 * El servidor rechaza por encima de MAX_UPLOAD_MB (10 MB por defecto) con un
 * 422, y desde el móvil eso se veía como "error al subir" sin más. La postal
 * ronda 1,5–3 MB, pero una cámara de 48 Mpx en un plano muy detallado puede
 * pasarse: si ocurre, bajamos calidad en vez de fallar.
 */
const TARGET_MAX_BYTES = 8 * 1024 * 1024;
const JPEG_QUALITIES = [0.97, 0.85, 0.72] as const;

function toBlobAsync(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
  });
}

async function encodeUnderLimit(canvas: HTMLCanvasElement): Promise<Blob | null> {
  let last: Blob | null = null;
  for (const quality of JPEG_QUALITIES) {
    const blob = await toBlobAsync(canvas, quality);
    if (!blob) return last;
    last = blob;
    if (blob.size <= TARGET_MAX_BYTES) return blob;
  }
  return last;
}

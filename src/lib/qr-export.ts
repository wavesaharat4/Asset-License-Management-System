export interface QrStickerMeta {
  asset_tag: string;
  name: string;
  serial_number: string;
  headerText?: string;
}

function getCardDimensions(qrWidth: number, qrHeight: number) {
  const padding = Math.max(16, Math.round(Math.min(qrWidth, qrHeight) * 0.1));
  const cardWidth = Math.max(qrWidth + padding * 2, 220);
  const cardHeight =
    padding + 18 + 12 + qrHeight + 14 + 22 + 18 + 16 + padding;
  return { padding, cardWidth, cardHeight };
}

export function svgElementToImage(
  svgEl: SVGSVGElement,
  qrWidth?: number,
  qrHeight?: number
): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    if (!clone.getAttribute("xmlns")) {
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    }
    if (qrWidth && qrHeight) {
      clone.setAttribute("width", String(qrWidth));
      clone.setAttribute("height", String(qrHeight));
      clone.setAttribute("preserveAspectRatio", "none");
    }
    const serialized = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([serialized], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to render QR SVG to image"));
    };
    img.src = url;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (
    trimmed.length > 1 &&
    ctx.measureText(`${trimmed}...`).width > maxWidth
  ) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

export function drawStickerCardOnCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  meta: QrStickerMeta,
  x: number,
  y: number,
  qrWidth: number,
  qrHeight: number
) {
  const { padding, cardWidth, cardHeight } = getCardDimensions(
    qrWidth,
    qrHeight
  );
  const centerX = x + cardWidth / 2;
  const maxTextWidth = cardWidth - padding * 2;

  ctx.save();

  // Card background and border
  drawRoundedRectPath(ctx, x, y, cardWidth, cardHeight, 12);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#cbd5e1";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Header label
  const headerY = y + padding + 9;
  ctx.fillStyle = "#64748b";
  ctx.font =
    '700 10px system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Thai", sans-serif';
  ctx.fillText(
    truncateText(
      ctx,
      (meta.headerText || "BANGKOK MSP · IT ASSET").toUpperCase(),
      maxTextWidth
    ),
    centerX,
    headerY
  );

  // QR image
  const qrX = x + (cardWidth - qrWidth) / 2;
  const qrY = y + padding + 18 + 12;
  ctx.drawImage(img, qrX, qrY, qrWidth, qrHeight);

  // Asset tag
  const tagY = qrY + qrHeight + 14 + 11;
  ctx.fillStyle = "#0f172a";
  ctx.font =
    '800 15px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.fillText(truncateText(ctx, meta.asset_tag, maxTextWidth), centerX, tagY);

  // Asset name
  const nameY = tagY + 20;
  ctx.fillStyle = "#334155";
  ctx.font =
    '600 11px system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Thai", sans-serif';
  ctx.fillText(truncateText(ctx, meta.name, maxTextWidth), centerX, nameY);

  // Serial number
  const snY = nameY + 17;
  ctx.fillStyle = "#64748b";
  ctx.font =
    '500 10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.fillText(
    truncateText(ctx, `S/N: ${meta.serial_number}`, maxTextWidth),
    centerX,
    snY
  );

  ctx.restore();
}

function triggerDownload(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadQrStickerPng(
  svgEl: SVGSVGElement,
  meta: QrStickerMeta,
  qrWidth: number,
  qrHeight: number
): Promise<void> {
  const img = await svgElementToImage(svgEl, qrWidth, qrHeight);
  const { cardWidth, cardHeight } = getCardDimensions(qrWidth, qrHeight);
  const scale = 2;

  const canvas = document.createElement("canvas");
  canvas.width = cardWidth * scale;
  canvas.height = cardHeight * scale;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context is not available");

  ctx.scale(scale, scale);
  drawStickerCardOnCanvas(ctx, img, meta, 0, 0, qrWidth, qrHeight);

  const safeTag = meta.asset_tag.replace(/[^a-zA-Z0-9_-]/g, "_");
  triggerDownload(
    canvas.toDataURL("image/png"),
    `${safeTag}-qr-${qrWidth}x${qrHeight}px.png`
  );
}

export async function downloadQrSheetPng(
  items: Array<{ svgEl: SVGSVGElement; meta: QrStickerMeta }>,
  qrWidth: number,
  qrHeight: number,
  cols?: number
): Promise<void> {
  if (items.length === 0) return;

  const colCount = cols ?? (qrWidth > 200 ? 2 : 3);
  const effectiveCols = Math.min(colCount, items.length);
  const rows = Math.ceil(items.length / effectiveCols);
  const gap = 20;
  const margin = 24;
  const { cardWidth, cardHeight } = getCardDimensions(qrWidth, qrHeight);

  const totalWidth =
    margin * 2 +
    effectiveCols * cardWidth +
    Math.max(0, effectiveCols - 1) * gap;
  const totalHeight =
    margin * 2 + rows * cardHeight + Math.max(0, rows - 1) * gap;
  const scale = 2;

  const canvas = document.createElement("canvas");
  canvas.width = totalWidth * scale;
  canvas.height = totalHeight * scale;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context is not available");

  ctx.scale(scale, scale);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, totalWidth, totalHeight);

  const images = await Promise.all(
    items.map((item) => svgElementToImage(item.svgEl, qrWidth, qrHeight))
  );

  items.forEach((item, index) => {
    const col = index % effectiveCols;
    const row = Math.floor(index / effectiveCols);
    const x = margin + col * (cardWidth + gap);
    const y = margin + row * (cardHeight + gap);
    drawStickerCardOnCanvas(
      ctx,
      images[index],
      item.meta,
      x,
      y,
      qrWidth,
      qrHeight
    );
  });

  triggerDownload(
    canvas.toDataURL("image/png"),
    `qr-stickers-sheet-${items.length}items-${qrWidth}x${qrHeight}px.png`
  );
}

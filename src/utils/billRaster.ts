/**
 * Petpooja-style bill canvas → ESC/POS raster (GS v 0).
 *
 * Pixel-absolute layout (measureText + fixed X). No fillText maxWidth.
 * Canvas is 1:1 device pixels (576 @ 80mm) — no devicePixelRatio / CSS scale.
 */

const GS = 0x1d;

/** Balanced threshold — dark enough, not blotchy. */
const RASTER_LUM_THRESHOLD = 120;

/** Latin / Petpooja look for English bill body. */
const LATIN_FONT_FAMILY =
  'Helvetica, Arial, "Nimbus Sans", sans-serif';

/**
 * Gujarati (and other Indic) — Noto first so conjuncts/matras shape correctly.
 * System fallbacks for offline / macOS / Windows.
 */
const INDIC_FONT_FAMILY =
  '"Noto Sans Gujarati", "Gujarati Sangam MN", "Nirmala UI", "Lohit Gujarati", Helvetica, Arial, sans-serif';

/** Devanagari + Gujarati blocks — must not be drawn per code-point. */
function hasIndicScript(text: string): boolean {
  return /[\u0900-\u097F\u0A80-\u0AFF]/.test(text);
}

/** Wait for Noto Sans Gujarati before canvas print (footer message). */
export async function ensureBillFontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  try {
    await Promise.all([
      document.fonts.load('400 24px "Noto Sans Gujarati"'),
      document.fonts.load('600 24px "Noto Sans Gujarati"'),
      document.fonts.load('700 26px "Noto Sans Gujarati"'),
      document.fonts.ready,
    ]);
  } catch {
    // System Indic fonts still used as fallback
  }
}

export function rasterWidthForPaper(paperMm: 58 | 80): number {
  return paperMm === 58 ? 384 : 576;
}

export function canvasToEscPosRaster(
  canvas: HTMLCanvasElement,
  options?: { maxChunkHeight?: number },
): Uint8Array {
  const maxChunk = options?.maxChunkHeight ?? 800;
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not available');

  const chunks: Uint8Array[] = [];
  chunks.push(new Uint8Array([0x1b, 0x40]));
  chunks.push(new Uint8Array([0x1b, 0x61, 0x01]));

  for (let y0 = 0; y0 < height; y0 += maxChunk) {
    const h = Math.min(maxChunk, height - y0);
    const slice = document.createElement('canvas');
    slice.width = width;
    slice.height = h;
    const sctx = slice.getContext('2d');
    if (!sctx) throw new Error('Canvas 2D not available');
    sctx.imageSmoothingEnabled = false;
    sctx.drawImage(canvas, 0, y0, width, h, 0, 0, width, h);
    chunks.push(encodeRasterGsV0(sctx, width, h));
  }

  chunks.push(new Uint8Array([0x1b, 0x64, 0x04, GS, 0x56, 0x00]));

  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

function encodeRasterGsV0(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): Uint8Array {
  const imageData = ctx.getImageData(0, 0, width, height);
  const bytesPerRow = Math.ceil(width / 8);
  const data = new Uint8Array(bytesPerRow * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const r = imageData.data[i];
      const g = imageData.data[i + 1];
      const b = imageData.data[i + 2];
      const a = imageData.data[i + 3];
      const lum = (r + g + b) / 3;
      if (a > 128 && lum < RASTER_LUM_THRESHOLD) {
        data[y * bytesPerRow + (x >> 3)] |= 0x80 >> (x & 7);
      }
    }
  }

  const header = new Uint8Array([
    GS,
    0x76,
    0x30,
    0x00,
    bytesPerRow & 0xff,
    (bytesPerRow >> 8) & 0xff,
    height & 0xff,
    (height >> 8) & 0xff,
  ]);
  const out = new Uint8Array(header.length + data.length);
  out.set(header, 0);
  out.set(data, header.length);
  return out;
}

export type RasterTextSize =
  | 'title'
  | 'subtitle'
  | 'normal'
  | 'item'
  | 'kotItem'
  | 'token'
  | 'grand'
  | 'tall';

export type RasterFontWeight = 200 | 400 | 500 | 560 | 600;

export type RasterColumnCell = {
  text: string;
  bold?: boolean;
  /** Weight 500 — lighter than semibold 600. */
  lightBold?: boolean;
  align?: 'left' | 'center' | 'right';
};

export type RasterReceiptLine =
  | {
    kind: 'text';
    text: string;
    align: 'left' | 'center';
    bold?: boolean;
    lightBold?: boolean;
    /** Weight 400 (regular) — e.g. KOT biller. */
    regular?: boolean;
    size?: RasterTextSize;
    font?: 'a' | 'b';
  }
  | {
    kind: 'pair';
    left: string;
    right: string;
    rightLabel?: string;
    leftBold?: boolean;
    rightBold?: boolean;
    rightLabelBold?: boolean;
    size?: RasterTextSize;
    font?: 'a' | 'b';
    layout?: 'spread' | 'totals' | 'totalsSplit';
  }
  | {
    kind: 'columns';
    widths: number[];
    cells: RasterColumnCell[];
    bold?: boolean;
    /** `kotItem` = KOT-only 26px light-bold rows (bill stays on `item` / `normal`). */
    size?: 'normal' | 'item' | 'kotItem';
    font?: 'a' | 'b';
  }
  | { kind: 'box'; lines: string[] }
  | { kind: 'sep'; thick?: boolean }
  /** Short centered dashed rule (under FSSAI) — solid black dashes. */
  | { kind: 'dots' };

export type RasterBillLine = RasterReceiptLine;

type SizeRole =
  | 'title'
  | 'subtitle'
  | 'normal'
  | 'item'
  | 'kotItem'
  | 'token'
  | 'grand'
  | 'small';

/** Petpooja-calibrated sizes @ 203 DPI (80mm = 576 CSS/device px, 1:1). */
function petpoojaSizes(paperMm: 58 | 80): Record<SizeRole, number> {
  if (paperMm === 58) {
    return {
      title: 30,
      subtitle: 24,
      normal: 22,
      item: 22,
      kotItem: 24, // KOT item / header
      token: 18, // not updated 
      grand: 26, // not updated
      small: 24,
    };
  }
  return {
    title: 36, // restaurant name
    subtitle: 28, // address / phone / GST
    normal: 26, // date / cashier / totals
    item: 26, // bill item rows
    kotItem: 28, // KOT item / column header
    token: 22, // Token No. (light bold / semibold) //not udated
    grand: 30, // Grand Total (bold) //not updated
    small: 28, // Round off / FSSAI / modifiers
  };
}

function resolveTextRole(
  size?: RasterTextSize,
  font?: 'a' | 'b',
): SizeRole {
  if (font === 'b') return 'small';
  if (size === 'title') return 'title';
  if (size === 'subtitle') return 'subtitle';
  if (size === 'item') return 'item';
  if (size === 'kotItem') return 'kotItem';
  if (size === 'token') return 'token';
  if (size === 'grand' || size === 'tall') return 'grand';
  return 'normal';
}

/** Bill: Item 53% | Qty 9% | Price 16% | Amount 22%. */
const COL_FRAC = [0.53, 0.09, 0.16, 0.22] as const;
/** KOT: Item 48% | Special Note 37% | Qty 15%. */
const KOT_COL_FRAC = [0.48, 0.37, 0.15] as const;

/** Comfortable tracking for address, customer, bill meta, FSSAI, Gujarati footer. */
const BODY_LETTER_SPACING = 1;

type Ctx2D = CanvasRenderingContext2D & { letterSpacing?: string };

function supportsCanvasLetterSpacing(ctx: CanvasRenderingContext2D): boolean {
  return typeof (ctx as Ctx2D).letterSpacing === 'string';
}

function setCanvasLetterSpacing(
  ctx: CanvasRenderingContext2D,
  px: number,
) {
  if (supportsCanvasLetterSpacing(ctx)) {
    (ctx as Ctx2D).letterSpacing = px ? `${px}px` : '0px';
  }
}

/** Split into grapheme clusters (fallback when canvas letterSpacing missing). */
function graphemeClusters(text: string): string[] {
  if (
    typeof Intl !== 'undefined' &&
    typeof Intl.Segmenter === 'function'
  ) {
    return [
      ...new Intl.Segmenter('gu', { granularity: 'grapheme' }).segment(text),
    ].map((s) => s.segment);
  }
  return Array.from(text);
}

function measureTextWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacing = 0,
): number {
  if (!text) return 0;
  if (!letterSpacing) return ctx.measureText(text).width;
  // Native canvas letterSpacing keeps Gujarati shaping + correct width
  if (supportsCanvasLetterSpacing(ctx)) {
    setCanvasLetterSpacing(ctx, letterSpacing);
    const w = ctx.measureText(text).width;
    setCanvasLetterSpacing(ctx, 0);
    return w;
  }
  const parts = hasIndicScript(text)
    ? graphemeClusters(text)
    : Array.from(text);
  if (parts.length <= 1) return ctx.measureText(text).width;
  let width = 0;
  for (let i = 0; i < parts.length; i += 1) {
    width += ctx.measureText(parts[i]).width;
    if (i < parts.length - 1) width += letterSpacing;
  }
  return width;
}

function wrapByMeasure(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  letterSpacing = 0,
): string[] {
  const raw = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!raw) return [''];
  if (maxWidth <= 0) return [raw];
  if (measureTextWidth(ctx, raw, letterSpacing) <= maxWidth) return [raw];

  const words = raw.split(' ');
  const lines: string[] = [];
  let current = '';

  const pushHard = (word: string) => {
    // Gujarati: break on grapheme clusters so matras stay with base letters
    if (
      hasIndicScript(word) &&
      typeof Intl !== 'undefined' &&
      typeof Intl.Segmenter === 'function'
    ) {
      const segs = [
        ...new Intl.Segmenter('gu', { granularity: 'grapheme' }).segment(word),
      ].map((s) => s.segment);
      let chunk = '';
      for (const g of segs) {
        const next = chunk + g;
        if (measureTextWidth(ctx, next, letterSpacing) <= maxWidth) {
          chunk = next;
        } else {
          if (chunk) lines.push(chunk);
          chunk = g;
        }
      }
      if (chunk) lines.push(chunk);
      return;
    }
    let rest = word;
    while (rest.length) {
      let fit = 1;
      while (
        fit < rest.length &&
        measureTextWidth(ctx, rest.slice(0, fit + 1), letterSpacing) <=
        maxWidth
      ) {
        fit += 1;
      }
      lines.push(rest.slice(0, fit));
      rest = rest.slice(fit);
    }
  };

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (measureTextWidth(ctx, next, letterSpacing) <= maxWidth) {
      current = next;
      continue;
    }
    if (current) lines.push(current);
    if (measureTextWidth(ctx, word, letterSpacing) <= maxWidth) {
      current = word;
    } else {
      pushHard(word);
      current = '';
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

/** Draw receipt lines onto a canvas for thermal raster print. */
export function renderReceiptLinesToCanvas(
  lines: RasterReceiptLine[],
  paperMm: 58 | 80,
): HTMLCanvasElement {
  const imgWidth = rasterWidthForPaper(paperMm);
  // Side margins — 16px left + 16px right
  const padX = 16;
  const contentWidth = imgWidth - padX * 2;
  const rightEdge = padX + contentWidth;
  const sizes = petpoojaSizes(paperMm);
  const body = sizes.normal;

  // Clear gaps between rows/sections (reduces cramped “glitch” look)
  const lh = (
    px: number,
    role: 'item' | 'sep' | 'body' | 'grand' | 'header' = 'body',
  ) => {
    if (role === 'header') return Math.round(px * 1.28);
    if (role === 'item') return Math.round(px * 1.8);
    if (role === 'sep') return Math.max(18, Math.round(px * 0.95));
    if (role === 'grand') return Math.round(px * 1.4);
    return Math.round(px * 1.32);
  };

  const fontSpec = (
    size: number,
    weight: RasterFontWeight = 200,
    indic = false,
  ) => {
    // Noto Sans Gujarati: map ultra-light → Regular
    const w = indic ? (weight <= 200 ? 400 : weight >= 500 ? weight : 400) : weight;
    const family = indic ? INDIC_FONT_FAMILY : LATIN_FONT_FAMILY;
    return `${w} ${size}px ${family}`;
  };

  const columnSize = (line: Extract<RasterReceiptLine, { kind: 'columns' }>) => {
    if (line.size === 'kotItem') return sizes.kotItem;
    if (line.font === 'b') return sizes.small;
    if (line.size === 'item') return sizes.item;
    return body;
  };

  const cellWeight = (
    cell?: RasterColumnCell,
    lineBold?: boolean,
    kot = false,
  ): RasterFontWeight => {
    if (cell?.lightBold) return 500;
    if (cell?.bold === true || lineBold) return kot ? 560 : 600;
    // KOT special-note / empty cells — regular 400
    if (kot) return 400;
    return 200;
  };

  /** Pixel columns — bill 4-col or KOT 3-col. */
  const layoutColumns = (line: Extract<RasterReceiptLine, { kind: 'columns' }>) => {
    const kot = line.size === 'kotItem' || line.cells.length === 3;
    const frac = kot ? KOT_COL_FRAC : COL_FRAC;
    const n = frac.length;
    const widths = frac.map((f) => Math.round(contentWidth * f));
    widths[0] = contentWidth - widths.slice(1).reduce((a, b) => a + b, 0);
    const left = [padX];
    for (let i = 1; i < n; i += 1) {
      left.push(left[i - 1] + widths[i - 1]);
    }
    return { widths, left, n, kot };
  };

  const amountCol = Math.round(contentWidth * COL_FRAC[3]);
  const moneyLabelGap = 6;

  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) throw new Error('Canvas 2D not available');

  const resolveWeight = (
    bold?: boolean,
    role?: SizeRole,
    opts?: { lightBold?: boolean; regular?: boolean },
  ): RasterFontWeight => {
    if (opts?.lightBold) return 500;
    if (opts?.regular) return 400;
    // Address / phone / GST — always semibold
    if (role === 'subtitle') return 600;
    if (!bold) {
      // KOT body lines (biller already uses regular flag; kotItem default 400)
      if (role === 'kotItem') return 400;
      return 200; // extra light
    }
    if (role === 'token') return 500; // light bold
    return 600;
  };

  const setFont = (
    c: CanvasRenderingContext2D,
    size: number,
    weight: RasterFontWeight = 200,
    indic = false,
  ) => {
    c.font = fontSpec(size, weight, indic);
  };

  const measureWrap = (
    text: string,
    size: number,
    weight: RasterFontWeight,
    maxW: number,
    letterSpacing = 0,
  ) => {
    const indic = hasIndicScript(text);
    setFont(probe, size, weight, indic);
    return wrapByMeasure(probe, text, maxW, letterSpacing);
  };

  const letterSpacingFor = (role?: SizeRole) =>
    role === 'subtitle' ||
      role === 'small' ||
      role === 'normal' ||
      role === 'kotItem'
      ? BODY_LETTER_SPACING
      : 0;

  /** Keep row height; center glyph/rule inside it (even space above/below). */
  const vCenterInRow = (atY: number, rowH: number, contentH: number) =>
    atY + Math.max(0, Math.floor((rowH - contentH) / 2));

  const lineAdvance = (line: RasterReceiptLine): number => {
    if (line.kind === 'sep') return lh(body, 'sep');
    if (line.kind === 'dots') return Math.max(18, Math.round(body * 0.9));
    if (line.kind === 'pair') {
      const role = resolveTextRole(line.size, line.font);
      return lh(sizes[role], role === 'grand' ? 'grand' : 'body');
    }
    if (line.kind === 'box') {
      const pad = 2;
      const inner = Math.max(1, line.lines.length) * lh(body);
      return inner + pad * 2 + 8;
    }
    if (line.kind === 'columns') {
      const size = columnSize(line);
      const { widths, kot } = layoutColumns(line);
      const itemWeight = cellWeight(line.cells[0], line.bold, kot);
      const itemText = line.cells[0]?.text || '';
      const tracking = kot ? BODY_LETTER_SPACING : 0;
      const wraps = measureWrap(
        itemText,
        size,
        itemWeight,
        widths[0] - 2,
        tracking,
      );
      const step = lh(size, kot ? 'body' : 'item');
      const indic = hasIndicScript(itemText);
      return wraps.length * (indic ? Math.round(step * 1.15) : step);
    }
    const role = resolveTextRole(line.size, line.font);
    const size = sizes[role];
    const wraps = measureWrap(
      line.text,
      size,
      resolveWeight(line.bold, role, {
        lightBold: 'lightBold' in line ? line.lightBold : undefined,
        regular: 'regular' in line ? line.regular : undefined,
      }),
      contentWidth,
      letterSpacingFor(role),
    );
    const headerish = role === 'title' || role === 'subtitle';
    const indic = hasIndicScript(line.text);
    // Extra line-height so Gujarati matras/descenders don’t clip
    const base = lh(
      size,
      role === 'grand' ? 'grand' : headerish ? 'header' : 'body',
    );
    return wraps.length * (indic ? Math.round(base * 1.2) : base);
  };

  let height = 10;
  for (const line of lines) height += lineAdvance(line);
  height += 20;

  // Integer pixel canvas — no DPR scaling (avoids soft/blurry glyphs)
  const canvas = document.createElement('canvas');
  canvas.width = imgWidth;
  canvas.height = Math.max(Math.ceil(height), 32);
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas 2D not available');

  ctx.imageSmoothingEnabled = false;
  const ctxAny = ctx as CanvasRenderingContext2D & {
    textRendering?: string;
  };
  if (typeof ctxAny.textRendering === 'string') {
    ctxAny.textRendering = 'geometricPrecision';
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, imgWidth, canvas.height);
  ctx.fillStyle = '#000000';
  ctx.textBaseline = 'top';

  /**
   * Absolute draw — single pass.
   * Extra-light 200 · Token light-bold 500 · emphasis 600.
   */
  const fill = (
    text: string,
    x: number,
    y: number,
    size: number,
    weight: RasterFontWeight,
    align: CanvasTextAlign,
    letterSpacing = 0,
  ) => {
    if (!text) return;
    const iy = Math.round(y);
    const indic = hasIndicScript(text);
    setFont(ctx, size, weight, indic);
    ctx.fillStyle = '#000000';

    // Prefer native letterSpacing so multi-line centered + Gujarati stay correct
    if (letterSpacing && supportsCanvasLetterSpacing(ctx)) {
      setCanvasLetterSpacing(ctx, letterSpacing);
      ctx.textAlign = align;
      ctx.fillText(text, Math.round(x), iy);
      setCanvasLetterSpacing(ctx, 0);
      return;
    }

    if (!letterSpacing) {
      ctx.textAlign = align;
      ctx.fillText(text, Math.round(x), iy);
      return;
    }

    // Fallback: Latin per code-point · Gujarati per grapheme
    const parts = indic ? graphemeClusters(text) : Array.from(text);
    const totalW = measureTextWidth(ctx, text, letterSpacing);
    let cx =
      align === 'center'
        ? x - totalW / 2
        : align === 'right'
          ? x - totalW
          : x;
    ctx.textAlign = 'left';
    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i];
      ctx.fillText(part, Math.round(cx), iy);
      cx += ctx.measureText(part).width + letterSpacing;
    }
  };

  /** Solid rule — vertically centered in band (even space above/below the line). */
  const drawSepLine = (_thick: boolean, atY: number) => {
    ctx.fillStyle = '#000000';
    const band = lh(body, 'sep');
    const ruleH = 3;
    const mid = atY + Math.floor((band - ruleH) / 2);
    ctx.fillRect(padX, mid, contentWidth, ruleH);
  };

  /** Short dashed rule under FSSAI — vertically centered in its band. */
  const drawDotsLine = (atY: number) => {
    const band = Math.max(18, Math.round(body * 0.9));
    const dashW = 7;
    const gap = 7;
    const ruleH = 3;
    const mid = atY + Math.floor((band - ruleH) / 2);
    const maxW = Math.round(contentWidth * 0.48);
    const unit = dashW + gap;
    let count = Math.max(5, Math.floor((maxW + gap) / unit));
    if (count % 2 === 0) count -= 1;
    const totalW = count * dashW + (count - 1) * gap;
    const startX = padX + Math.round((contentWidth - totalW) / 2);
    ctx.fillStyle = '#000000';
    for (let i = 0; i < count; i += 1) {
      ctx.fillRect(startX + i * unit, mid, dashW, ruleH);
    }
  };

  const drawTotalsMoney = (
    label: string,
    amount: string,
    atY: number,
    size: number,
    labelBold: boolean,
    amountBold: boolean,
    role?: SizeRole,
    rowH?: number,
  ) => {
    const tracking = letterSpacingFor(role);
    const ty =
      rowH != null ? vCenterInRow(atY, rowH, size) : atY;
    const labelRight = rightEdge - amountCol - moneyLabelGap;
    if (label) {
      fill(
        label,
        labelRight,
        ty,
        size,
        resolveWeight(labelBold, role),
        'right',
        tracking,
      );
    }
    if (amount) {
      fill(
        amount,
        rightEdge,
        ty,
        size,
        resolveWeight(amountBold, role),
        'right',
        tracking,
      );
    }
  };

  let y = 10;

  for (const line of lines) {
    if (line.kind === 'sep') {
      drawSepLine(!!line.thick, y);
      y += lh(body, 'sep');
      continue;
    }

    if (line.kind === 'dots') {
      drawDotsLine(y);
      y += Math.max(18, Math.round(body * 0.9));
      continue;
    }

    if (line.kind === 'box') {
      const pad = 4;
      const textH = Math.max(1, line.lines.length) * lh(body);
      const boxH = textH + pad * 2;
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1;
      ctx.strokeRect(
        Math.round(padX) + 0.5,
        Math.round(y) + 0.5,
        contentWidth - 1,
        boxH - 1,
      );
      let ty = y + pad;
      for (const t of line.lines) {
        fill(t, padX + pad, ty, body, 200, 'left');
        ty += lh(body);
      }
      y += boxH + 6;
      continue;
    }

    if (line.kind === 'pair') {
      const role = resolveTextRole(line.size, line.font);
      const size = sizes[role];
      const tracking = letterSpacingFor(role);
      const leftBold = !!line.leftBold || role === 'grand';
      const rightBold = !!line.rightBold || role === 'grand';
      const rowH = lh(size, role === 'grand' ? 'grand' : 'body');
      const ty = vCenterInRow(y, rowH, size);

      if (line.layout === 'totals') {
        drawTotalsMoney(
          line.left,
          line.right,
          y,
          size,
          leftBold,
          rightBold,
          role,
          rowH,
        );
      } else if (line.layout === 'totalsSplit') {
        fill(
          line.left,
          padX,
          ty,
          size,
          resolveWeight(leftBold, role),
          'left',
          tracking,
        );
        drawTotalsMoney(
          line.rightLabel || '',
          line.right,
          y,
          size,
          !!line.rightLabelBold || role === 'grand',
          rightBold,
          role,
          rowH,
        );
      } else {
        fill(
          line.left,
          padX,
          ty,
          size,
          resolveWeight(leftBold, role),
          'left',
          tracking,
        );
        fill(
          line.right,
          rightEdge,
          ty,
          size,
          resolveWeight(rightBold, role),
          'right',
          tracking,
        );
      }
      y += rowH;
      continue;
    }

    if (line.kind === 'columns') {
      const size = columnSize(line);
      const { widths, left, n, kot } = layoutColumns(line);
      const itemWeight = cellWeight(line.cells[0], line.bold, kot);
      const itemText = line.cells[0]?.text || '';
      const tracking = kot ? BODY_LETTER_SPACING : 0;
      const nameLines = measureWrap(
        itemText,
        size,
        itemWeight,
        widths[0] - 2,
        tracking,
      );
      const step = lh(size, kot ? 'body' : 'item');
      const itemIndic = hasIndicScript(itemText);
      const rowStep = itemIndic ? Math.round(step * 1.15) : step;

      for (let row = 0; row < nameLines.length; row += 1) {
        const atY = y + row * rowStep;
        const ty = vCenterInRow(atY, rowStep, size);
        const c0 = line.cells[0];
        const a0 = c0?.align || 'left';
        const x0 =
          a0 === 'center'
            ? left[0] + widths[0] / 2
            : a0 === 'right'
              ? left[0] + widths[0] - 1
              : left[0];
        fill(nameLines[row], x0, ty, size, itemWeight, a0, tracking);
        if (row === 0) {
          for (let i = 1; i < n; i += 1) {
            const cell = line.cells[i];
            if (!cell?.text) continue;
            const align = cell.align || (kot ? 'center' : 'right');
            const x =
              align === 'center'
                ? left[i] + widths[i] / 2
                : align === 'right'
                  ? left[i] + widths[i] - 1
                  : left[i];
            fill(
              cell.text,
              x,
              ty,
              size,
              cellWeight(cell, line.bold, kot),
              align,
              tracking,
            );
          }
        }
      }
      y += nameLines.length * rowStep;
      continue;
    }

    const role = resolveTextRole(line.size, line.font);
    const size = sizes[role];
    const weight = resolveWeight(line.bold, role, {
      lightBold: line.lightBold,
      regular: line.regular,
    });
    const tracking = letterSpacingFor(role);
    const wraps = measureWrap(
      line.text,
      size,
      weight,
      contentWidth,
      tracking,
    );
    const headerish = role === 'title' || role === 'subtitle';
    const indic = hasIndicScript(line.text);
    const stepBase = lh(
      size,
      role === 'grand' ? 'grand' : headerish ? 'header' : 'body',
    );
    const step = indic ? Math.round(stepBase * 1.2) : stepBase;

    for (let i = 0; i < wraps.length; i += 1) {
      const atY = y + i * step;
      const ty = vCenterInRow(atY, step, size);
      if (line.align === 'center') {
        fill(
          wraps[i],
          padX + contentWidth / 2,
          ty,
          size,
          weight,
          'center',
          tracking,
        );
      } else {
        fill(wraps[i], padX, ty, size, weight, 'left', tracking);
      }
    }
    y += wraps.length * step;
  }

  return canvas;
}

export const renderBillLinesToCanvas = renderReceiptLinesToCanvas;

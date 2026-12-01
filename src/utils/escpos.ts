/** ESC/POS helpers for thermal printers (80 mm / 58 mm). */

const ESC = 0x1b;
const FS = 0x1c;
const GS = 0x1d;

export type PaperWidth = 58 | 80;

export function charsPerLine(paperWidth: PaperWidth = 80): number {
  return paperWidth === 58 ? 32 : 48;
}

export class EscPosWriter {
  private bytes: number[] = [];

  raw(data: number[] | Uint8Array): this {
    for (const byte of data) this.bytes.push(byte);
    return this;
  }

  /** Full reset + Western charset (GP/Epson compatible). */
  init(): this {
    return this.raw([
      ESC,
      0x40, // initialize
      ESC,
      0x52,
      0x00, // USA charset
      ESC,
      0x74,
      0x00, // PC437 code page
      FS,
      0x2e, // cancel Chinese mode (GPrinter)
    ]);
  }

  align(mode: 'left' | 'center' | 'right'): this {
    const map = { left: 0, center: 1, right: 2 };
    return this.raw([ESC, 0x61, map[mode]]);
  }

  bold(on = true): this {
    return this.raw([ESC, 0x45, on ? 1 : 0]);
  }

  textSize(widthHeight = 0x00): this {
    return this.raw([GS, 0x21, widthHeight]);
  }

  normalStyle(): this {
    return this.bold(false).textSize(0x00);
  }

  text(value: string): this {
    for (let i = 0; i < value.length; i += 1) {
      const code = value.charCodeAt(i);
      // ASCII printable + common Latin-1 only (avoid UTF-8 multi-byte confusing firmware).
      if (code >= 0x20 && code <= 0x7e) {
        this.bytes.push(code);
      } else if (code >= 0xa0 && code <= 0xff) {
        this.bytes.push(code);
      } else if (code === 0x0a || code === 0x0d) {
        // skip — use line() for breaks
      } else if (code > 0xff) {
        this.bytes.push(0x3f); // '?'
      } else {
        this.bytes.push(code);
      }
    }
    return this;
  }

  /** Thermal printers expect CR+LF line endings. */
  line(value = ''): this {
    if (value) this.text(value);
    this.bytes.push(0x0d, 0x0a);
    return this;
  }

  separator(width: number): this {
    return this.line('-'.repeat(Math.min(width, 48)));
  }

  feed(lines = 3): this {
    return this.raw([ESC, 0x64, Math.min(255, lines)]);
  }

  cut(): this {
    return this.raw([GS, 0x56, 0x00]);
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.bytes);
  }
}

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function padColumns(
  cols: [string, string, string],
  widths: [number, number, number],
): string {
  const [a, b, c] = cols;
  const [wa, wb, wc] = widths;
  return (
    a.slice(0, wa).padEnd(wa) +
    b.slice(0, wb).padEnd(wb) +
    c.slice(0, wc).padStart(wc)
  );
}

/** Center-align text within a fixed column width (for KOT Special Note / Qty). */
export function centerPad(text: string, width: number): string {
  const t = String(text ?? '').slice(0, Math.max(0, width));
  const pad = Math.max(0, width - t.length);
  const left = Math.floor(pad / 2);
  const right = pad - left;
  return `${' '.repeat(left)}${t}${' '.repeat(right)}`;
}

/**
 * Wrap text to fit a column width (word-aware). Long words are hard-split.
 * Used so Special Note prints in full across multiple lines.
 */
export function wrapText(text: string, width: number): string[] {
  const raw = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!raw) return [''];
  if (width <= 0) return [raw];
  if (raw.length <= width) return [raw];

  const words = raw.split(' ');
  const lines: string[] = [];
  let current = '';

  const pushHard = (word: string) => {
    for (let i = 0; i < word.length; i += width) {
      lines.push(word.slice(i, i + width));
    }
  };

  for (const word of words) {
    if (word.length > width) {
      if (current) {
        lines.push(current);
        current = '';
      }
      pushHard(word);
      continue;
    }
    const next = current ? `${current} ${word}` : word;
    if (next.length <= width) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

/** KOT row: item left, special note centered, qty centered. */
export function padKotColumns(
  cols: [string, string, string],
  widths: [number, number, number],
): string {
  const [item, note, qty] = cols;
  const [itemW, noteW, qtyW] = widths;
  return (
    item.slice(0, itemW).padEnd(itemW) +
    centerPad(note, noteW) +
    centerPad(qty, qtyW)
  );
}

export function formatPrintDateTime(
  date: Date,
  dateFormat = 'DD/MM/YY',
  timeFormat: '12h' | '24h' = '24h',
): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const dd = pad(date.getDate());
  const mm = pad(date.getMonth() + 1);
  const yy = String(date.getFullYear()).slice(-2);
  const yyyy = String(date.getFullYear());

  let dateStr = `${dd}/${mm}/${yy}`;
  if (dateFormat === 'DD/MM/YYYY') dateStr = `${dd}/${mm}/${yyyy}`;
  if (dateFormat === 'MM/DD/YY') dateStr = `${mm}/${dd}/${yy}`;

  let timeStr = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (timeFormat === '12h') {
    const h = date.getHours();
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hr = h % 12 || 12;
    timeStr = `${hr}:${pad(date.getMinutes())} ${ampm}`;
  }

  return `${dateStr} ${timeStr}`;
}

export function kotColumnWidths(lineWidth: number): [number, number, number] {
  // Three clear zones: Item | Special Note (center) | Qty (center)
  // noteW must fit "Special Note" so header + "--" share the same centered box.
  const qtyW = Math.max(6, Math.floor(lineWidth * 0.15));
  const noteW = Math.max(13, Math.floor(lineWidth * 0.38));
  const itemW = Math.max(8, lineWidth - noteW - qtyW);
  return [itemW, noteW, qtyW];
}

/** Bill columns: Item 53% | Qty 9% | Price 16% | Amount 22% (Petpooja). */
export function billColumnWidths(lineWidth: number): [number, number, number, number] {
  const qtyW = Math.max(4, Math.floor(lineWidth * 0.09));
  const priceW = Math.max(7, Math.floor(lineWidth * 0.16));
  const amountW = Math.max(8, Math.floor(lineWidth * 0.22));
  const itemW = Math.max(10, lineWidth - qtyW - priceW - amountW);
  return [itemW, qtyW, priceW, amountW];
}

export function padBillColumns(
  cols: [string, string, string, string],
  widths: [number, number, number, number],
): string {
  const [item, qty, price, amount] = cols;
  const [iw, qw, pw, aw] = widths;
  // Item left; Qty / Price / Amount right-aligned (Petpooja).
  return (
    item.slice(0, iw).padEnd(iw) +
    qty.slice(0, qw).padStart(qw) +
    price.slice(0, pw).padStart(pw) +
    amount.slice(0, aw).padStart(aw)
  );
}

export function itemDisplayName(name: string, variantName?: string | null): string {
  if (!variantName?.trim()) return name;
  if (name.includes(variantName)) return name;
  return `${name} (${variantName.trim()})`;
}

export function specialNoteText(
  notes?: string | null,
  addonsText?: string | null,
): string {
  const parts = [notes?.trim(), addonsText?.trim()].filter(Boolean);
  return parts.length ? parts.join(', ') : '--';
}

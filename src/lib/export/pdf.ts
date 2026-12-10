/**
 * A small PDF 1.4 writer for tabular reports. It uses the standard Helvetica
 * fonts (built into every PDF reader, so nothing is embedded) with
 * WinAnsiEncoding, and measures text with the fonts' published glyph widths so
 * columns can be right-aligned and long text truncated.
 */

type Rgb = [number, number, number];
export type PdfFont = "regular" | "bold";

// Glyph widths (1/1000 em) for character codes 32–126, from the Adobe AFM files.
// prettier-ignore
const HELVETICA = [
  278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,
  278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,
  611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,
  556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,
];
// prettier-ignore
const HELVETICA_BOLD = [
  278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,
  333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,
  611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,
  611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,
];

// Characters outside Latin-1 that WinAnsiEncoding places in 0x80–0x9F.
const WIN_ANSI_EXTRAS: Record<string, [code: number, width: number]> = {
  "€": [0x80, 556], "…": [0x85, 1000], "‘": [0x91, 222], "’": [0x92, 222],
  "“": [0x93, 333], "”": [0x94, 333], "•": [0x95, 350], "–": [0x96, 556], "—": [0x97, 1000],
};

const FONT_RESOURCE: Record<PdfFont, string> = { regular: "F1", bold: "F2" };

/** Encode text as WinAnsi bytes; characters with no WinAnsi glyph become "?". */
function encode(text: string): { bytes: number[]; widths: number[] } {
  const bytes: number[] = [];
  const widths: number[] = [];
  for (const ch of text.normalize("NFC")) {
    const code = ch.codePointAt(0)!;
    const extra = WIN_ANSI_EXTRAS[ch];
    if (extra) {
      bytes.push(extra[0]);
      widths.push(extra[1]);
    } else if (code >= 32 && code <= 126) {
      bytes.push(code);
      widths.push(-1); // resolved per font below
    } else if (code >= 0xa0 && code <= 0xff) {
      bytes.push(code);
      widths.push(556);
    } else if (code === 9 || code === 10 || code === 13) {
      bytes.push(32);
      widths.push(-1);
    } else {
      bytes.push(63); // "?"
      widths.push(-1);
    }
  }
  return { bytes, widths };
}

export function textWidth(text: string, font: PdfFont, size: number): number {
  const table = font === "bold" ? HELVETICA_BOLD : HELVETICA;
  const { bytes, widths } = encode(text);
  const units = bytes.reduce((acc, b, i) => acc + (widths[i] >= 0 ? widths[i] : table[b - 32]), 0);
  return (units * size) / 1000;
}

/** Shorten text with an ellipsis so it fits in maxWidth points. */
export function fitText(text: string, font: PdfFont, size: number, maxWidth: number): string {
  if (textWidth(text, font, size) <= maxWidth) return text;
  const chars = Array.from(text);
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (textWidth(chars.slice(0, mid).join("").trimEnd() + "…", font, size) <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return chars.slice(0, lo).join("").trimEnd() + "…";
}

function hexString(text: string): string {
  return "<" + encode(text).bytes.map((b) => b.toString(16).padStart(2, "0")).join("") + ">";
}

function n(value: number): string {
  return Number(value.toFixed(2)).toString();
}

function rgb(hex: string): Rgb {
  const v = parseInt(hex.replace("#", ""), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

function color(c: Rgb): string {
  return c.map(n).join(" ");
}

export interface TextOptions {
  font?: PdfFont;
  size?: number;
  color?: string;
  align?: "left" | "right";
}

export class PdfDocument {
  readonly width = 612; // US Letter, in points
  readonly height = 792;
  private pages: string[][] = [];
  private current = 0;

  constructor(private readonly title: string) {
    this.addPage();
  }

  get pageCount(): number {
    return this.pages.length;
  }

  addPage(): void {
    this.pages.push([]);
    this.current = this.pages.length - 1;
  }

  /** Run drawing calls against a specific page (0-based), e.g. for footers. */
  onPage(index: number, draw: () => void): void {
    const previous = this.current;
    this.current = index;
    try {
      draw();
    } finally {
      this.current = previous;
    }
  }

  private get ops(): string[] {
    return this.pages[this.current];
  }

  text(x: number, y: number, value: string, opts: TextOptions = {}): void {
    const font = opts.font ?? "regular";
    const size = opts.size ?? 10;
    const left = opts.align === "right" ? x - textWidth(value, font, size) : x;
    this.ops.push(
      `BT /${FONT_RESOURCE[font]} ${n(size)} Tf ${color(rgb(opts.color ?? "#0f172a"))} rg ${n(left)} ${n(y)} Td ${hexString(value)} Tj ET`,
    );
  }

  rect(x: number, y: number, w: number, h: number, fill: string): void {
    this.ops.push(`${color(rgb(fill))} rg ${n(x)} ${n(y)} ${n(w)} ${n(h)} re f`);
  }

  line(x1: number, y1: number, x2: number, y2: number, stroke: string, lineWidth = 0.5): void {
    this.ops.push(`${color(rgb(stroke))} RG ${n(lineWidth)} w ${n(x1)} ${n(y1)} m ${n(x2)} ${n(y2)} l S`);
  }

  toBytes(): Uint8Array {
    // Every character below is in 0–255, so string length equals byte length.
    const objects: string[] = [];
    const pageCount = this.pages.length;
    const pageObj = (i: number) => 6 + i * 2;
    objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objects[2] = `<< /Type /Pages /Kids [${this.pages.map((_, i) => `${pageObj(i)} 0 R`).join(" ")}] /Count ${pageCount} >>`;
    objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
    objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
    objects[5] = `<< /Title ${hexString(this.title)} /Producer (Ledgerly) /CreationDate (D:${pdfDate(new Date())}) >>`;
    this.pages.forEach((ops, i) => {
      const content = ops.join("\n");
      objects[pageObj(i)] =
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.width} ${this.height}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageObj(i) + 1} 0 R >>`;
      objects[pageObj(i) + 1] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
    });

    let out = "%PDF-1.4\n%âãÏÓ\n";
    const offsets: number[] = [];
    for (let id = 1; id < objects.length; id++) {
      offsets[id] = out.length;
      out += `${id} 0 obj\n${objects[id]}\nendobj\n`;
    }
    const xref = out.length;
    out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let id = 1; id < objects.length; id++) out += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
    out += `trailer\n<< /Size ${objects.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i);
    return bytes;
  }
}

function pdfDate(d: Date): string {
  const p = (v: number) => String(v).padStart(2, "0");
  // getTimezoneOffset() is minutes *behind* UTC, so its sign is the opposite of the PDF offset.
  const offset = -d.getTimezoneOffset();
  const zone = offset === 0 ? "Z" : `${offset > 0 ? "+" : "-"}${p(Math.floor(Math.abs(offset) / 60))}'${p(Math.abs(offset) % 60)}'`;
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}${zone}`;
}

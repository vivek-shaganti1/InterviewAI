// pdfkit ships no types. Only the parts used by services/render-pdf.ts.
declare module "pdfkit" {
  interface TextOptions {
    width?: number;
    height?: number;
    align?: "left" | "center" | "right";
    lineGap?: number;
    lineBreak?: boolean;
    ellipsis?: boolean | string;
  }
  export default class PDFDocument {
    constructor(options?: Record<string, unknown>);
    x: number;
    y: number;
    page: { width: number; height: number; margins: { top: number; right: number; bottom: number; left: number } };
    on(event: "data", handler: (chunk: Buffer) => void): this;
    on(event: "end", handler: () => void): this;
    on(event: "error", handler: (err: Error) => void): this;
    addPage(): this;
    bufferedPageRange(): { start: number; count: number };
    switchToPage(n: number): this;
    font(name: string): this;
    fontSize(size: number): this;
    fillColor(color: string): this;
    fillOpacity(opacity: number): this;
    strokeColor(color: string): this;
    lineWidth(width: number): this;
    text(text: string, x?: number, y?: number, options?: TextOptions): this;
    heightOfString(text: string, options?: TextOptions): number;
    widthOfString(text: string): number;
    rect(x: number, y: number, w: number, h: number): this;
    roundedRect(x: number, y: number, w: number, h: number, r: number): this;
    circle(x: number, y: number, r: number): this;
    arc(x: number, y: number, r: number, start: number, end: number): this;
    moveTo(x: number, y: number): this;
    lineTo(x: number, y: number): this;
    closePath(): this;
    fill(color?: string): this;
    stroke(color?: string): this;
    fillAndStroke(fill: string, stroke: string): this;
    save(): this;
    restore(): this;
    end(): void;
  }
}

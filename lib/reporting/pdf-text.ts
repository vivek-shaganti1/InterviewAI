// The PDF uses the built-in Helvetica font, which covers Western European
// (Windows-1252) characters only. Text in any other script is replaced by a
// visible marker, never by wrong glyphs.

export const UNSUPPORTED_MARK = "[?]";

const CP1252_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const REPLACEMENTS: Record<string, string> = {
  "‐": "-", "‑": "-", "‒": "-", "―": "—", "−": "-",
  " ": "\n", " ": "\n",
  "→": "->", "←": "<-", "⇒": "=>", "≤": "<=", "≥": ">=", "≠": "!=", "≈": "~", "✓": "Yes", "✔": "Yes",
  Ł: "L", ł: "l", Đ: "D", đ: "d", ı: "i",
};

function supported(ch: string): boolean {
  const c = ch.codePointAt(0)!;
  return ch === "\n" || (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || CP1252_EXTRA.includes(ch);
}

/** Text Helvetica can draw. `lossy` is true when something had to be marked as missing. */
export function toPdfText(input: string): { text: string; lossy: boolean } {
  let out = "";
  let lossy = false;
  for (const ch of input.normalize("NFC").replace(/\r\n?/g, "\n")) {
    if (supported(ch)) { out += ch; continue; }
    if (ch in REPLACEMENTS) { out += REPLACEMENTS[ch]; continue; }
    if (/\p{Zs}|\t/u.test(ch)) { out += " "; continue; }
    if (/[\p{Cc}\p{Cf}̀-ͯ︀-️]/u.test(ch)) continue;
    // Accented Latin letters outside Windows-1252 keep their base letter.
    const base = ch.normalize("NFKD").replace(/[̀-ͯ]/g, "");
    if (base && Array.from(base).every(supported)) { out += base; continue; }
    lossy = true;
    if (!out.endsWith(UNSUPPORTED_MARK)) out += UNSUPPORTED_MARK;
  }
  // One marker per run of words in the same unsupported script.
  return { text: out.replace(/\[\?\](?: +\[\?\])+/g, UNSUPPORTED_MARK), lossy };
}

/** A candidate's name, or a plain statement that this PDF cannot show it. */
export function pdfName(name: string): { text: string; lossy: boolean } {
  const result = toPdfText(name.trim());
  return result.lossy ? { text: "Name not displayable in this PDF", lossy: true } : { text: result.text || "Name not recorded", lossy: false };
}

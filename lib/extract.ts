import "server-only";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { LIMITS, allowedExtension, cleanText } from "./limits";

/**
 * Turns an uploaded file into plain text. Runs on the server only.
 * The file is read in memory and never saved to disk.
 */
export async function extractFileText(
  fileName: string,
  bytes: Uint8Array,
): Promise<{ text: string } | { error: string }> {
  const ext = allowedExtension(fileName);
  if (!ext) return { error: "Only .txt, .docx and .pdf files can be added." };
  if (bytes.byteLength > LIMITS.maxFileBytes) return { error: "That file is larger than 2 MB." };
  if (bytes.byteLength === 0) return { error: "That file is empty." };

  // Check the first bytes too, so a renamed file can't pretend to be another type.
  const startsWith = (sig: number[]) => sig.every((b, i) => bytes[i] === b);
  let text = "";

  if (ext === ".pdf") {
    if (!startsWith([0x25, 0x50, 0x44, 0x46])) return { error: "That file doesn't look like a real PDF." }; // "%PDF"
    const pdf = await getDocumentProxy(bytes);
    const result = await extractText(pdf, { mergePages: false });
    text = (Array.isArray(result.text) ? result.text : [result.text]).join("\n\n");
    if (!text.trim())
      return { error: "This PDF has no text layer (it may be a scan). Version 1 only reads text-based PDFs." };
  } else if (ext === ".docx") {
    if (!startsWith([0x50, 0x4b, 0x03, 0x04])) return { error: "That file doesn't look like a real Word (.docx) file." }; // ZIP
    const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    text = result.value;
  } else {
    if (bytes.includes(0)) return { error: "That .txt file contains binary data." };
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return { error: "That .txt file isn't plain UTF-8 text." };
    }
  }

  text = cleanText(text);
  if (!text) return { error: "No text was found in that file." };
  if (text.length > LIMITS.maxDocumentChars)
    return { error: `That document is too long. The limit is ${LIMITS.maxDocumentChars.toLocaleString()} characters.` };
  return { text };
}

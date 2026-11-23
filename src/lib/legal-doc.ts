/** Splits a legal page file into its "Last updated" date, title and simple blocks (headings, paragraphs, lists). */
export type LegalBlock = { kind: "h2" | "h3" | "p"; text: string } | { kind: "ul"; items: string[] };
export type LegalDoc = { updated: string | null; title: string | null; blocks: LegalBlock[] };

export function parseLegalDoc(source: string): LegalDoc {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  let updated: string | null = null;
  let title: string | null = null;
  const blocks: LegalBlock[] = [];
  let para: string[] = [];
  let list: string[] | null = null;
  const flush = () => {
    if (para.length) { blocks.push({ kind: "p", text: para.join(" ") }); para = []; }
    if (list) { blocks.push({ kind: "ul", items: list }); list = null; }
  };
  for (const raw of lines) {
    const line = raw.trim();
    const date = line.match(/^last updated:\s*(.+)$/i);
    if (date && updated === null) { flush(); updated = date[1]!.trim(); continue; }
    if (!line) { flush(); continue; }
    const h = line.match(/^(#{1,3})\s+(.+)$/);
    if (h) {
      flush();
      if (h[1] === "#" && title === null) title = h[2]!.trim();
      else blocks.push({ kind: h[1]!.length <= 2 ? "h2" : "h3", text: h[2]!.trim() });
      continue;
    }
    const li = line.match(/^[-*]\s+(.+)$/);
    if (li) { if (para.length) { blocks.push({ kind: "p", text: para.join(" ") }); para = []; } (list ??= []).push(li[1]!.trim()); continue; }
    if (list) { blocks.push({ kind: "ul", items: list }); list = null; }
    para.push(line);
  }
  flush();
  return { updated, title, blocks };
}

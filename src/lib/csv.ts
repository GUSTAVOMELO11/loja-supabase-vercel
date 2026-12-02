/** Parser CSV (RFC 4180): aspas, vírgulas, aspas duplas e quebras de linha dentro de aspas. Aceita ; como separador. */
export function parseCsv(text: string, options: { strict?: boolean } = {}): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const counts: Record<string, number> = { ";": 0, ",": 0, "\t": 0 };
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (c === '"') {
      if (quoted && src[i + 1] === '"') i++;
      else quoted = !quoted;
    } else if (!quoted) {
      if (c === "\n" || c === "\r") break;
      if (c in counts) counts[c]!++;
    }
  }
  const sep = Object.keys(counts).sort((a, b) => counts[b]! - counts[a]!)[0]!;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (q) {
      if (c === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  if (q && options.strict) throw new Error("CSV com aspas não fechadas. Exporte o arquivo novamente.");
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}


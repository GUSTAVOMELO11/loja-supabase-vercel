import { parseCsv } from "./csv";
import { parseMoney } from "./format";
import { comparePriceError } from "./compare-price";

export const PRODUCT_CSV_MAX_BYTES = 2 * 1024 * 1024;
export const PRODUCT_CSV_MAX_ROWS = 200;
export const PRODUCT_CSV_HEADERS = ["nome", "nome_interno", "endereco", "preco", "preco_comparacao", "estoque", "status", "tags", "imagens", "descricao", "subtitulo", "descricao_html", "videos", "variantes", "combinacoes_variantes", "especificacoes", "oferta", "frete", "garantia", "protecao", "termos", "nota", "avaliacoes_qtd", "vendidos", "videos_criadores", "avaliacoes", "secoes", "exibicao", "ordem"] as const;
export type ProductCsvValues = Record<string, string>;
export type ProductCsvRow = { values: ProductCsvValues; name: string; price: number; stock: number; slug: string };
const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export const productCsvSlug = (s: string) => normalize(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "") || "produto";

export function readProductCsvValues(values: ProductCsvValues): ProductCsvRow {
  const name = (values["nome"] ?? "").trim();
  const price = parseMoney(values["preco"]);
  const stockText = (values["estoque"] ?? "").trim();
  const stock = stockText ? Number(stockText) : 0;
  const slug = (values["endereco"] ?? "").trim() || productCsvSlug(name);
  if (name.length < 2 || name.length > 160) throw new Error("Nome deve ter de 2 a 160 caracteres.");
  if (!(price > 0)) throw new Error("Preço inválido.");
  if (!Number.isSafeInteger(stock) || stock < 0) throw new Error("Estoque deve ser um número inteiro positivo ou zero.");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 120 || slug.length < 2) throw new Error("Endereço do produto inválido.");
  const comparison = values["preco_comparacao"]?.trim();
  if (comparison && !(parseMoney(comparison) > 0)) throw new Error("Preço de comparação inválido.");
  const error = comparePriceError(price, comparison ? parseMoney(comparison) : null);
  if (error) throw new Error(error);
  for (const key of ["variantes", "combinacoes_variantes", "especificacoes", "oferta", "frete", "protecao", "videos_criadores", "avaliacoes", "secoes", "exibicao"]) {
    if (!values[key]?.trim()) continue;
    try { JSON.parse(values[key]!); } catch { throw new Error(`Conteúdo inválido na coluna ${key}.`); }
  }
  return { values, name, price, stock, slug };
}

export function parseProductCsv(text: string): { rows: ProductCsvRow[]; errors: string[] } {
  if (new TextEncoder().encode(text).length > PRODUCT_CSV_MAX_BYTES) return { rows: [], errors: ["CSV maior que 2 MB."] };
  let table: string[][];
  try { table = parseCsv(text, { strict: true }); } catch (e) { return { rows: [], errors: [(e as Error).message] }; }
  if (!table.length) return { rows: [], errors: ["O arquivo está vazio."] };
  let header = table[0]!.map((h) => normalize(h).replace(/\s+/g, "_"));
  const hasHeader = header.includes("nome") && header.includes("preco");
  if (!hasHeader && table[0]!.length !== 3) return { rows: [], errors: ["Cabeçalho inválido: inclua as colunas nome, preco e estoque."] };
  if (hasHeader && new Set(header).size !== header.length) return { rows: [], errors: ["Há colunas repetidas no cabeçalho."] };
  if (!hasHeader) header = ["nome", "preco", "estoque"];
  const body = hasHeader ? table.slice(1) : table;
  if (!body.length || body.length > PRODUCT_CSV_MAX_ROWS) return { rows: [], errors: [`Selecione de 1 a ${PRODUCT_CSV_MAX_ROWS} produtos por importação.`] };
  const rows: ProductCsvRow[] = [], errors: string[] = [];
  const seen = new Set<string>();
  body.forEach((cells, index) => {
    try {
      if (cells.length !== header.length) throw new Error("Quantidade de colunas diferente do cabeçalho.");
      const values: ProductCsvValues = {};
      header.forEach((key, i) => { if ((PRODUCT_CSV_HEADERS as readonly string[]).includes(key)) values[key] = (cells[i] ?? "").trim(); });
      const row = readProductCsvValues(values);
      if (seen.has(row.slug)) throw new Error("Endereço repetido neste arquivo.");
      seen.add(row.slug); rows.push(row);
    } catch (e) { errors.push(`Produto ${index + 1}: ${(e as Error).message}`); }
  });
  return { rows, errors };
}

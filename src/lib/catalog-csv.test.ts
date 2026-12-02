import { describe, expect, it } from "vitest";
import { parseProductCsv, PRODUCT_CSV_MAX_BYTES } from "./catalog-csv";

describe("Product CSV records", () => {
  it("reads BOM, header order, decimal commas, escaped quotes and multiline descriptions", () => {
    const csv = '\uFEFFdescricao;estoque;nome;preco;imagens;variantes\r\n"Primeira linha; com vírgula,\r\nSegunda ""linha""";12;Cafeteira;99,90;https://example.com/foto.webp;"[{""name"":""cor"",""label"":""Cor"",""options"":[]}]"';
    const { rows, errors } = parseProductCsv(csv);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: "Cafeteira", price: 99.9, stock: 12, slug: "cafeteira" });
    expect(rows[0]?.values["descricao"]).toBe('Primeira linha; com vírgula,\r\nSegunda "linha"');
    expect(JSON.parse(rows[0]!.values["variantes"]!)[0].name).toBe("cor");
  });
  it("keeps the simple template, comma-separated exports and headerless TSV working", () => {
    for (const csv of ['nome;preco;estoque\nCafé;99,90;4', 'nome,preco,estoque\nCafé,99.90,4', 'Café\t99,90\t4']) {
      const result = parseProductCsv(csv);
      expect(result.errors).toEqual([]); expect(result.rows[0]?.price).toBe(99.9);
    }
  });
  it("reports malformed columns, unclosed quotes, invalid JSON and repeated addresses", () => {
    for (const csv of ['nome;preco;estoque\nProduto;99;3;extra', 'nome;preco;estoque\n"Produto;99;3', 'nome;preco;estoque;variantes\nProduto;99;3;[erro]']) expect(parseProductCsv(csv).errors.length).toBeGreaterThan(0);
    const result = parseProductCsv('nome;preco;estoque\nProduto;99;3\nProduto;99;3');
    expect(result.rows).toHaveLength(1); expect(result.errors[0]).toContain("repetido");
  });
  it("rejects invalid numbers, comparisons and import limits", () => {
    for (const row of ['Produto;-1;4', 'Produto;99;-1', 'Produto;99;1.5', 'Produto;99;texto']) expect(parseProductCsv(`nome;preco;estoque\n${row}`).errors.length).toBeGreaterThan(0);
    expect(parseProductCsv('nome;preco;estoque;preco_comparacao\nProduto;99;4;50').errors.length).toBe(1);
    expect(parseProductCsv('x'.repeat(PRODUCT_CSV_MAX_BYTES + 1)).rows).toEqual([]);
    expect(parseProductCsv('nome;preco;estoque\n' + Array.from({length:201}, (_,i)=>`Produto ${i};99;4`).join('\n')).rows).toEqual([]);
  });
});

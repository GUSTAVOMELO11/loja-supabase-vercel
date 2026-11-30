/**
 * Preço de comparação ("preço anterior") é opcional no cadastro do produto.
 * Vazio, zero ou inválido significa "sem desconto": gravamos o próprio preço atual,
 * pois a coluna é obrigatória e todas as vitrines só riscam o valor quando ele é maior.
 */
export function resolveComparePrice(price: number, previous: number | null | undefined): number {
  if (previous == null || !Number.isFinite(previous) || previous <= 0) return price;
  return previous;
}

/** Erro amigável quando o preço de comparação preenchido é menor que o preço atual. */
export function comparePriceError(price: number, previous: number | null | undefined): string | null {
  return resolveComparePrice(price, previous) < price
    ? "O preço de comparação deve ser maior que o preço atual. Se o produto não estiver em desconto, deixe o campo vazio."
    : null;
}

/** Valor exibido no campo: vazio quando não há desconto (comparação igual ou menor que o preço). */
export function comparePriceField(price: number, previous: number | null | undefined, format: (v: number) => string): string {
  return previous != null && Number.isFinite(previous) && previous > price ? format(previous) : "";
}

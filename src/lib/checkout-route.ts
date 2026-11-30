/**
 * Único endereço do checkout público. Todos os botões de compra (carrinho lateral,
 * janela de compra e páginas de produto) usam esta constante, então o futuro
 * checkout novo será ligado trocando apenas este valor.
 */
export const CHECKOUT_PATH = "/checkout-v1" as const;

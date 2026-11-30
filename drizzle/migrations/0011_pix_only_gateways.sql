-- Blackcat, PinPay e FreePay processam somente Pix nesta plataforma:
-- remove o suporte a cartão do espelho de gatewayMethods (src/lib/payments/activation.ts).
CREATE OR REPLACE FUNCTION public.gateway_supports_method(p_provider text,p_method text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT public.gateway_required_keys(p_provider) IS NOT NULL AND (p_method='pix' OR (p_method='card' AND p_provider IN ('wappi')))
$$;
COMMENT ON FUNCTION public.gateway_supports_method(text,text) IS 'Mirror of gatewayMethods in src/lib/payments/activation.ts (card = ready CARD_PROVIDERS).';
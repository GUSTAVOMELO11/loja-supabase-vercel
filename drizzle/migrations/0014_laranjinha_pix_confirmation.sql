ALTER TABLE public.store_payment_settings DROP CONSTRAINT store_payment_provider_valid;
ALTER TABLE public.store_payment_settings ADD CONSTRAINT store_payment_provider_valid CHECK (provider = ANY (ARRAY['none','wappi','freepay','pinpay','blackcat','invictuspay','codefy','umbrellapag','westpay','venuspay','pixxblack','medusapay','mercadopago','asaas','laranjinha']));
ALTER TABLE public.store_payment_gateways DROP CONSTRAINT store_payment_gateways_provider_check;
ALTER TABLE public.store_payment_gateways ADD CONSTRAINT store_payment_gateways_provider_check CHECK (provider = ANY (ARRAY['wappi','freepay','pinpay','blackcat','invictuspay','codefy','umbrellapag','westpay','venuspay','pixxblack','medusapay','mercadopago','asaas','laranjinha']));

CREATE OR REPLACE FUNCTION public.gateway_required_keys(p_provider text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
 SELECT CASE p_provider
  WHEN 'westpay' THEN ARRAY['public_key','secret_key'] WHEN 'wappi' THEN ARRAY['public_key','secret_key'] WHEN 'freepay' THEN ARRAY['public_key','secret_key'] WHEN 'codefy' THEN ARRAY['public_key','secret_key']
  WHEN 'pinpay' THEN ARRAY['secret_key'] WHEN 'mercadopago' THEN ARRAY['access_token']
  WHEN 'venuspay' THEN ARRAY['api_key'] WHEN 'pixxblack' THEN ARRAY['api_key'] WHEN 'medusapay' THEN ARRAY['api_key'] WHEN 'blackcat' THEN ARRAY['api_key'] WHEN 'invictuspay' THEN ARRAY['api_key'] WHEN 'umbrellapag' THEN ARRAY['api_key'] WHEN 'asaas' THEN ARRAY['api_key']
  WHEN 'laranjinha' THEN ARRAY['api_key','webhook_secret']
  ELSE NULL END
$function$;

CREATE TABLE public.laranjinha_webhook_deliveries (
 store_id uuid NOT NULL REFERENCES public.store_settings(id),
 delivery_id text NOT NULL CHECK (char_length(delivery_id) BETWEEN 1 AND 100 AND btrim(delivery_id) <> ''),
 order_id uuid NOT NULL REFERENCES public.orders(id),
 transaction_id text NOT NULL CHECK (char_length(transaction_id) BETWEEN 1 AND 100 AND btrim(transaction_id) <> ''),
 amount_cents bigint NOT NULL CHECK (amount_cents BETWEEN 100 AND 10000000),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (store_id, delivery_id)
);
GRANT ALL ON public.laranjinha_webhook_deliveries TO service_role;
REVOKE ALL ON public.laranjinha_webhook_deliveries FROM PUBLIC, anon, authenticated;
ALTER TABLE public.laranjinha_webhook_deliveries ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.confirm_laranjinha_payment(
 p_store_id uuid,
 p_order_id uuid,
 p_transaction_id text,
 p_amount_cents bigint,
 p_paid_at timestamptz,
 p_delivery_id text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
 o public.orders%ROWTYPE;
 receipt public.laranjinha_webhook_deliveries%ROWTYPE;
 inserted_receipt boolean;
 transitioned boolean := false;
BEGIN
 IF p_transaction_id IS NULL OR char_length(p_transaction_id) NOT BETWEEN 1 AND 100 OR btrim(p_transaction_id) = '' THEN
  RAISE EXCEPTION 'LARANJINHA_INVALID_TRANSACTION';
 END IF;
 IF p_amount_cents IS NULL OR p_amount_cents NOT BETWEEN 100 AND 10000000 THEN
  RAISE EXCEPTION 'LARANJINHA_INVALID_AMOUNT';
 END IF;
 IF p_paid_at IS NULL OR NOT isfinite(p_paid_at) THEN
  RAISE EXCEPTION 'LARANJINHA_INVALID_PAID_AT';
 END IF;
 IF p_delivery_id IS NOT NULL AND (char_length(p_delivery_id) NOT BETWEEN 1 AND 100 OR btrim(p_delivery_id) = '') THEN
  RAISE EXCEPTION 'LARANJINHA_INVALID_DELIVERY';
 END IF;

 SELECT * INTO o FROM public.orders WHERE id = p_order_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'LARANJINHA_ORDER_NOT_FOUND'; END IF;
 IF o.store_id IS DISTINCT FROM p_store_id
    OR o.payment_provider IS DISTINCT FROM 'laranjinha'
    OR o.payment_method IS DISTINCT FROM 'pix' THEN
  RAISE EXCEPTION 'LARANJINHA_ORDER_MISMATCH';
 END IF;
 IF round(o.total * 100) IS DISTINCT FROM p_amount_cents::numeric THEN
  RAISE EXCEPTION 'LARANJINHA_AMOUNT_MISMATCH';
 END IF;
 IF o.transaction_id IS NOT NULL AND o.transaction_id IS DISTINCT FROM p_transaction_id THEN
  RAISE EXCEPTION 'LARANJINHA_TRANSACTION_MISMATCH';
 END IF;
 IF o.transaction_id IS NULL AND NOT (
   o.status = 'aguardando_pagamento'
   AND COALESCE(o.provider_status IN ('creating','laranjinha_uncertain'), false)
 ) THEN
  RAISE EXCEPTION 'LARANJINHA_REFERENCE_BINDING_FORBIDDEN';
 END IF;

 IF p_delivery_id IS NOT NULL THEN
  INSERT INTO public.laranjinha_webhook_deliveries(store_id,delivery_id,order_id,transaction_id,amount_cents)
  VALUES(p_store_id,p_delivery_id,p_order_id,p_transaction_id,p_amount_cents)
  ON CONFLICT (store_id,delivery_id) DO NOTHING;
  inserted_receipt := FOUND;
  IF NOT inserted_receipt THEN
   SELECT * INTO receipt FROM public.laranjinha_webhook_deliveries
   WHERE store_id = p_store_id AND delivery_id = p_delivery_id FOR UPDATE;
   IF NOT FOUND OR receipt.order_id IS DISTINCT FROM p_order_id
      OR receipt.transaction_id IS DISTINCT FROM p_transaction_id
      OR receipt.amount_cents IS DISTINCT FROM p_amount_cents THEN
    RAISE EXCEPTION 'LARANJINHA_DELIVERY_CONFLICT';
   END IF;
   RETURN jsonb_build_object('paid',o.status = 'pago','transitioned',false,'duplicate',true);
  END IF;
 END IF;

 IF o.status IN ('aguardando_pagamento','pago') THEN
  transitioned := o.status = 'aguardando_pagamento';
  UPDATE public.orders
  SET status = 'pago',
      transaction_id = p_transaction_id,
      provider_status = 'paid',
      paid_at = COALESCE(o.paid_at,p_paid_at),
      payment = o.payment || jsonb_build_object('provider','laranjinha','gateway_status','paid','status','pago')
  WHERE id = o.id;
  RETURN jsonb_build_object('paid',true,'transitioned',transitioned,'duplicate',false);
 END IF;
 RETURN jsonb_build_object('paid',false,'transitioned',false,'duplicate',false);
END;
$function$;
REVOKE ALL ON FUNCTION public.confirm_laranjinha_payment(uuid,uuid,text,bigint,timestamptz,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_laranjinha_payment(uuid,uuid,text,bigint,timestamptz,text) TO service_role;
COMMENT ON FUNCTION public.confirm_laranjinha_payment(uuid,uuid,text,bigint,timestamptz,text) IS 'Backend-only: call only after valid webhook HMAC (when applicable) and a fresh authenticated GET /charges/:id verifies paid status, order metadata, transaction reference and amount. No network calls; atomic order locking and delivery deduplication.';
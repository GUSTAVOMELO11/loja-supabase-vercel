CREATE OR REPLACE FUNCTION public.gateway_required_keys(p_provider text) RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT CASE p_provider
  WHEN 'westpay' THEN ARRAY['public_key','secret_key'] WHEN 'wappi' THEN ARRAY['public_key','secret_key'] WHEN 'freepay' THEN ARRAY['public_key','secret_key'] WHEN 'codefy' THEN ARRAY['public_key','secret_key']
  WHEN 'pinpay' THEN ARRAY['secret_key'] WHEN 'mercadopago' THEN ARRAY['access_token']
  WHEN 'venuspay' THEN ARRAY['api_key'] WHEN 'pixxblack' THEN ARRAY['api_key'] WHEN 'medusapay' THEN ARRAY['api_key'] WHEN 'blackcat' THEN ARRAY['api_key'] WHEN 'invictuspay' THEN ARRAY['api_key'] WHEN 'umbrellapag' THEN ARRAY['api_key'] WHEN 'asaas' THEN ARRAY['api_key']
  ELSE NULL END
$$;
CREATE OR REPLACE FUNCTION public.gateway_supports_method(p_provider text,p_method text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT public.gateway_required_keys(p_provider) IS NOT NULL AND (p_method='pix' OR (p_method='card' AND p_provider IN ('wappi','freepay')))
$$;
COMMENT ON FUNCTION public.gateway_required_keys(text) IS 'Mirror of required credential fields in src/lib/payments/catalog.ts.';
COMMENT ON FUNCTION public.gateway_supports_method(text,text) IS 'Mirror of gatewayMethods in src/lib/payments/activation.ts (card = ready CARD_PROVIDERS).';

CREATE OR REPLACE FUNCTION public.record_store_gateway_validation(p_store_id uuid,p_provider text,p_version integer,p_ok boolean,p_reason text,p_actor uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE g public.store_payment_gateways;
BEGIN
 IF NOT public.has_role(p_actor,'admin') THEN RAISE EXCEPTION 'GW_ADMIN_REQUIRED'; END IF;
 IF public.gateway_required_keys(p_provider) IS NULL THEN RAISE EXCEPTION 'GW_UNSUPPORTED'; END IF;
 SELECT * INTO g FROM public.store_payment_gateways WHERE store_id=p_store_id AND provider=p_provider FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'GW_NOT_CONFIGURED'; END IF;
 IF g.configuration_version <> p_version THEN RAISE EXCEPTION 'GW_CONFIGURATION_CHANGED'; END IF;
 INSERT INTO public.store_gateway_validations(store_id,provider,configuration_version,ok,reason,checked_at,checked_by)
 VALUES(p_store_id,p_provider,p_version,p_ok,CASE WHEN p_ok THEN NULL ELSE left(p_reason,500) END,clock_timestamp(),p_actor)
 ON CONFLICT(store_id,provider) DO UPDATE SET configuration_version=EXCLUDED.configuration_version,ok=EXCLUDED.ok,reason=EXCLUDED.reason,checked_at=EXCLUDED.checked_at,checked_by=EXCLUDED.checked_by;
END; $$;
REVOKE ALL ON FUNCTION public.record_store_gateway_validation(uuid,text,integer,boolean,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_store_gateway_validation(uuid,text,integer,boolean,text,uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.activate_validated_store_gateway(p_store_id uuid,p_provider text,p_method text,p_actor uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE g public.store_payment_gateways; v public.store_gateway_validations; s public.store_payment_settings; c jsonb; previous text; k text;
BEGIN
 IF NOT public.has_role(p_actor,'admin') THEN RAISE EXCEPTION 'GW_ADMIN_REQUIRED'; END IF;
 IF p_method NOT IN ('pix','card') OR NOT public.gateway_supports_method(p_provider,p_method) THEN RAISE EXCEPTION 'GW_UNSUPPORTED'; END IF;
 SELECT checkout INTO c FROM public.store_settings WHERE id=p_store_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'GW_STORE_MISSING'; END IF;
 INSERT INTO public.store_payment_settings(store_id) VALUES(p_store_id) ON CONFLICT(store_id) DO NOTHING;
 SELECT * INTO s FROM public.store_payment_settings WHERE store_id=p_store_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'GW_STORE_MISSING'; END IF;
 SELECT * INTO g FROM public.store_payment_gateways WHERE store_id=p_store_id AND provider=p_provider FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'GW_NOT_CONFIGURED'; END IF;
 FOREACH k IN ARRAY public.gateway_required_keys(p_provider) LOOP
  IF nullif(btrim(COALESCE(g.secret_data->>k,g.public_data->>k,'')),'') IS NULL THEN RAISE EXCEPTION 'GW_CREDENTIALS_MISSING'; END IF;
 END LOOP;
 SELECT * INTO v FROM public.store_gateway_validations WHERE store_id=p_store_id AND provider=p_provider FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'GW_VALIDATION_MISSING'; END IF;
 IF v.configuration_version <> g.configuration_version THEN RAISE EXCEPTION 'GW_CONFIGURATION_CHANGED'; END IF;
 IF NOT v.ok THEN RAISE EXCEPTION 'GW_VALIDATION_FAILED'; END IF;
 IF v.checked_at > clock_timestamp() OR v.checked_at <= clock_timestamp()-interval '24 hours' THEN RAISE EXCEPTION 'GW_VALIDATION_EXPIRED'; END IF;
 c := COALESCE(c,'{}'::jsonb);
 c := jsonb_set(c,'{payment_methods}',COALESCE(c->'payment_methods','{}'::jsonb),true);
 c := jsonb_set(c,ARRAY['payment_methods',p_method],COALESCE(c#>ARRAY['payment_methods',p_method],'{}'::jsonb),true);
 IF p_method='pix' THEN
  previous := s.provider;
  UPDATE public.store_payment_settings SET provider=g.provider,environment=g.environment,public_data=g.public_data,secret_data=g.secret_data,pix_config=g.pix_config,enabled=true WHERE store_id=p_store_id;
 ELSE
  previous := COALESCE(c#>>'{payment_methods,card,provider}','none');
  c := jsonb_set(c,'{payment_methods,card,provider}',to_jsonb(p_provider),true);
  UPDATE public.store_payment_settings SET enabled=true WHERE store_id=p_store_id;
 END IF;
 c := jsonb_set(c,ARRAY['payment_methods',p_method,'enabled'],'true'::jsonb,true);
 UPDATE public.store_settings SET checkout=c WHERE id=p_store_id;
 INSERT INTO public.store_gateway_activation_history(store_id,method,previous_provider,provider,configuration_version,validation_checked_at,previous_enabled,changed_by)
 VALUES(p_store_id,p_method,previous,p_provider,g.configuration_version,v.checked_at,s.enabled,p_actor);
END; $$;
REVOKE ALL ON FUNCTION public.activate_validated_store_gateway(uuid,text,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.activate_validated_store_gateway(uuid,text,text,uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.activate_store_payment_gateway(p_store_id uuid,p_provider text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 RAISE EXCEPTION 'GW_VALIDATION_MISSING';
END; $$;
COMMENT ON FUNCTION public.activate_store_payment_gateway(uuid,text) IS 'DEPRECATED: every gateway must use activate_validated_store_gateway (tested, versioned, audited).';
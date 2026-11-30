ALTER TABLE public.store_payment_gateways ADD COLUMN configuration_version integer NOT NULL DEFAULT 1;
CREATE TABLE public.store_gateway_validations (
 store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE,
 provider text NOT NULL,
 configuration_version integer NOT NULL,
 ok boolean NOT NULL,
 reason text,
 checked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 checked_by uuid NOT NULL,
 PRIMARY KEY(store_id,provider)
);
GRANT SELECT ON public.store_gateway_validations TO authenticated;
GRANT ALL ON public.store_gateway_validations TO service_role;
ALTER TABLE public.store_gateway_validations ENABLE ROW LEVEL SECURITY;
CREATE POLICY gateway_validation_admin_read ON public.store_gateway_validations FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'));
CREATE TABLE public.store_gateway_activation_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE,
 method text NOT NULL CHECK(method IN ('pix','card')),
 previous_provider text NOT NULL,
 provider text NOT NULL,
 configuration_version integer NOT NULL,
 validation_checked_at timestamptz NOT NULL,
 previous_enabled boolean NOT NULL,
 changed_by uuid NOT NULL,
 changed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
GRANT SELECT ON public.store_gateway_activation_history TO authenticated;
GRANT SELECT,INSERT ON public.store_gateway_activation_history TO service_role;
ALTER TABLE public.store_gateway_activation_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY gateway_history_admin_read ON public.store_gateway_activation_history FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'));
CREATE INDEX gateway_history_store_time ON public.store_gateway_activation_history(store_id,changed_at DESC);
CREATE FUNCTION public.version_gateway_configuration() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.environment IS DISTINCT FROM OLD.environment OR NEW.public_data IS DISTINCT FROM OLD.public_data OR NEW.secret_data IS DISTINCT FROM OLD.secret_data OR NEW.pix_config IS DISTINCT FROM OLD.pix_config THEN
 NEW.configuration_version := OLD.configuration_version + 1;
 ELSE NEW.configuration_version := OLD.configuration_version;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER version_gateway_configuration BEFORE UPDATE ON public.store_payment_gateways FOR EACH ROW EXECUTE FUNCTION public.version_gateway_configuration();
CREATE FUNCTION public.record_store_gateway_validation(p_store_id uuid,p_provider text,p_version integer,p_ok boolean,p_reason text,p_actor uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE g public.store_payment_gateways;
BEGIN
 IF NOT public.has_role(p_actor,'admin') THEN RAISE EXCEPTION 'GW_ADMIN_REQUIRED'; END IF;
 IF p_provider <> 'wappi' THEN RAISE EXCEPTION 'GW_UNSUPPORTED'; END IF;
 SELECT * INTO g FROM public.store_payment_gateways WHERE store_id=p_store_id AND provider=p_provider FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'GW_NOT_CONFIGURED'; END IF;
 IF g.configuration_version <> p_version THEN RAISE EXCEPTION 'GW_CONFIGURATION_CHANGED'; END IF;
 INSERT INTO public.store_gateway_validations(store_id,provider,configuration_version,ok,reason,checked_at,checked_by)
 VALUES(p_store_id,p_provider,p_version,p_ok,CASE WHEN p_ok THEN NULL ELSE left(p_reason,500) END,clock_timestamp(),p_actor)
 ON CONFLICT(store_id,provider) DO UPDATE SET configuration_version=EXCLUDED.configuration_version,ok=EXCLUDED.ok,reason=EXCLUDED.reason,checked_at=EXCLUDED.checked_at,checked_by=EXCLUDED.checked_by;
END; $$;
REVOKE ALL ON FUNCTION public.record_store_gateway_validation(uuid,text,integer,boolean,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_store_gateway_validation(uuid,text,integer,boolean,text,uuid) TO service_role;
CREATE FUNCTION public.activate_validated_store_gateway(p_store_id uuid,p_provider text,p_method text,p_actor uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE g public.store_payment_gateways; v public.store_gateway_validations; s public.store_payment_settings; c jsonb; previous text;
BEGIN
 IF NOT public.has_role(p_actor,'admin') THEN RAISE EXCEPTION 'GW_ADMIN_REQUIRED'; END IF;
 IF p_provider <> 'wappi' OR p_method NOT IN ('pix','card') THEN RAISE EXCEPTION 'GW_UNSUPPORTED'; END IF;
 SELECT checkout INTO c FROM public.store_settings WHERE id=p_store_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'GW_STORE_MISSING'; END IF;
 SELECT * INTO s FROM public.store_payment_settings WHERE store_id=p_store_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'GW_STORE_MISSING'; END IF;
 SELECT * INTO g FROM public.store_payment_gateways WHERE store_id=p_store_id AND provider=p_provider FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'GW_NOT_CONFIGURED'; END IF;
 IF nullif(btrim(COALESCE(g.public_data->>'public_key',g.secret_data->>'public_key','')),'') IS NULL OR nullif(btrim(COALESCE(g.secret_data->>'secret_key','')),'') IS NULL THEN RAISE EXCEPTION 'GW_CREDENTIALS_MISSING'; END IF;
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
DECLARE g public.store_payment_gateways; required text[]; k text;
BEGIN
 IF p_provider='wappi' THEN RAISE EXCEPTION 'GW_VALIDATION_MISSING'; END IF;
 PERFORM id FROM public.store_payment_settings WHERE store_id=p_store_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Loja sem configuração de pagamentos'; END IF;
 SELECT * INTO g FROM public.store_payment_gateways WHERE store_id=p_store_id AND provider=p_provider FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Gateway não cadastrado'; END IF;
 required := CASE p_provider WHEN 'westpay' THEN ARRAY['public_key','secret_key'] WHEN 'freepay' THEN ARRAY['public_key','secret_key'] WHEN 'codefy' THEN ARRAY['public_key','secret_key'] WHEN 'pinpay' THEN ARRAY['secret_key'] WHEN 'mercadopago' THEN ARRAY['access_token'] ELSE ARRAY['api_key'] END;
 FOREACH k IN ARRAY required LOOP
 IF nullif(btrim(COALESCE(g.secret_data->>k,g.public_data->>k,'')),'') IS NULL THEN RAISE EXCEPTION 'Credenciais obrigatórias ausentes'; END IF;
 END LOOP;
 UPDATE public.store_payment_settings SET provider=g.provider,environment=g.environment,public_data=g.public_data,secret_data=g.secret_data,pix_config=g.pix_config WHERE store_id=p_store_id;
END; $$;
COMMENT ON FUNCTION public.activate_store_payment_gateway(uuid,text) IS 'Legacy activation retained for other adapters; Wappi must use validated and audited activation.';
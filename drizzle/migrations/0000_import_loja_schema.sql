CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;

CREATE OR REPLACE FUNCTION public.grant_first_user_admin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created_grant_role AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.grant_first_user_admin();

REVOKE ALL ON FUNCTION public.grant_first_user_admin() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TABLE public.store_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT '[NOME DA MINHA LOJA]',
  logo_url text, tagline text, support_email text, whatsapp text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  visit_url text, avatar_url text, cover_url text, banner_url text, banner_link text,
  verified boolean NOT NULL DEFAULT true,
  sold_count integer NOT NULL DEFAULT 0 CHECK (sold_count >= 0),
  show_follow boolean NOT NULL DEFAULT true,
  show_message boolean NOT NULL DEFAULT true,
  indicators jsonb NOT NULL DEFAULT '[{"value":"","label":"Avaliação"},{"value":"","label":"Vendidos"},{"value":"","label":"Envio"}]'::jsonb,
  featured_product_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  footer_text text,
  policies jsonb NOT NULL DEFAULT '{"privacy":"","refund":"","terms":"","shipping":""}'::jsonb,
  footer_logo_url text,
  slug text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  is_default boolean NOT NULL DEFAULT false,
  checkout jsonb NOT NULL DEFAULT '{}'::jsonb,
  show_visit boolean NOT NULL DEFAULT true,
  visit_clickable boolean NOT NULL DEFAULT true,
  favicon_url text,
  show_footer boolean NOT NULL DEFAULT true,
  ai_support jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE UNIQUE INDEX store_settings_slug_key ON public.store_settings (slug);
CREATE UNIQUE INDEX store_settings_one_default ON public.store_settings (is_default) WHERE is_default;
GRANT SELECT ON public.store_settings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_settings TO authenticated;
GRANT ALL ON public.store_settings TO service_role;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "active stores are public" ON public.store_settings FOR SELECT TO anon, authenticated USING (active = true);
CREATE POLICY "admins manage store settings" ON public.store_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER touch_store_settings BEFORE UPDATE ON public.store_settings FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true,
  name text NOT NULL, title text NOT NULL, subtitle text,
  price numeric(10,2) NOT NULL, previous_price numeric(10,2) NOT NULL,
  stock integer NOT NULL DEFAULT 0,
  rating numeric(2,1) NOT NULL DEFAULT 5.0,
  reviews_count integer NOT NULL DEFAULT 0,
  sold_count integer NOT NULL DEFAULT 0,
  offer jsonb NOT NULL DEFAULT '{}'::jsonb,
  media jsonb NOT NULL DEFAULT '[]'::jsonb,
  variants jsonb NOT NULL DEFAULT '[]'::jsonb,
  shipping jsonb NOT NULL DEFAULT '{}'::jsonb,
  warranty text,
  protection jsonb NOT NULL DEFAULT '{}'::jsonb,
  specs jsonb NOT NULL DEFAULT '[]'::jsonb,
  description jsonb NOT NULL DEFAULT '[]'::jsonb,
  creator_videos jsonb NOT NULL DEFAULT '[]'::jsonb,
  reviews jsonb NOT NULL DEFAULT '[]'::jsonb,
  terms text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  sections jsonb NOT NULL DEFAULT '{}'::jsonb,
  store_id uuid REFERENCES public.store_settings(id) ON DELETE RESTRICT,
  variant_combos jsonb NOT NULL DEFAULT '[]'::jsonb,
  display jsonb NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT products_price_positive CHECK (price > 0),
  CONSTRAINT products_previous_price_gte CHECK (previous_price >= price),
  CONSTRAINT products_stock_nonneg CHECK (stock >= 0),
  CONSTRAINT products_rating_range CHECK (rating >= 0 AND rating <= 5),
  CONSTRAINT products_counts_nonneg CHECK (reviews_count >= 0 AND sold_count >= 0),
  CONSTRAINT products_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT products_name_len CHECK (char_length(btrim(name)) >= 2 AND char_length(btrim(title)) >= 2),
  CONSTRAINT products_json_shapes CHECK (
    jsonb_typeof(media)='array' AND jsonb_typeof(variants)='array' AND jsonb_typeof(specs)='array'
    AND jsonb_typeof(description)='array' AND jsonb_typeof(creator_videos)='array' AND jsonb_typeof(reviews)='array'
    AND jsonb_typeof(offer)='object' AND jsonb_typeof(shipping)='object' AND jsonb_typeof(protection)='object'
    AND jsonb_typeof(sections)='object'
    AND jsonb_array_length(creator_videos) <= 7 AND jsonb_array_length(media) <= 20)
);
CREATE INDEX products_store_id_idx ON public.products (store_id);
GRANT SELECT ON public.products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "active products are public" ON public.products FOR SELECT TO anon, authenticated USING (active = true);
CREATE POLICY "admins read all products" ON public.products FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins insert products" ON public.products FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins update products" ON public.products FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins delete products" ON public.products FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER touch_products BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  variant jsonb NOT NULL DEFAULT '{}'::jsonb,
  quantity integer NOT NULL DEFAULT 1,
  unit_price numeric(10,2) NOT NULL,
  subtotal numeric(10,2) NOT NULL,
  shipping_label text,
  shipping_price numeric(10,2) NOT NULL DEFAULT 0,
  total numeric(10,2) NOT NULL,
  customer jsonb NOT NULL DEFAULT '{}'::jsonb,
  address jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'aguardando_pagamento',
  payment jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  store_id uuid REFERENCES public.store_settings(id) ON DELETE RESTRICT,
  payment_provider text, payment_method text, transaction_id text, paid_at timestamptz,
  provider_status text, e2e text, pix_expiration_date timestamptz, total_amount_cents integer,
  meta_purchase_sent_at timestamptz, meta_purchase_event_id text,
  meta_attribution jsonb NOT NULL DEFAULT '{}'::jsonb,
  access_token text NOT NULL DEFAULT encode(extensions.gen_random_bytes(24), 'hex'),
  tracking_params jsonb NOT NULL DEFAULT '{}'::jsonb,
  utmify_sent_status text,
  utmify_sent_at timestamptz
);
CREATE INDEX orders_transaction_id_idx ON public.orders (transaction_id) WHERE transaction_id IS NOT NULL;
CREATE UNIQUE INDEX orders_provider_tx_unique ON public.orders (payment_provider, transaction_id) WHERE transaction_id IS NOT NULL;
CREATE UNIQUE INDEX orders_access_token_key ON public.orders(access_token);
CREATE INDEX orders_pending_created_idx ON public.orders(created_at) WHERE status = 'aguardando_pagamento';
GRANT SELECT ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read orders" ON public.orders FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER touch_orders BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.store_payment_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL UNIQUE REFERENCES public.store_settings(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'none',
  enabled boolean NOT NULL DEFAULT false,
  environment text NOT NULL DEFAULT 'sandbox',
  public_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  secret_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  pix_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_payment_provider_valid CHECK (provider = ANY (ARRAY['none','wappi','freepay','pinpay','blackcat','invictuspay','codefy','umbrellapag','westpay','venuspay','pixxblack','medusapay','mercadopago','asaas'])),
  CONSTRAINT store_payment_environment_valid CHECK (environment IN ('sandbox', 'production')),
  CONSTRAINT store_payment_public_data_object CHECK (jsonb_typeof(public_data) = 'object'),
  CONSTRAINT store_payment_secret_data_object CHECK (jsonb_typeof(secret_data) = 'object'),
  CONSTRAINT store_payment_pix_config_object CHECK (jsonb_typeof(pix_config) = 'object')
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_payment_settings TO authenticated;
GRANT ALL ON public.store_payment_settings TO service_role;
ALTER TABLE public.store_payment_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage store payment settings" ON public.store_payment_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER touch_store_payment_settings BEFORE UPDATE ON public.store_payment_settings FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
COMMENT ON TABLE public.store_payment_settings IS 'Unique active-provider selector and independent payments enabled flag; credentials are a compatibility snapshot for previously published code.';

CREATE TABLE public.order_refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  store_id uuid REFERENCES public.store_settings(id),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  reason text,
  status text NOT NULL DEFAULT 'solicitado' CHECK (status IN ('solicitado','processando','concluido','falhou','manual')),
  provider text, provider_refund_id text, provider_status text, error text, requested_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.order_refunds TO authenticated;
GRANT ALL ON public.order_refunds TO service_role;
ALTER TABLE public.order_refunds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read refunds" ON public.order_refunds FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX order_refunds_order_idx ON public.order_refunds(order_id);
CREATE TRIGGER touch_order_refunds BEFORE UPDATE ON public.order_refunds FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.store_meta_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL UNIQUE REFERENCES public.store_settings(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  pixel_id text,
  track_pending boolean NOT NULL DEFAULT true,
  capi_token text, test_event_code text, test_event_code_set_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_meta_settings TO authenticated;
GRANT ALL ON public.store_meta_settings TO service_role;
ALTER TABLE public.store_meta_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage meta settings" ON public.store_meta_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER touch_store_meta_settings BEFORE UPDATE ON public.store_meta_settings FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.meta_event_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE,
  event_name text NOT NULL, event_id text, order_number text,
  source text NOT NULL DEFAULT 'servidor',
  ok boolean NOT NULL, http_status integer, error text,
  test_mode boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX meta_event_logs_store_idx ON public.meta_event_logs(store_id, created_at DESC);
GRANT SELECT ON public.meta_event_logs TO authenticated;
GRANT ALL ON public.meta_event_logs TO service_role;
ALTER TABLE public.meta_event_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read meta logs" ON public.meta_event_logs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.pix_recovery_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('notice_shown','code_copied','chat_opened','renewed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pix_recovery_events_store_idx ON public.pix_recovery_events(store_id, event_type);
CREATE INDEX pix_recovery_events_order_idx ON public.pix_recovery_events(order_id);
GRANT SELECT ON public.pix_recovery_events TO authenticated;
GRANT ALL ON public.pix_recovery_events TO service_role;
ALTER TABLE public.pix_recovery_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read pix recovery events" ON public.pix_recovery_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

CREATE TABLE public.store_whatsapp_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL UNIQUE REFERENCES public.store_settings(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  provider text NOT NULL DEFAULT 'meta',
  sender text,
  secret_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  public_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  message text NOT NULL DEFAULT '',
  delays integer[] NOT NULL DEFAULT '{15}',
  max_reminders integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_whatsapp_settings TO authenticated;
GRANT ALL ON public.store_whatsapp_settings TO service_role;
ALTER TABLE public.store_whatsapp_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage whatsapp settings" ON public.store_whatsapp_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.whatsapp_pix_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  step integer NOT NULL,
  status text NOT NULL DEFAULT 'processando',
  detail text,
  phone_masked text,
  pix_status text,
  provider_message_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, step)
);
CREATE INDEX whatsapp_pix_reminders_store_idx ON public.whatsapp_pix_reminders(store_id, created_at DESC);
GRANT SELECT ON public.whatsapp_pix_reminders TO authenticated;
GRANT ALL ON public.whatsapp_pix_reminders TO service_role;
ALTER TABLE public.whatsapp_pix_reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read whatsapp reminders" ON public.whatsapp_pix_reminders FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.internal_job_tokens (
  name text PRIMARY KEY,
  token text NOT NULL DEFAULT encode(extensions.gen_random_bytes(32), 'hex')
);
GRANT ALL ON public.internal_job_tokens TO service_role;
ALTER TABLE public.internal_job_tokens ENABLE ROW LEVEL SECURITY;
INSERT INTO public.internal_job_tokens(name) VALUES ('pix_whatsapp') ON CONFLICT DO NOTHING;

CREATE TABLE public.store_utmify_settings (
  store_id uuid PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT false,
  api_token text,
  utm_script_enabled boolean NOT NULL DEFAULT false,
  utm_script_src text,
  pixel_enabled boolean NOT NULL DEFAULT false,
  pixel_id text,
  pixel_script_src text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_utmify_settings TO authenticated;
GRANT ALL ON public.store_utmify_settings TO service_role;
ALTER TABLE public.store_utmify_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage utmify settings" ON public.store_utmify_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.utmify_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  order_number text,
  status text NOT NULL,
  ok boolean NOT NULL,
  http_status integer,
  error text,
  test_mode boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.utmify_logs TO authenticated;
GRANT ALL ON public.utmify_logs TO service_role;
ALTER TABLE public.utmify_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read utmify logs" ON public.utmify_logs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX utmify_logs_store_idx ON public.utmify_logs (store_id, created_at DESC);

CREATE TABLE public.store_magnus_settings (
  store_id uuid PRIMARY KEY REFERENCES public.store_settings(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  api_token text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_magnus_settings TO authenticated;
GRANT ALL ON public.store_magnus_settings TO service_role;
ALTER TABLE public.store_magnus_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage magnus settings" ON public.store_magnus_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.order_shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'magnus',
  send_status text NOT NULL DEFAULT 'enviando' CHECK (send_status IN ('enviando','enviado','falhou','incerto','manual')),
  tracking_code text,
  provider_order_id text,
  provider_shipment_id text,
  delivery_status text NOT NULL DEFAULT 'aguardando_postagem' CHECK (delivery_status IN ('aguardando_postagem','postado','em_transito','saiu_para_entrega','entregue','devolvido','problema')),
  http_status integer,
  error text,
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_shipments_store_idx ON public.order_shipments(store_id, created_at DESC);
GRANT SELECT ON public.order_shipments TO authenticated;
GRANT ALL ON public.order_shipments TO service_role;
ALTER TABLE public.order_shipments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read shipments" ON public.order_shipments FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER touch_order_shipments BEFORE UPDATE ON public.order_shipments FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.store_payment_gateways (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE,
 provider text NOT NULL,
 environment text NOT NULL DEFAULT 'sandbox' CHECK (environment IN ('sandbox','production')),
 public_data jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(public_data)='object'),
 secret_data jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(secret_data)='object'),
 pix_config jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(pix_config)='object'),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(store_id,provider),
 CONSTRAINT store_payment_gateways_provider_check CHECK (provider = ANY (ARRAY['wappi','freepay','pinpay','blackcat','invictuspay','codefy','umbrellapag','westpay','venuspay','pixxblack','medusapay','mercadopago','asaas']))
);
GRANT ALL ON public.store_payment_gateways TO service_role;
ALTER TABLE public.store_payment_gateways ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.store_payment_gateways IS 'Server-only independent credentials per store and provider. No browser access.';

CREATE FUNCTION public.save_store_payment_gateway(p_store_id uuid,p_provider text,p_environment text,p_public_data jsonb,p_secret_data jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 INSERT INTO public.store_payment_settings(store_id) VALUES(p_store_id) ON CONFLICT(store_id) DO NOTHING;
 PERFORM id FROM public.store_payment_settings WHERE store_id=p_store_id FOR UPDATE;
 INSERT INTO public.store_payment_gateways(store_id,provider,environment,public_data,secret_data) VALUES(p_store_id,p_provider,p_environment,p_public_data,p_secret_data)
 ON CONFLICT(store_id,provider) DO UPDATE SET environment=EXCLUDED.environment,public_data=EXCLUDED.public_data,secret_data=store_payment_gateways.secret_data || EXCLUDED.secret_data,updated_at=now();
 UPDATE public.store_payment_settings s SET environment=g.environment,public_data=g.public_data,secret_data=g.secret_data,pix_config=g.pix_config FROM public.store_payment_gateways g WHERE s.store_id=p_store_id AND g.store_id=s.store_id AND g.provider=p_provider AND s.provider=g.provider;
END;
$$;
REVOKE ALL ON FUNCTION public.save_store_payment_gateway(uuid,text,text,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_store_payment_gateway(uuid,text,text,jsonb,jsonb) TO service_role;

CREATE FUNCTION public.activate_store_payment_gateway(p_store_id uuid,p_provider text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE g public.store_payment_gateways; required text[]; k text;
BEGIN
 PERFORM id FROM public.store_payment_settings WHERE store_id=p_store_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Loja sem configuração de pagamentos'; END IF;
 SELECT * INTO g FROM public.store_payment_gateways WHERE store_id=p_store_id AND provider=p_provider FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Gateway não cadastrado'; END IF;
 required := CASE p_provider WHEN 'westpay' THEN ARRAY['public_key','secret_key'] WHEN 'wappi' THEN ARRAY['public_key','secret_key'] WHEN 'freepay' THEN ARRAY['public_key','secret_key'] WHEN 'codefy' THEN ARRAY['public_key','secret_key'] WHEN 'pinpay' THEN ARRAY['secret_key'] WHEN 'mercadopago' THEN ARRAY['access_token'] ELSE ARRAY['api_key'] END;
 FOREACH k IN ARRAY required LOOP
 IF nullif(btrim(COALESCE(g.secret_data->>k,g.public_data->>k,'')),'') IS NULL THEN RAISE EXCEPTION 'Credenciais obrigatórias ausentes'; END IF;
 END LOOP;
 UPDATE public.store_payment_settings SET provider=g.provider,environment=g.environment,public_data=g.public_data,secret_data=g.secret_data,pix_config=g.pix_config WHERE store_id=p_store_id;
END;
$$;
REVOKE ALL ON FUNCTION public.activate_store_payment_gateway(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.activate_store_payment_gateway(uuid,text) TO service_role;

CREATE TABLE public.whatsapp_recovery_dispatch_gate (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  next_attempt_at timestamptz NOT NULL
);
GRANT ALL ON public.whatsapp_recovery_dispatch_gate TO service_role;
ALTER TABLE public.whatsapp_recovery_dispatch_gate ENABLE ROW LEVEL SECURITY;
CREATE POLICY service_only_dispatch_gate ON public.whatsapp_recovery_dispatch_gate FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE OR REPLACE FUNCTION public.claim_whatsapp_recovery_dispatch()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE claimed boolean;
BEGIN
  INSERT INTO public.whatsapp_recovery_dispatch_gate(id, next_attempt_at)
  VALUES (true, clock_timestamp() + interval '5 minutes')
  ON CONFLICT (id) DO UPDATE SET next_attempt_at = clock_timestamp() + interval '5 minutes'
  WHERE whatsapp_recovery_dispatch_gate.next_attempt_at <= clock_timestamp();
  claimed := FOUND;
  RETURN claimed;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_whatsapp_recovery_dispatch() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_whatsapp_recovery_dispatch() TO service_role;
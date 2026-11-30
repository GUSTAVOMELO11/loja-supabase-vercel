CREATE TABLE public.utmify_dashboard_credentials (
 store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE,
 pixel_id text NOT NULL CHECK (pixel_id ~ '^[A-Za-z0-9_-]{4,80}$'),
 api_token text NOT NULL CHECK (length(api_token) BETWEEN 1 AND 300),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (store_id,pixel_id)
);
REVOKE ALL ON public.utmify_dashboard_credentials FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.utmify_dashboard_credentials TO service_role;
ALTER TABLE public.utmify_dashboard_credentials ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.utmify_dashboard_deliveries (
 store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE,
 order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
 pixel_id text NOT NULL,
 status text NOT NULL CHECK (status IN ('waiting_payment','paid','refunded')),
 state text NOT NULL DEFAULT 'sending' CHECK (state IN ('sending','sent','failed')),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (store_id,order_id,pixel_id,status)
);
REVOKE ALL ON public.utmify_dashboard_deliveries FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.utmify_dashboard_deliveries TO service_role;
ALTER TABLE public.utmify_dashboard_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.utmify_logs ADD COLUMN destination_label text NOT NULL DEFAULT 'Principal';
CREATE TABLE public.store_coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE,
  code text NOT NULL,
  discount_type text NOT NULL DEFAULT 'percent',
  discount_value numeric NOT NULL,
  min_subtotal numeric NOT NULL DEFAULT 0,
  max_uses integer,
  once_per_customer boolean NOT NULL DEFAULT false,
  starts_at timestamptz,
  expires_at timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_coupons_type_chk CHECK (discount_type IN ('percent','fixed')),
  CONSTRAINT store_coupons_value_chk CHECK (discount_value > 0),
  CONSTRAINT store_coupons_percent_chk CHECK (discount_type <> 'percent' OR discount_value <= 95),
  CONSTRAINT store_coupons_min_chk CHECK (min_subtotal >= 0),
  CONSTRAINT store_coupons_uses_chk CHECK (max_uses IS NULL OR max_uses > 0),
  CONSTRAINT store_coupons_code_chk CHECK (code ~ '^[A-Z0-9_-]{3,30}$')
);
CREATE UNIQUE INDEX store_coupons_store_code_key ON public.store_coupons (store_id, code);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_coupons TO authenticated;
GRANT ALL ON public.store_coupons TO service_role;

ALTER TABLE public.store_coupons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage store coupons" ON public.store_coupons
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER store_coupons_touch BEFORE UPDATE ON public.store_coupons
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX IF NOT EXISTS orders_coupon_code_idx ON public.orders (store_id, ((product_snapshot->'coupon'->>'code'))) WHERE product_snapshot ? 'coupon';
CREATE TABLE public.store_pix_test_profiles (
  store_id uuid PRIMARY KEY REFERENCES public.store_settings(id) ON DELETE CASCADE,
  customer jsonb NOT NULL,
  address jsonb NOT NULL,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  shipping_cents integer NOT NULL DEFAULT 0 CHECK (shipping_cents >= 0),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.store_pix_test_profiles FROM anon, authenticated, public;
GRANT ALL ON public.store_pix_test_profiles TO service_role;
ALTER TABLE public.store_pix_test_profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.store_pix_tests (
  id uuid PRIMARY KEY,
  store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE,
  provider text NOT NULL,
  environment text NOT NULL,
  configuration_version integer NOT NULL,
  created_by uuid NOT NULL,
  status text NOT NULL CHECK (status IN ('creating','generated','refused','uncertain','paid','expired')),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  shipping_cents integer NOT NULL DEFAULT 0 CHECK (shipping_cents >= 0),
  customer jsonb NOT NULL,
  address jsonb NOT NULL,
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  transaction_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.store_pix_tests FROM anon, authenticated, public;
GRANT ALL ON public.store_pix_tests TO service_role;
ALTER TABLE public.store_pix_tests ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX store_pix_tests_open_lock
  ON public.store_pix_tests (store_id, provider)
  WHERE status IN ('creating','uncertain');
CREATE INDEX store_pix_tests_store_created_idx
  ON public.store_pix_tests (store_id, created_at DESC);

CREATE TRIGGER store_pix_test_profiles_touch BEFORE UPDATE ON public.store_pix_test_profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER store_pix_tests_touch BEFORE UPDATE ON public.store_pix_tests
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
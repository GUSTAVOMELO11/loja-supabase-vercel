CREATE TABLE public.store_theme_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'Versão',
  snapshot jsonb NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_theme_versions TO authenticated;
GRANT ALL ON public.store_theme_versions TO service_role;

ALTER TABLE public.store_theme_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins manage theme versions" ON public.store_theme_versions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE INDEX store_theme_versions_store_idx ON public.store_theme_versions (store_id, created_at DESC);
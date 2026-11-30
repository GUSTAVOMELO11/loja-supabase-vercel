ALTER TABLE public.store_settings ADD COLUMN tracking_page jsonb NOT NULL DEFAULT '{}'::jsonb;
COMMENT ON COLUMN public.store_settings.tracking_page IS 'Textos editáveis da página pública de rastreamento de pedido (Editor Visual).';

CREATE TABLE public.tracking_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE,
  identifier text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tracking_verifications_identifier_idx ON public.tracking_verifications (identifier, created_at DESC);
GRANT ALL ON public.tracking_verifications TO service_role;
ALTER TABLE public.tracking_verifications ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.tracking_verifications IS 'Códigos temporários de verificação de identidade para consulta pública de rastreamento. Acesso apenas via servidor.';
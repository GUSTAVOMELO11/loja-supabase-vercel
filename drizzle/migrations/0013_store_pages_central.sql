CREATE TABLE public.store_pages (store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE, id text NOT NULL, slug text NOT NULL, name text NOT NULL, kind text NOT NULL DEFAULT 'custom', content jsonb NOT NULL DEFAULT '{}'::jsonb, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(store_id,id), UNIQUE(store_id,slug));
GRANT SELECT ON public.store_pages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_pages TO authenticated;
GRANT ALL ON public.store_pages TO service_role;
ALTER TABLE public.store_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY pages_public_read ON public.store_pages FOR SELECT TO anon USING (EXISTS (SELECT 1 FROM public.store_settings s WHERE s.id=store_id AND s.active));
CREATE POLICY pages_admin ON public.store_pages FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TABLE public.store_page_drafts (store_id uuid NOT NULL REFERENCES public.store_settings(id) ON DELETE CASCADE, id text NOT NULL, content jsonb NOT NULL DEFAULT '{}'::jsonb, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(store_id,id));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_page_drafts TO authenticated;
GRANT ALL ON public.store_page_drafts TO service_role;
ALTER TABLE public.store_page_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY page_drafts_admin ON public.store_page_drafts FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE OR REPLACE FUNCTION public.mutate_store_page(p_store_id uuid,p_id text,p_action text,p_content jsonb DEFAULT NULL) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
DECLARE s public.store_settings; used boolean; existing public.store_pages;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso restrito ao administrador.'; END IF;
 SELECT * INTO s FROM public.store_settings WHERE id=p_store_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Loja não encontrada.'; END IF;
 SELECT * INTO existing FROM public.store_pages WHERE store_id=p_store_id AND id=p_id FOR UPDATE;
 IF p_action IN ('delete','hide') THEN
  IF p_id IN ('privacy','refund','shipping','terms','tracking') THEN RAISE EXCEPTION 'As páginas existentes são preservadas.'; END IF;
  used := jsonb_path_exists(COALESCE(s.header,'{}'::jsonb),'$.**.page ? (@ == $id)',jsonb_build_object('id',p_id)) OR jsonb_path_exists(COALESCE(s.home,'{}'::jsonb),'$.**.page ? (@ == $id)',jsonb_build_object('id',p_id)) OR EXISTS(SELECT 1 FROM public.store_pages p WHERE p.store_id=p_store_id AND p.id<>p_id AND jsonb_path_exists(p.content,'$.**.page ? (@ == $id)',jsonb_build_object('id',p_id)));
  IF existing.id IS NOT NULL THEN used := used OR position('/pagina/'||existing.slug in COALESCE(s.header,'{}'::jsonb)::text)>0 OR position('/pagina/'||existing.slug in COALESCE(s.home,'{}'::jsonb)::text)>0; END IF;
  IF used THEN RAISE EXCEPTION 'Página utilizada em links. Remova os vínculos antes de ocultar ou excluir.'; END IF;
  DELETE FROM public.store_pages WHERE store_id=p_store_id AND id=p_id;
  IF p_action='delete' THEN DELETE FROM public.store_page_drafts WHERE store_id=p_store_id AND id=p_id; END IF;
 ELSIF p_action='publish' THEN
  INSERT INTO public.store_pages(store_id,id,slug,name,kind,content) VALUES(p_store_id,p_id,p_content->>'slug',p_content->>'name',p_content->>'kind',p_content) ON CONFLICT(store_id,id) DO UPDATE SET slug=EXCLUDED.slug,name=EXCLUDED.name,kind=EXCLUDED.kind,content=EXCLUDED.content,updated_at=now();
 ELSE RAISE EXCEPTION 'Ação inválida.'; END IF;
END; $$;
REVOKE ALL ON FUNCTION public.mutate_store_page(uuid,text,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mutate_store_page(uuid,text,text,jsonb) TO authenticated;
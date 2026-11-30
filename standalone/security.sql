-- No signup automatically becomes an administrator, including the first one.
CREATE OR REPLACE FUNCTION public.grant_first_user_admin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'user') ON CONFLICT DO NOTHING;
 RETURN NEW;
END; $$;
-- Apply only after the inherited schema, in the new empty project.
-- Backend service operations still work; direct authenticated administration requires MFA.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname='public'
    AND tablename NOT IN ('user_roles','products','store_settings','store_pages') LOOP
    EXECUTE format('CREATE POLICY standalone_admin_mfa ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((auth.jwt()->>''aal'') = ''aal2'') WITH CHECK ((auth.jwt()->>''aal'') = ''aal2'')',r.tablename);
  END LOOP;
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname='public'
    AND tablename IN ('user_roles','products','store_settings','store_pages') LOOP
    EXECUTE format('CREATE POLICY standalone_insert_mfa ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((auth.jwt()->>''aal'') = ''aal2'')',r.tablename);
    EXECUTE format('CREATE POLICY standalone_update_mfa ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING ((auth.jwt()->>''aal'') = ''aal2'') WITH CHECK ((auth.jwt()->>''aal'') = ''aal2'')',r.tablename);
    EXECUTE format('CREATE POLICY standalone_delete_mfa ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING ((auth.jwt()->>''aal'') = ''aal2'')',r.tablename);
  END LOOP;
END $$;
CREATE POLICY standalone_product_read_mfa ON public.products AS RESTRICTIVE FOR SELECT TO authenticated
 USING (active OR ((auth.jwt()->>'aal') = 'aal2'));
CREATE POLICY standalone_store_read_mfa ON public.store_settings AS RESTRICTIVE FOR SELECT TO authenticated
 USING (active OR ((auth.jwt()->>'aal') = 'aal2'));
CREATE POLICY standalone_pages_read_mfa ON public.store_pages AS RESTRICTIVE FOR SELECT TO authenticated
 USING ((auth.jwt()->>'aal') = 'aal2');
CREATE POLICY standalone_roles_read ON public.user_roles AS RESTRICTIVE FOR SELECT TO authenticated
 USING (user_id = auth.uid() OR ((auth.jwt()->>'aal') = 'aal2'));
-- No browser should directly execute server-only payment/automation RPCs.
-- has_role must stay available before TOTP enrolment, and mutate_store_page is
-- used with a verified user session; enforce MFA inside that one function.
DO $$
DECLARE r record; definition text;
BEGIN
  FOR r IN SELECT p.oid,p.proname,pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.prokind='f'
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid=p.oid AND d.deptype='e') LOOP
    IF r.proname='has_role' THEN CONTINUE; END IF;
    EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM PUBLIC, anon, authenticated',r.proname,r.args);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(%s) TO service_role',r.proname,r.args);
    IF r.proname='mutate_store_page' THEN
      definition := pg_get_functiondef(r.oid);
      IF position('BEGIN' IN definition)=0 THEN RAISE EXCEPTION 'Review mutate_store_page before setup'; END IF;
      definition := regexp_replace(definition,'BEGIN',E'BEGIN\n IF current_user <> ''service_role'' AND (auth.jwt()->>''aal'') IS DISTINCT FROM ''aal2'' THEN RAISE EXCEPTION ''MFA required''; END IF;');
      EXECUTE definition;
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(%s) TO authenticated',r.proname,r.args);
    END IF;
  END LOOP;
END $$;
-- Uploads/signing use the existing admin-checked server endpoints.
INSERT INTO storage.buckets(id,name,public) VALUES('product-images','product-images',false)
 ON CONFLICT(id) DO NOTHING;
INSERT INTO storage.buckets(id,name,public,file_size_limit)
 VALUES('store-service-tickets','store-service-tickets',false,10485760)
 ON CONFLICT(id) DO NOTHING;

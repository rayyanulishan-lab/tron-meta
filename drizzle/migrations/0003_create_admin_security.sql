CREATE TABLE public.admin_security (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  slug text NOT NULL DEFAULT 'tm-control-9f3ax27q',
  password_1 text,
  password_2 text,
  security_password text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.admin_security TO service_role;

ALTER TABLE public.admin_security ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.set_admin_slug(p_slug text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slug text := trim(both '/' from coalesce(p_slug, ''));
BEGIN
  IF v_slug !~ '^[A-Za-z0-9._~-]{4,64}$' THEN
    RAISE EXCEPTION 'Slug must be 4-64 chars: letters, numbers, dot, dash, underscore';
  END IF;
  INSERT INTO public.admin_security (id, slug, updated_at)
  VALUES (true, v_slug, now())
  ON CONFLICT (id) DO UPDATE SET slug = EXCLUDED.slug, updated_at = now();
  RETURN v_slug;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_admin_passwords(p_password_1 text, p_password_2 text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_p1 text := nullif(trim(coalesce(p_password_1, '')), '');
  v_p2 text := nullif(trim(coalesce(p_password_2, '')), '');
BEGIN
  IF v_p1 IS NULL OR length(v_p1) < 6 THEN
    RAISE EXCEPTION 'Primary password must be at least 6 characters';
  END IF;
  IF v_p2 IS NOT NULL AND length(v_p2) < 6 THEN
    RAISE EXCEPTION 'Second password must be at least 6 characters';
  END IF;
  IF v_p2 IS NOT NULL AND v_p2 = v_p1 THEN
    RAISE EXCEPTION 'The two passwords must be different';
  END IF;
  INSERT INTO public.admin_security (id, password_1, password_2, updated_at)
  VALUES (true, v_p1, v_p2, now())
  ON CONFLICT (id) DO UPDATE SET password_1 = EXCLUDED.password_1, password_2 = EXCLUDED.password_2, updated_at = now();
  RETURN 'Admin passwords updated';
END;
$$;

CREATE OR REPLACE FUNCTION public.set_security_center_password(p_password text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_p text := nullif(trim(coalesce(p_password, '')), '');
BEGIN
  IF v_p IS NULL OR length(v_p) < 6 THEN
    RAISE EXCEPTION 'Security password must be at least 6 characters';
  END IF;
  INSERT INTO public.admin_security (id, security_password, updated_at)
  VALUES (true, v_p, now())
  ON CONFLICT (id) DO UPDATE SET security_password = EXCLUDED.security_password, updated_at = now();
  RETURN 'Security center password updated';
END;
$$;

REVOKE ALL ON FUNCTION public.set_admin_slug(text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_admin_passwords(text, text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_security_center_password(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_admin_slug(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_admin_passwords(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_security_center_password(text) TO service_role;
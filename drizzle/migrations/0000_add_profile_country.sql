ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS country text;

UPDATE public.profiles p
SET country = COALESCE(
  NULLIF(trim(u.raw_user_meta_data ->> 'country'), ''),
  NULLIF(trim(u.raw_user_meta_data ->> 'signup_country'), '')
)
FROM auth.users u
WHERE u.id = p.user_id AND p.country IS NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_ref_code TEXT;
  v_referrer_id UUID;
BEGIN
  v_ref_code := NEW.raw_user_meta_data ->> 'referred_by';

  IF v_ref_code IS NOT NULL AND length(v_ref_code) > 0 THEN
    SELECT user_id INTO v_referrer_id
    FROM public.profiles
    WHERE ref_code = v_ref_code
    LIMIT 1;
  END IF;

  INSERT INTO public.profiles (
    user_id,
    ref_code,
    referred_by,
    email,
    username,
    country
  )
  VALUES (
    NEW.id,
    public.generate_ref_code(),
    v_referrer_id,
    NEW.email,
    NEW.raw_user_meta_data ->> 'username',
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'country', NEW.raw_user_meta_data ->> 'signup_country')), '')
  );

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_own_profile(p_full_name text DEFAULT NULL::text, p_phone text DEFAULT NULL::text, p_address text DEFAULT NULL::text, p_avatar_url text DEFAULT NULL::text, p_username text DEFAULT NULL::text, p_country text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE profiles
  SET
    full_name = COALESCE(p_full_name, full_name),
    phone = COALESCE(p_phone, phone),
    address = COALESCE(p_address, address),
    avatar_url = COALESCE(p_avatar_url, avatar_url),
    username = COALESCE(p_username, username),
    country = COALESCE(NULLIF(trim(p_country), ''), country),
    updated_at = now()
  WHERE user_id = auth.uid();
END;
$function$;

COMMENT ON FUNCTION public.binary_leaderboard(text) IS 'DEPRECATED: replaced by binary_leaderboard_v2 which also returns country';

CREATE OR REPLACE FUNCTION public.binary_leaderboard_v2(p_period text DEFAULT 'today'::text)
 RETURNS TABLE(rank integer, display_name text, uid text, country text, profit numeric, wins bigint, total bigint, win_rate numeric, is_me boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH since AS (
    SELECT CASE WHEN p_period = 'week' THEN now() - interval '7 days'
                WHEN p_period = 'all' THEN timestamptz '1970-01-01'
                ELSE date_trunc('day', now()) END AS ts
  ),
  agg AS (
    SELECT bt.user_id,
           SUM(bt.payout_amount - bt.amount) AS profit,
           COUNT(*) FILTER (WHERE bt.status = 'win') AS wins,
           COUNT(*) AS total
    FROM public.binary_trades bt, since
    WHERE bt.is_demo = false
      AND bt.status <> 'pending'
      AND bt.settled_at >= since.ts
    GROUP BY bt.user_id
  )
  SELECT (ROW_NUMBER() OVER (ORDER BY a.profit DESC))::integer AS rank,
         COALESCE(NULLIF(trim(p.username), ''), NULLIF(trim(p.full_name), ''), 'Trader ' || COALESCE(right(p.uid, 4), '0000')) AS display_name,
         COALESCE(p.uid, '') AS uid,
         COALESCE(p.country, '') AS country,
         round(a.profit, 2) AS profit,
         a.wins,
         a.total,
         CASE WHEN a.total > 0 THEN round(a.wins * 100.0 / a.total, 1) ELSE 0 END AS win_rate,
         (a.user_id = auth.uid()) AS is_me
  FROM agg a
  JOIN public.profiles p ON p.user_id = a.user_id
  ORDER BY a.profit DESC
  LIMIT 50;
$function$;

GRANT EXECUTE ON FUNCTION public.binary_leaderboard_v2(text) TO authenticated, anon, service_role;
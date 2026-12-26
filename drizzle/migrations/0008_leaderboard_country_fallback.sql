UPDATE public.profiles p
SET country = COALESCE(NULLIF(trim(u.raw_user_meta_data ->> 'country'), ''), NULLIF(trim(u.raw_user_meta_data ->> 'signup_country'), ''))
FROM auth.users u
WHERE u.id = p.user_id AND (p.country IS NULL OR trim(p.country) = '');

CREATE OR REPLACE FUNCTION public.binary_leaderboard_v2(p_period text DEFAULT 'today'::text)
 RETURNS TABLE(rank integer, display_name text, uid text, country text, profit numeric, wins bigint, total bigint, win_rate numeric, is_me boolean)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  WITH since AS (
    SELECT CASE WHEN p_period = 'week' THEN now() - interval '7 days'
                WHEN p_period = 'all' THEN timestamptz '1970-01-01'
                ELSE date_trunc('day', now()) END AS ts
  ),
  agg AS (
    SELECT bt.user_id, SUM(bt.payout_amount - bt.amount) AS profit,
           COUNT(*) FILTER (WHERE bt.status = 'win') AS wins, COUNT(*) AS total
    FROM public.binary_trades bt, since
    WHERE bt.is_demo = false AND bt.status <> 'pending' AND bt.settled_at >= since.ts
    GROUP BY bt.user_id
  )
  SELECT (ROW_NUMBER() OVER (ORDER BY a.profit DESC))::integer,
         COALESCE(NULLIF(trim(p.username), ''), NULLIF(trim(p.full_name), ''), 'Trader ' || COALESCE(right(p.uid, 4), '0000')),
         COALESCE(p.uid, ''),
         COALESCE(NULLIF(trim(p.country), ''), NULLIF(trim(u.raw_user_meta_data ->> 'country'), ''), NULLIF(trim(u.raw_user_meta_data ->> 'signup_country'), ''), ''),
         round(a.profit, 2), a.wins, a.total,
         CASE WHEN a.total > 0 THEN round(a.wins * 100.0 / a.total, 1) ELSE 0 END,
         (a.user_id = auth.uid())
  FROM agg a
  JOIN public.profiles p ON p.user_id = a.user_id
  LEFT JOIN auth.users u ON u.id = a.user_id
  WHERE COALESCE(p.leaderboard_hidden, false) = false AND COALESCE(p.is_banned, false) = false
  ORDER BY a.profit DESC
  LIMIT 50;
$function$;

GRANT EXECUTE ON FUNCTION public.binary_leaderboard_v2(text) TO authenticated, anon, service_role;

CREATE OR REPLACE FUNCTION public.sync_profile_country_from_auth()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.country IS NULL OR trim(NEW.country) = '' THEN
    SELECT COALESCE(NULLIF(trim(u.raw_user_meta_data ->> 'country'), ''), NULLIF(trim(u.raw_user_meta_data ->> 'signup_country'), ''))
      INTO NEW.country FROM auth.users u WHERE u.id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profile_country_fill ON public.profiles;
CREATE TRIGGER trg_profile_country_fill BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.sync_profile_country_from_auth();
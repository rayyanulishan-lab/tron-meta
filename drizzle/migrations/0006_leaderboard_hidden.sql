ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS leaderboard_hidden boolean NOT NULL DEFAULT false;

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
  WHERE COALESCE(p.leaderboard_hidden, false) = false
    AND COALESCE(p.is_banned, false) = false
  ORDER BY a.profit DESC
  LIMIT 50;
$function$;

GRANT EXECUTE ON FUNCTION public.binary_leaderboard_v2(text) TO authenticated, anon, service_role;
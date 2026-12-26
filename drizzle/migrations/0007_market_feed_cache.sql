CREATE TABLE IF NOT EXISTS public.market_feed_cache (
  cache_key text PRIMARY KEY,
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.market_feed_cache TO anon;
GRANT SELECT ON public.market_feed_cache TO authenticated;
GRANT ALL ON public.market_feed_cache TO service_role;

ALTER TABLE public.market_feed_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "market feed cache is public" ON public.market_feed_cache
  FOR SELECT USING (true);
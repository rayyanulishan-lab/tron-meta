/*
# TRON Meta schema part 2 (trading, KYC, spot, demo accounts, missing functions)

1. Summary
   - Adds the tables and functions the original project created through its
     dashboard migrations: binary options, spot trading, demo accounts, KYC,
     admin security and SMTP settings, plus all missing RPCs.
2. New Tables
   - binary_trades, binary_demo_accounts
   - spot_trades, spot_orders, user_crypto_assets
   - market_shaping, market_feed_cache
   - kyc_submissions, smtp_settings, admin_security
3. Security
   - RLS enabled on every table with owner/admin scoped policies.
   - SECURITY DEFINER RPCs enforce ownership via auth.uid().
4. Notes
   - Idempotent: IF NOT EXISTS / DROP-first policies, safe to re-run.
   - generate_fake_leaderboard_data / update_leaderboard_daily were created in
     a preceding statement and are re-asserted here for replay safety.
*/

-- ===== Re-assert leaderboard functions (numeric casts for random()) =====
CREATE OR REPLACE FUNCTION public.generate_fake_leaderboard_data()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  fake_names text[] := ARRAY[
    'Alex Thompson','Maria Rodriguez','John Smith','Sarah Chen','David Wilson',
    'Emma Johnson','Michael Brown','Lisa Wang','Robert Davis','Anna Miller',
    'James Garcia','Sophie Martin','Kevin Lee','Rachel Green','Daniel Kim',
    'Isabella Lopez','Matthew Taylor','Olivia Anderson','Andrew Martinez',
    'Grace Liu','Tyler Jackson','Mia White','Brandon Hall','Chloe Young',
    'Jacob Harris','Zoe Clark','Ryan Lewis','Ava Robinson','Noah Walker',
    'Lily Turner','Lucas Phillips','Maya Patel','Ethan Campbell','Aria Scott',
    'Sebastian Reed','Nora Parker','Alexander Evans','Ruby Collins','Benjamin Stewart',
    'Stella Morris','Caleb Cooper','Luna Bailey','Owen Richardson','Aurora Cox',
    'Henry Ward','Violet Hughes','Leo Flores','Hazel Washington','Felix Butler',
    'Iris Peterson'
  ];
  countries_info text[][] := ARRAY[
    ARRAY['US','US'],ARRAY['CA','CA'],ARRAY['GB','GB'],ARRAY['DE','DE'],
    ARRAY['FR','FR'],ARRAY['IT','IT'],ARRAY['ES','ES'],ARRAY['NL','NL'],
    ARRAY['AU','AU'],ARRAY['JP','JP'],ARRAY['KR','KR'],ARRAY['SG','SG'],
    ARRAY['BR','BR'],ARRAY['MX','MX'],ARRAY['IN','IN'],ARRAY['CN','CN'],
    ARRAY['ZA','ZA'],ARRAY['AE','AE'],ARRAY['CH','CH'],ARRAY['SE','SE']
  ];
  i integer;
  c text[];
  invest numeric;
  earn numeric;
BEGIN
  IF EXISTS (SELECT 1 FROM public.leaderboard) THEN RETURN; END IF;
  FOR i IN 1..50 LOOP
    c := countries_info[1 + floor(random() * array_length(countries_info, 1))];
    invest := round((500 + random() * 49500)::numeric, 2);
    earn := round(invest * (0.05 + (random() * 0.15)::numeric), 2);
    INSERT INTO public.leaderboard (rank, name, earnings, investment_amount, country_code, country_flag, is_admin_edited, last_updated)
    VALUES (i, fake_names[i], earn, invest, c[1], c[2], false, now());
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.update_leaderboard_daily()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  rec RECORD;
  random_country text[];
  growth_factor numeric;
  fake_names text[] := ARRAY[
    'Alex Thompson','Maria Rodriguez','John Smith','Sarah Chen','David Wilson',
    'Emma Johnson','Michael Brown','Lisa Wang','Robert Davis','Anna Miller',
    'James Garcia','Sophie Martin','Kevin Lee','Rachel Green','Daniel Kim',
    'Isabella Lopez','Matthew Taylor','Olivia Anderson','Andrew Martinez',
    'Grace Liu','Tyler Jackson','Mia White','Brandon Hall','Chloe Young',
    'Jacob Harris','Zoe Clark','Ryan Lewis','Ava Robinson','Noah Walker',
    'Lily Turner','Lucas Phillips','Maya Patel','Ethan Campbell','Aria Scott',
    'Sebastian Reed','Nora Parker','Alexander Evans','Ruby Collins','Benjamin Stewart',
    'Stella Morris','Caleb Cooper','Luna Bailey','Owen Richardson','Aurora Cox',
    'Henry Ward','Violet Hughes','Leo Flores','Hazel Washington','Felix Butler',
    'Iris Peterson'
  ];
  countries_info text[][] := ARRAY[
    ARRAY['US','US'],ARRAY['CA','CA'],ARRAY['GB','GB'],ARRAY['DE','DE'],
    ARRAY['FR','FR'],ARRAY['IT','IT'],ARRAY['ES','ES'],ARRAY['NL','NL'],
    ARRAY['AU','AU'],ARRAY['JP','JP'],ARRAY['KR','KR'],ARRAY['SG','SG'],
    ARRAY['BR','BR'],ARRAY['MX','MX'],ARRAY['IN','IN'],ARRAY['CN','CN'],
    ARRAY['ZA','ZA'],ARRAY['AE','AE'],ARRAY['CH','CH'],ARRAY['SE','SE']
  ];
BEGIN
  FOR rec IN
    SELECT id FROM public.leaderboard WHERE is_admin_edited = false
  LOOP
    IF random() < 0.1 THEN
      random_country := countries_info[1 + floor(random() * array_length(countries_info, 1))];
      UPDATE public.leaderboard
      SET name = fake_names[1 + floor(random() * array_length(fake_names, 1))],
          country_code = random_country[1],
          country_flag = random_country[2],
          investment_amount = (500 + (random() * 49500))::numeric,
          earnings = ((500 + (random() * 49500)) * (0.05 + (random() * 0.15)::numeric))::numeric,
          last_updated = now()
      WHERE id = rec.id;
    ELSE
      growth_factor := 1.02 + (random() * 0.08);
      UPDATE public.leaderboard
      SET investment_amount = investment_amount * growth_factor,
          earnings = earnings * growth_factor,
          last_updated = now()
      WHERE id = rec.id;
    END IF;
  END LOOP;

  WITH ranked_users AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY earnings DESC) as new_rank
    FROM public.leaderboard
  )
  UPDATE public.leaderboard
  SET rank = ranked_users.new_rank
  FROM ranked_users
  WHERE public.leaderboard.id = ranked_users.id;
END $$;

-- ===== Re-assert withdraw_passwords table (created in pre-step) =====
CREATE TABLE IF NOT EXISTS public.withdraw_passwords (
  user_id uuid PRIMARY KEY,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.withdraw_passwords ENABLE ROW LEVEL SECURITY;

-- ===== profiles + leaderboard extension columns (re-assert) =====
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text,
  ADD COLUMN IF NOT EXISTS uid text,
  ADD COLUMN IF NOT EXISTS is_banned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ban_reason text,
  ADD COLUMN IF NOT EXISTS banned_until timestamptz,
  ADD COLUMN IF NOT EXISTS withdrawals_locked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS trading_locked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS leaderboard_hidden boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS country text;

ALTER TABLE public.leaderboard
ADD COLUMN IF NOT EXISTS country_code text DEFAULT 'US',
ADD COLUMN IF NOT EXISTS country_flag text DEFAULT 'US',
ADD COLUMN IF NOT EXISTS investment_amount numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_updated timestamptz DEFAULT now(),
ADD COLUMN IF NOT EXISTS is_admin_edited boolean DEFAULT false;

-- ===== Binary trading =====
CREATE TABLE IF NOT EXISTS public.binary_trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  coin_symbol text NOT NULL,
  coin_name text NOT NULL,
  direction text NOT NULL,
  amount numeric NOT NULL,
  entry_price numeric NOT NULL,
  exit_price numeric,
  duration_seconds integer NOT NULL,
  expire_at timestamptz NOT NULL,
  placed_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz,
  status text NOT NULL DEFAULT 'pending',
  payout_amount numeric NOT NULL DEFAULT 0,
  payout_rate numeric NOT NULL DEFAULT 85,
  close_bias numeric,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.binary_trades ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own binary trades" ON public.binary_trades;
CREATE POLICY "Users read own binary trades" ON public.binary_trades
FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own pending binary trades" ON public.binary_trades;
CREATE POLICY "Users update own pending binary trades" ON public.binary_trades
FOR UPDATE TO authenticated
USING (auth.uid() = user_id AND status = 'pending' AND is_demo = true)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own binary trades" ON public.binary_trades;
CREATE POLICY "Users insert own binary trades" ON public.binary_trades
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT ON public.binary_trades TO authenticated;
GRANT UPDATE (status, exit_price, settled_at, expire_at, updated_at) ON public.binary_trades TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.binary_trades TO service_role;

CREATE TABLE IF NOT EXISTS public.binary_demo_accounts (
  user_id uuid PRIMARY KEY,
  balance numeric NOT NULL DEFAULT 10000,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.binary_demo_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own demo account" ON public.binary_demo_accounts;
CREATE POLICY "Users read own demo account" ON public.binary_demo_accounts
FOR SELECT TO authenticated USING (auth.uid() = user_id);

GRANT SELECT ON public.binary_demo_accounts TO authenticated;
GRANT ALL ON public.binary_demo_accounts TO service_role;

-- ===== Spot trading =====
CREATE TABLE IF NOT EXISTS public.spot_trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  coin_id text NOT NULL,
  coin_symbol text NOT NULL,
  coin_name text NOT NULL,
  trade_type text NOT NULL,
  price numeric NOT NULL,
  quantity numeric NOT NULL,
  total_usdt numeric NOT NULL,
  fee_rate numeric NOT NULL DEFAULT 0.001,
  fee_amount numeric NOT NULL DEFAULT 0,
  net_usdt numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.spot_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  coin_id text NOT NULL,
  coin_symbol text NOT NULL,
  coin_name text NOT NULL,
  order_type text NOT NULL,
  target_price numeric NOT NULL,
  usdt_amount numeric,
  coin_qty numeric,
  locked_cost_usdt numeric,
  status text NOT NULL DEFAULT 'open',
  filled_at timestamptz,
  filled_trade_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_crypto_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  coin_id text NOT NULL,
  coin_symbol text NOT NULL,
  coin_name text NOT NULL,
  quantity numeric NOT NULL DEFAULT 0,
  total_spent_usdt numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, coin_id)
);

ALTER TABLE public.spot_trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spot_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_crypto_assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own spot trades" ON public.spot_trades;
CREATE POLICY "Users read own spot trades" ON public.spot_trades
FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users read own spot orders" ON public.spot_orders;
CREATE POLICY "Users read own spot orders" ON public.spot_orders
FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users read own crypto assets" ON public.user_crypto_assets;
CREATE POLICY "Users read own crypto assets" ON public.user_crypto_assets
FOR SELECT TO authenticated USING (auth.uid() = user_id);

GRANT SELECT ON public.spot_trades TO authenticated;
GRANT SELECT ON public.spot_orders TO authenticated;
GRANT SELECT ON public.user_crypto_assets TO authenticated;
GRANT ALL ON public.spot_trades TO service_role;
GRANT ALL ON public.spot_orders TO service_role;
GRANT ALL ON public.user_crypto_assets TO service_role;

-- ===== Market shaping / feed cache =====
CREATE TABLE IF NOT EXISTS public.market_shaping (
  coin_symbol text NOT NULL,
  expire_bucket bigint NOT NULL,
  expire_ms bigint NOT NULL,
  window_ms bigint NOT NULL DEFAULT 60000,
  seed text NOT NULL,
  side integer NOT NULL,
  strike numeric NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (coin_symbol, expire_bucket)
);

ALTER TABLE public.market_shaping ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Signed-in users can view market shaping" ON public.market_shaping;
CREATE POLICY "Signed-in users can view market shaping" ON public.market_shaping
FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

GRANT SELECT ON public.market_shaping TO authenticated, anon;
GRANT ALL ON public.market_shaping TO service_role;

CREATE TABLE IF NOT EXISTS public.market_feed_cache (
  cache_key text PRIMARY KEY,
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.market_feed_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Signed-in users can view market feed cache" ON public.market_feed_cache;
CREATE POLICY "Signed-in users can view market feed cache" ON public.market_feed_cache
FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

GRANT SELECT ON public.market_feed_cache TO authenticated, anon;
GRANT ALL ON public.market_feed_cache TO service_role;

-- ===== KYC =====
DO $$ BEGIN
  CREATE TYPE public.kyc_status AS ENUM ('unverified','pending','verified','rejected','info_requested');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.kyc_document_type AS ENUM ('nid','passport','driving_license','visa');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.kyc_submissions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  document_type public.kyc_document_type NOT NULL,
  document_number text NOT NULL,
  full_name text NOT NULL,
  date_of_birth text,
  country text,
  front_path text NOT NULL,
  back_path text,
  selfie_path text NOT NULL,
  status public.kyc_status NOT NULL DEFAULT 'pending',
  rejection_reason text,
  info_request_note text,
  info_requested_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid,
  ai_quality_report jsonb,
  ai_checked_at timestamptz,
  ai_model text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.kyc_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own kyc submissions" ON public.kyc_submissions;
CREATE POLICY "Users read own kyc submissions" ON public.kyc_submissions
FOR SELECT TO authenticated USING (auth.uid() = user_id);

GRANT SELECT ON public.kyc_submissions TO authenticated;
GRANT ALL ON public.kyc_submissions TO service_role;

-- ===== Admin config =====
CREATE TABLE IF NOT EXISTS public.smtp_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  host text NOT NULL,
  port integer NOT NULL DEFAULT 465,
  username text NOT NULL,
  password text NOT NULL,
  sender_name text NOT NULL DEFAULT 'TRON Meta',
  from_email text,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.smtp_settings TO service_role;
ALTER TABLE public.smtp_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.admin_security (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  slug text NOT NULL DEFAULT 'tm-control-9f3ax27q',
  password_1 text,
  password_2 text,
  security_password text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.admin_security TO service_role;
ALTER TABLE public.admin_security ENABLE ROW LEVEL SECURITY;

-- ===== RPC: log_user_activity =====
CREATE OR REPLACE FUNCTION public.log_user_activity(
  p_user_id uuid, p_activity_type text, p_description text, p_amount numeric DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_log_id uuid;
BEGIN
  IF p_user_id IS NULL OR p_user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  INSERT INTO public.user_activity_logs (user_id, activity_type, description, amount)
  VALUES (p_user_id, p_activity_type, p_description, p_amount)
  RETURNING id INTO v_log_id;
  RETURN v_log_id;
END $$;

REVOKE EXECUTE ON FUNCTION public.log_user_activity(uuid, text, text, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_user_activity(uuid, text, text, numeric) TO authenticated, service_role;

-- ===== RPC: bootstrap_profile =====
CREATE OR REPLACE FUNCTION public.bootstrap_profile()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RETURN; END IF;
  INSERT INTO public.profiles (user_id, ref_code, email)
  VALUES (v_user, public.generate_ref_code(),
          (SELECT email FROM auth.users WHERE id = v_user))
  ON CONFLICT (user_id) DO NOTHING;
END $$;

REVOKE EXECUTE ON FUNCTION public.bootstrap_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bootstrap_profile() TO authenticated;

-- ===== RPC: is_username_available =====
CREATE OR REPLACE FUNCTION public.is_username_available(p_username text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE lower(username) = lower(trim(p_username))
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_username_available(text) TO authenticated, anon;

-- ===== RPC: set_own_username =====
CREATE OR REPLACE FUNCTION public.set_own_username(p_username text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_username text := lower(trim(p_username));
BEGIN
  IF v_username !~ '^[a-z0-9_]{3,20}$' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Use 3-20 characters: letters, numbers or underscore.');
  END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = v_username AND user_id <> auth.uid()) THEN
    RETURN jsonb_build_object('success', false, 'error', 'This username is not available.');
  END IF;
  UPDATE public.profiles SET username = v_username, updated_at = now() WHERE user_id = auth.uid();
  RETURN jsonb_build_object('success', true);
END $$;

REVOKE EXECUTE ON FUNCTION public.set_own_username(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_own_username(text) TO authenticated;

-- ===== RPC: generate_user_uid =====
CREATE OR REPLACE FUNCTION public.generate_user_uid()
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid text;
BEGIN
  LOOP
    v_uid := lpad((floor(random() * 1000000))::text, 6, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE uid = v_uid);
  END LOOP;
  RETURN v_uid;
END $$;

-- ===== RPC: binary_demo_topup =====
CREATE OR REPLACE FUNCTION public.binary_demo_topup(p_reset boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_balance numeric;
BEGIN
  INSERT INTO public.binary_demo_accounts (user_id, balance)
  VALUES (auth.uid(), 10000)
  ON CONFLICT (user_id) DO UPDATE SET updated_at = now()
  RETURNING balance INTO v_balance;

  IF p_reset THEN
    UPDATE public.binary_demo_accounts SET balance = 10000, updated_at = now()
    WHERE user_id = auth.uid()
    RETURNING balance INTO v_balance;
  END IF;

  RETURN jsonb_build_object('balance', v_balance);
END $$;

REVOKE EXECUTE ON FUNCTION public.binary_demo_topup(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.binary_demo_topup(boolean) TO authenticated;

-- ===== RPC: place_binary_trade =====
CREATE OR REPLACE FUNCTION public.place_binary_trade(
  p_coin_symbol text, p_coin_name text, p_direction text, p_amount numeric,
  p_duration integer, p_entry_price numeric, p_is_demo boolean DEFAULT false,
  p_payout_rate numeric DEFAULT 85, p_close_bias numeric DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_balance numeric;
  v_payout numeric;
  v_trade_id uuid;
  v_expire timestamptz;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Please sign in');
  END IF;
  IF p_direction NOT IN ('HIGHER','LOWER') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid direction');
  END IF;
  IF p_amount < 1 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Minimum trade amount is 1 USDT');
  END IF;

  v_payout := round(p_amount * LEAST(GREATEST(p_payout_rate, 70), 95) / 100.0, 2);
  v_expire := now() + (p_duration || ' seconds')::interval;

  IF p_is_demo THEN
    SELECT balance INTO v_balance FROM public.binary_demo_accounts WHERE user_id = v_user FOR UPDATE;
    IF v_balance IS NULL OR v_balance < p_amount THEN
      RETURN jsonb_build_object('success', false, 'error', 'Insufficient demo balance');
    END IF;
    UPDATE public.binary_demo_accounts SET balance = balance - p_amount, updated_at = now()
    WHERE user_id = v_user;
  ELSE
    SELECT balance INTO v_balance FROM public.profiles WHERE user_id = v_user FOR UPDATE;
    IF v_balance IS NULL OR v_balance < p_amount THEN
      RETURN jsonb_build_object('success', false, 'error', 'Insufficient balance');
    END IF;
    UPDATE public.profiles SET balance = balance - p_amount WHERE user_id = v_user;
  END IF;

  INSERT INTO public.binary_trades
    (user_id, coin_symbol, coin_name, direction, amount, entry_price,
     duration_seconds, expire_at, payout_amount, payout_rate, close_bias, is_demo, status)
  VALUES
    (v_user, upper(p_coin_symbol), p_coin_name, p_direction, p_amount, p_entry_price,
     p_duration, v_expire, v_payout, p_payout_rate, p_close_bias, p_is_demo, 'pending')
  RETURNING id INTO v_trade_id;

  RETURN jsonb_build_object(
    'success', true, 'trade_id', v_trade_id, 'id', v_trade_id,
    'expire_at', v_expire, 'entry_price', p_entry_price, 'payout_amount', v_payout
  );
END $$;

REVOKE EXECUTE ON FUNCTION public.place_binary_trade(text, text, text, numeric, integer, numeric, boolean, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_binary_trade(text, text, text, numeric, integer, numeric, boolean, numeric, numeric) TO authenticated, service_role;

-- ===== RPC: settle_binary_trade =====
CREATE OR REPLACE FUNCTION public.settle_binary_trade(p_trade_id uuid, p_exit_price numeric)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_trade public.binary_trades%ROWTYPE;
  v_credit numeric := 0;
  v_status text;
BEGIN
  SELECT * INTO v_trade FROM public.binary_trades
  WHERE id = p_trade_id AND status = 'pending' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Trade not found or already settled');
  END IF;

  IF (p_exit_price > v_trade.entry_price AND v_trade.direction = 'HIGHER')
     OR (p_exit_price < v_trade.entry_price AND v_trade.direction = 'LOWER') THEN
    v_status := 'win';
    v_credit := v_trade.amount + v_trade.payout_amount;
  ELSIF p_exit_price = v_trade.entry_price THEN
    v_status := 'draw';
    v_credit := v_trade.amount;
  ELSE
    v_status := 'loss';
    v_credit := 0;
  END IF;

  UPDATE public.binary_trades
  SET status = v_status, exit_price = p_exit_price, settled_at = now(), updated_at = now()
  WHERE id = p_trade_id;

  IF v_credit > 0 THEN
    IF v_trade.is_demo THEN
      UPDATE public.binary_demo_accounts SET balance = balance + v_credit, updated_at = now()
      WHERE user_id = v_trade.user_id;
    ELSE
      UPDATE public.profiles SET balance = balance + v_credit WHERE user_id = v_trade.user_id;
    END IF;
  END IF;

  RETURN jsonb_build_object('success', true, 'status', v_status, 'credited', v_credit);
END $$;

REVOKE EXECUTE ON FUNCTION public.settle_binary_trade(uuid, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.settle_binary_trade(uuid, numeric) TO service_role;

-- ===== RPC: execute_spot_buy =====
CREATE OR REPLACE FUNCTION public.execute_spot_buy(
  p_coin_id text, p_coin_symbol text, p_coin_name text,
  p_usdt_amount numeric, p_coin_price numeric
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_fee_rate numeric := 0.001;
  v_fee numeric;
  v_qty numeric;
  v_balance numeric;
  v_trade_id uuid;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Please sign in');
  END IF;
  IF p_usdt_amount < 1 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Minimum order is 1 USDT');
  END IF;
  IF p_coin_price <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid price');
  END IF;

  SELECT balance INTO v_balance FROM public.profiles WHERE user_id = v_user FOR UPDATE;
  IF v_balance < p_usdt_amount THEN
    RETURN jsonb_build_object('success', false, 'error', 'Insufficient USDT balance');
  END IF;

  v_fee := round(p_usdt_amount * v_fee_rate, 4);
  v_qty := (p_usdt_amount - v_fee) / p_coin_price;

  UPDATE public.profiles SET balance = balance - p_usdt_amount WHERE user_id = v_user;

  INSERT INTO public.spot_trades (user_id, coin_id, coin_symbol, coin_name, trade_type, price, quantity, total_usdt, fee_rate, fee_amount, net_usdt)
  VALUES (v_user, p_coin_id, upper(p_coin_symbol), p_coin_name, 'buy', p_coin_price, v_qty, p_usdt_amount, v_fee_rate, v_fee, p_usdt_amount)
  RETURNING id INTO v_trade_id;

  INSERT INTO public.user_crypto_assets (user_id, coin_id, coin_symbol, coin_name, quantity, total_spent_usdt)
  VALUES (v_user, p_coin_id, upper(p_coin_symbol), p_coin_name, v_qty, p_usdt_amount)
  ON CONFLICT (user_id, coin_id) DO UPDATE
  SET quantity = user_crypto_assets.quantity + EXCLUDED.quantity,
      total_spent_usdt = user_crypto_assets.total_spent_usdt + EXCLUDED.total_spent_usdt,
      updated_at = now();

  RETURN jsonb_build_object('success', true, 'trade_id', v_trade_id, 'quantity', v_qty, 'fee', v_fee);
END $$;

REVOKE EXECUTE ON FUNCTION public.execute_spot_buy(text, text, text, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.execute_spot_buy(text, text, text, numeric, numeric) TO authenticated;

-- ===== RPC: execute_spot_sell =====
CREATE OR REPLACE FUNCTION public.execute_spot_sell(p_coin_id text, p_coin_price numeric, p_coin_qty numeric)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_fee_rate numeric := 0.001;
  v_asset record;
  v_gross numeric;
  v_fee numeric;
  v_net numeric;
  v_trade_id uuid;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Please sign in');
  END IF;
  IF p_coin_price <= 0 OR p_coin_qty <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid order');
  END IF;

  SELECT * INTO v_asset FROM public.user_crypto_assets
  WHERE user_id = v_user AND coin_id = p_coin_id FOR UPDATE;
  IF NOT FOUND OR v_asset.quantity < p_coin_qty THEN
    RETURN jsonb_build_object('success', false, 'error', 'Insufficient coin balance');
  END IF;

  v_gross := p_coin_qty * p_coin_price;
  v_fee := round(v_gross * v_fee_rate, 4);
  v_net := v_gross - v_fee;

  UPDATE public.user_crypto_assets
  SET quantity = quantity - p_coin_qty,
      total_spent_usdt = GREATEST(total_spent_usdt - (total_spent_usdt * (p_coin_qty / NULLIF(quantity,0))), 0),
      updated_at = now()
  WHERE user_id = v_user AND coin_id = p_coin_id;

  DELETE FROM public.user_crypto_assets WHERE user_id = v_user AND coin_id = p_coin_id AND quantity <= 0.0000001;

  UPDATE public.profiles SET balance = balance + v_net WHERE user_id = v_user;

  INSERT INTO public.spot_trades (user_id, coin_id, coin_symbol, coin_name, trade_type, price, quantity, total_usdt, fee_rate, fee_amount, net_usdt)
  VALUES (v_user, p_coin_id, v_asset.coin_symbol, v_asset.coin_name, 'sell', p_coin_price, p_coin_qty, v_gross, v_fee_rate, v_fee, v_net)
  RETURNING id INTO v_trade_id;

  RETURN jsonb_build_object('success', true, 'trade_id', v_trade_id, 'net', v_net, 'fee', v_fee);
END $$;

REVOKE EXECUTE ON FUNCTION public.execute_spot_sell(text, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.execute_spot_sell(text, numeric, numeric) TO authenticated;

-- ===== RPC: place_spot_order =====
CREATE OR REPLACE FUNCTION public.place_spot_order(
  p_coin_id text, p_coin_symbol text, p_coin_name text,
  p_order_type text, p_target_price numeric, p_amount numeric
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_balance numeric;
  v_order_id uuid;
  v_locked numeric;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Please sign in');
  END IF;
  IF p_order_type NOT IN ('BUY','SELL') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid order type');
  END IF;
  IF p_target_price <= 0 OR p_amount <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid order details');
  END IF;

  IF p_order_type = 'BUY' THEN
    SELECT balance INTO v_balance FROM public.profiles WHERE user_id = v_user FOR UPDATE;
    IF v_balance < p_amount THEN
      RETURN jsonb_build_object('success', false, 'error', 'Insufficient USDT balance');
    END IF;
    UPDATE public.profiles SET balance = balance - p_amount WHERE user_id = v_user;
    v_locked := p_amount;
  ELSE
    IF NOT EXISTS (
      SELECT 1 FROM public.user_crypto_assets
      WHERE user_id = v_user AND coin_id = p_coin_id AND quantity >= p_amount
    ) THEN
      RETURN jsonb_build_object('success', false, 'error', 'Insufficient coin balance');
    END IF;
    UPDATE public.user_crypto_assets
    SET quantity = quantity - p_amount, updated_at = now()
    WHERE user_id = v_user AND coin_id = p_coin_id;
    v_locked := NULL;
  END IF;

  INSERT INTO public.spot_orders
    (user_id, coin_id, coin_symbol, coin_name, order_type, target_price, usdt_amount, coin_qty, locked_cost_usdt)
  VALUES
    (v_user, p_coin_id, upper(p_coin_symbol), p_coin_name, p_order_type, p_target_price,
     CASE WHEN p_order_type = 'BUY' THEN p_amount END,
     CASE WHEN p_order_type = 'SELL' THEN p_amount END,
     v_locked)
  RETURNING id INTO v_order_id;

  RETURN jsonb_build_object('success', true, 'order_id', v_order_id);
END $$;

REVOKE EXECUTE ON FUNCTION public.place_spot_order(text, text, text, text, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_spot_order(text, text, text, text, numeric, numeric) TO authenticated;

-- ===== RPC: fill_spot_order =====
CREATE OR REPLACE FUNCTION public.fill_spot_order(p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_order public.spot_orders%ROWTYPE;
  v_fee_rate numeric := 0.001;
  v_fee numeric;
  v_qty numeric;
  v_net numeric;
  v_gross numeric;
  v_trade_id uuid;
BEGIN
  SELECT * INTO v_order FROM public.spot_orders
  WHERE id = p_order_id AND user_id = auth.uid() AND status = 'open' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found or already filled');
  END IF;

  IF v_order.order_type = 'BUY' THEN
    v_fee := round(v_order.usdt_amount * v_fee_rate, 4);
    v_qty := (v_order.usdt_amount - v_fee) / v_order.target_price;
    INSERT INTO public.spot_trades (user_id, coin_id, coin_symbol, coin_name, trade_type, price, quantity, total_usdt, fee_rate, fee_amount, net_usdt)
    VALUES (v_order.user_id, v_order.coin_id, v_order.coin_symbol, v_order.coin_name, 'buy', v_order.target_price, v_qty, v_order.usdt_amount, v_fee_rate, v_fee, v_order.usdt_amount)
    RETURNING id INTO v_trade_id;
    INSERT INTO public.user_crypto_assets (user_id, coin_id, coin_symbol, coin_name, quantity, total_spent_usdt)
    VALUES (v_order.user_id, v_order.coin_id, v_order.coin_symbol, v_order.coin_name, v_qty, v_order.usdt_amount)
    ON CONFLICT (user_id, coin_id) DO UPDATE
    SET quantity = user_crypto_assets.quantity + EXCLUDED.quantity,
        total_spent_usdt = user_crypto_assets.total_spent_usdt + EXCLUDED.total_spent_usdt,
        updated_at = now();
  ELSE
    v_gross := v_order.coin_qty * v_order.target_price;
    v_fee := round(v_gross * v_fee_rate, 4);
    v_net := v_gross - v_fee;
    INSERT INTO public.spot_trades (user_id, coin_id, coin_symbol, coin_name, trade_type, price, quantity, total_usdt, fee_rate, fee_amount, net_usdt)
    VALUES (v_order.user_id, v_order.coin_id, v_order.coin_symbol, v_order.coin_name, 'sell', v_order.target_price, v_order.coin_qty, v_gross, v_fee_rate, v_fee, v_net)
    RETURNING id INTO v_trade_id;
    UPDATE public.profiles SET balance = balance + v_net WHERE user_id = v_order.user_id;
  END IF;

  UPDATE public.spot_orders
  SET status = 'filled', filled_at = now(), filled_trade_id = v_trade_id, updated_at = now()
  WHERE id = p_order_id;

  RETURN jsonb_build_object('success', true, 'trade_id', v_trade_id);
END $$;

REVOKE EXECUTE ON FUNCTION public.fill_spot_order(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fill_spot_order(uuid) TO authenticated;

-- ===== RPC: cancel_spot_order =====
CREATE OR REPLACE FUNCTION public.cancel_spot_order(p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_order public.spot_orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order FROM public.spot_orders
  WHERE id = p_order_id AND user_id = auth.uid() AND status = 'open' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found or already filled');
  END IF;

  IF v_order.order_type = 'BUY' AND v_order.locked_cost_usdt IS NOT NULL THEN
    UPDATE public.profiles SET balance = balance + v_order.locked_cost_usdt WHERE user_id = v_order.user_id;
  ELSIF v_order.order_type = 'SELL' THEN
    INSERT INTO public.user_crypto_assets (user_id, coin_id, coin_symbol, coin_name, quantity, total_spent_usdt)
    VALUES (v_order.user_id, v_order.coin_id, v_order.coin_symbol, v_order.coin_name, v_order.coin_qty, 0)
    ON CONFLICT (user_id, coin_id) DO UPDATE
    SET quantity = user_crypto_assets.quantity + EXCLUDED.quantity, updated_at = now();
  END IF;

  UPDATE public.spot_orders SET status = 'cancelled', updated_at = now() WHERE id = p_order_id;

  RETURN jsonb_build_object('success', true);
END $$;

REVOKE EXECUTE ON FUNCTION public.cancel_spot_order(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_spot_order(uuid) TO authenticated;

-- ===== RPC: is_kyc_verified =====
CREATE OR REPLACE FUNCTION public.is_kyc_verified(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.kyc_submissions
    WHERE user_id = _user_id AND status = 'verified'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_kyc_verified(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_kyc_verified(uuid) TO authenticated, service_role;

-- ===== RPC: account_restrictions =====
CREATE OR REPLACE FUNCTION public.account_restrictions(_user_id uuid)
RETURNS TABLE(banned boolean, withdrawals_locked boolean, trading_locked boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    (p.is_banned AND (p.banned_until IS NULL OR p.banned_until > now())) AS banned,
    p.withdrawals_locked,
    p.trading_locked
  FROM public.profiles p
  WHERE p.user_id = _user_id
$$;

GRANT EXECUTE ON FUNCTION public.account_restrictions(uuid) TO authenticated, service_role;

-- ===== RPC: neutralize_binary_conflicts =====
CREATE OR REPLACE FUNCTION public.neutralize_binary_conflicts(p_coin_symbol text)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_count integer := 0;
BEGIN
  DELETE FROM public.market_shaping
  WHERE coin_symbol = upper(p_coin_symbol)
    AND expire_ms < (extract(epoch from now()) * 1000)::bigint - 600000;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END $$;

REVOKE EXECUTE ON FUNCTION public.neutralize_binary_conflicts(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.neutralize_binary_conflicts(text) TO service_role;

-- ===== RPC: update_avatar_url =====
CREATE OR REPLACE FUNCTION public.update_avatar_url(p_avatar_url text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_last timestamptz;
BEGIN
  SELECT avatar_updated_at INTO v_last FROM public.profiles WHERE user_id = auth.uid();
  IF v_last IS NOT NULL AND v_last > now() - interval '7 days' THEN
    RETURN jsonb_build_object('success', false, 'error', 'You can change your photo once a week.');
  END IF;
  UPDATE public.profiles
  SET avatar_url = p_avatar_url, avatar_updated_at = now(), updated_at = now()
  WHERE user_id = auth.uid();
  RETURN jsonb_build_object('success', true);
END $$;

REVOKE EXECUTE ON FUNCTION public.update_avatar_url(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_avatar_url(text) TO authenticated;

-- ===== update_own_profile with country =====
CREATE OR REPLACE FUNCTION public.update_own_profile(
  p_full_name text DEFAULT NULL, p_phone text DEFAULT NULL, p_address text DEFAULT NULL,
  p_avatar_url text DEFAULT NULL, p_username text DEFAULT NULL, p_country text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET
    full_name = COALESCE(p_full_name, full_name),
    phone = COALESCE(p_phone, phone),
    address = COALESCE(p_address, address),
    avatar_url = COALESCE(p_avatar_url, avatar_url),
    username = COALESCE(p_username, username),
    country = COALESCE(NULLIF(trim(p_country), ''), country),
    updated_at = now()
  WHERE user_id = auth.uid();
END $$;

REVOKE EXECUTE ON FUNCTION public.update_own_profile(text, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_own_profile(text, text, text, text, text, text) TO authenticated;

-- ===== Admin config RPCs (slug + passwords) =====
CREATE OR REPLACE FUNCTION public.set_admin_slug(p_slug text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_slug text := trim(both '/' from coalesce(p_slug, ''));
BEGIN
  IF v_slug !~ '^[A-Za-z0-9._~-]{4,64}$' THEN
    RAISE EXCEPTION 'Invalid slug';
  END IF;
  INSERT INTO public.admin_security (id, slug) VALUES (true, v_slug)
  ON CONFLICT (id) DO UPDATE SET slug = v_slug, updated_at = now();
  RETURN v_slug;
END $$;

CREATE OR REPLACE FUNCTION public.set_admin_passwords(p_password_1 text, p_password_2 text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.admin_security (id, password_1, password_2)
  VALUES (true, p_password_1, p_password_2)
  ON CONFLICT (id) DO UPDATE SET password_1 = p_password_1, password_2 = COALESCE(p_password_2, admin_security.password_2), updated_at = now();
  RETURN 'ok';
END $$;

CREATE OR REPLACE FUNCTION public.set_security_center_password(p_password text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.admin_security (id, security_password) VALUES (true, p_password)
  ON CONFLICT (id) DO UPDATE SET security_password = p_password, updated_at = now();
  RETURN 'ok';
END $$;

REVOKE EXECUTE ON FUNCTION public.set_admin_slug(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_admin_passwords(text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_security_center_password(text) FROM PUBLIC, anon;

-- ===== Referral award on deposit approval =====
CREATE OR REPLACE FUNCTION public.award_referral_on_deposit_approval()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_referrer uuid;
  v_bonus numeric;
BEGIN
  IF NEW.status = 'approved' AND OLD.status = 'pending' THEN
    SELECT p.referred_by INTO v_referrer
    FROM public.profiles p
    WHERE p.user_id = NEW.user_id;

    IF v_referrer IS NOT NULL THEN
      v_bonus := round(NEW.amount * 0.10, 2);
      INSERT INTO public.referrals (referrer_id, referred_id, status, bonus_amount, deposit_id)
      VALUES (v_referrer, NEW.user_id, 'approved', v_bonus, NEW.id);
      UPDATE public.profiles
      SET balance = balance + v_bonus,
          total_referrals = COALESCE(total_referrals, 0) + 1,
          total_referral_bonus = COALESCE(total_referral_bonus, 0) + v_bonus
      WHERE user_id = v_referrer;
      INSERT INTO public.referral_earnings (referrer_id, referee_id, deposit_amount, bonus_amount)
      VALUES (v_referrer, NEW.user_id, NEW.amount, v_bonus);
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_award_referral_on_deposit_approval ON public.deposits;
CREATE TRIGGER trg_award_referral_on_deposit_approval
AFTER UPDATE ON public.deposits
FOR EACH ROW
EXECUTE FUNCTION public.award_referral_on_deposit_approval();

-- ===== First-deposit event progress =====
CREATE OR REPLACE FUNCTION public.update_first_deposit_progress()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_event record;
BEGIN
  IF NEW.status = 'approved' AND OLD.status = 'pending' THEN
    FOR v_event IN
      SELECT e.* FROM public.events e
      WHERE e.is_active = true AND e.type = 'first_deposit'
    LOOP
      UPDATE public.user_event_progress
      SET current_value = 1,
          qualifying_deposit_id = NEW.id,
          qualifying_deposit_at = NEW.approved_at,
          status = CASE WHEN status = 'completed' THEN 'completed' ELSE 'claimable' END,
          updated_at = now()
      WHERE event_id = v_event.id AND user_id = NEW.user_id;
    END LOOP;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_deposit_first_event_progress ON public.deposits;
CREATE TRIGGER trg_deposit_first_event_progress
AFTER UPDATE ON public.deposits
FOR EACH ROW
EXECUTE FUNCTION public.update_first_deposit_progress();

CREATE OR REPLACE FUNCTION public.update_trading_milestone_progress()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_event record;
  v_total numeric;
BEGIN
  IF TG_OP = 'INSERT' THEN
    FOR v_event IN
      SELECT e.* FROM public.events e
      WHERE e.is_active = true AND e.type = 'trading_milestone'
    LOOP
      SELECT COALESCE(SUM(amount), 0) INTO v_total
      FROM public.bot_trades
      WHERE user_id = NEW.user_id AND status = 'completed';

      UPDATE public.user_event_progress
      SET current_value = v_total,
          status = CASE
            WHEN status = 'completed' THEN 'completed'
            WHEN v_total >= v_event.goal_amount THEN 'claimable'
            ELSE 'ongoing' END,
          updated_at = now()
      WHERE event_id = v_event.id AND user_id = NEW.user_id;
    END LOOP;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_bot_trade_event_progress ON public.bot_trades;
CREATE TRIGGER trg_bot_trade_event_progress
AFTER INSERT ON public.bot_trades
FOR EACH ROW
EXECUTE FUNCTION public.update_trading_milestone_progress();

-- ===== Claim event reward =====
CREATE OR REPLACE FUNCTION public.claim_event_reward(p_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_progress record;
  v_event record;
BEGIN
  SELECT * INTO v_event FROM public.events WHERE id = p_event_id AND is_active = true;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Event not found');
  END IF;

  SELECT * INTO v_progress FROM public.user_event_progress
  WHERE event_id = p_event_id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'No progress for this event');
  END IF;
  IF v_progress.status <> 'claimable' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Reward is not claimable yet');
  END IF;

  UPDATE public.user_event_progress
  SET status = 'completed', claimed_at = now(), updated_at = now()
  WHERE id = v_progress.id;

  UPDATE public.profiles
  SET balance = balance + v_event.reward_amount
  WHERE user_id = auth.uid();

  RETURN jsonb_build_object('success', true, 'reward', v_event.reward_amount);
END $$;

REVOKE EXECUTE ON FUNCTION public.claim_event_reward(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_event_reward(uuid) TO authenticated;

-- ===== Event row validation + prevent role change =====
CREATE OR REPLACE FUNCTION public.validate_event_row()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.reward_amount < 0 OR NEW.goal_amount < 0 THEN
    RAISE EXCEPTION 'Amounts must be non-negative';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_validate_event_row ON public.events;
CREATE TRIGGER trg_validate_event_row
BEFORE INSERT OR UPDATE ON public.events
FOR EACH ROW EXECUTE FUNCTION public.validate_event_row();

CREATE OR REPLACE FUNCTION public.prevent_role_change()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.role <> OLD.role AND NOT (SELECT public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Only admins can change roles';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_prevent_role_change ON public.profiles;
CREATE TRIGGER trg_prevent_role_change
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.prevent_role_change();

-- ===== handle_new_user auth trigger =====
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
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
    user_id, ref_code, referred_by, email, username, country
  )
  VALUES (
    NEW.id,
    public.generate_ref_code(),
    v_referrer_id,
    NEW.email,
    lower(NEW.raw_user_meta_data ->> 'username'),
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'country', NEW.raw_user_meta_data ->> 'signup_country')), '')
  );

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ===== binary_leaderboard_v2 =====
CREATE OR REPLACE FUNCTION public.binary_leaderboard_v2(p_period text DEFAULT 'today')
RETURNS TABLE(rank integer, display_name text, uid text, country text, profit numeric, wins bigint, total bigint, win_rate numeric, is_me boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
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
         COALESCE(p.country, ''),
         round(a.profit, 2), a.wins, a.total,
         CASE WHEN a.total > 0 THEN round(a.wins * 100.0 / a.total, 1) ELSE 0 END,
         (a.user_id = auth.uid())
  FROM agg a
  JOIN public.profiles p ON p.user_id = a.user_id
  WHERE COALESCE(p.leaderboard_hidden, false) = false AND COALESCE(p.is_banned, false) = false
  ORDER BY a.profit DESC
  LIMIT 50;
$$;

GRANT EXECUTE ON FUNCTION public.binary_leaderboard_v2(text) TO authenticated, anon, service_role;

-- ===== contact_info + social_media_links =====
CREATE TABLE IF NOT EXISTS public.contact_info (
  id INTEGER PRIMARY KEY DEFAULT 1,
  email TEXT NOT NULL DEFAULT 'tronmetaonline@gmail.com',
  whatsapp_number TEXT NOT NULL DEFAULT '+1 (971)427-9817',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.contact_info ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Signed-in users can view contact info" ON public.contact_info;
CREATE POLICY "Signed-in users can view contact info" ON public.contact_info
FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Only admins can update contact info" ON public.contact_info;
CREATE POLICY "Only admins can update contact info" ON public.contact_info
FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'admin'::user_role))
WITH CHECK (has_role(auth.uid(), 'admin'::user_role));

DROP POLICY IF EXISTS "Only admins can insert contact info" ON public.contact_info;
CREATE POLICY "Only admins can insert contact info" ON public.contact_info
FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::user_role));

GRANT SELECT ON public.contact_info TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.contact_info TO service_role;

CREATE TABLE IF NOT EXISTS public.social_media_links (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  platform TEXT NOT NULL,
  icon_name TEXT NOT NULL,
  url TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.social_media_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view social media links" ON public.social_media_links;
CREATE POLICY "Anyone can view social media links" ON public.social_media_links
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Only admins can manage social media links" ON public.social_media_links;
CREATE POLICY "Only admins can manage social media links" ON public.social_media_links
FOR ALL USING (has_role(auth.uid(), 'admin'::user_role));

GRANT SELECT ON public.social_media_links TO anon, authenticated;
GRANT ALL ON public.social_media_links TO service_role;

-- ===== RLS on core tables =====
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    AND tablename IN ('profiles','deposits','withdrawals','bot_trades','bot_trades_pending',
      'investments','investment_plans','daily_profits','referrals','referral_earnings','coins',
      'events','user_event_progress','admin_settings','dashboard_overrides','user_activity_logs',
      'leaderboard','binance_direct_options','withdraw_otp','admin_wallet')
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- profiles policies
DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT ON public.profiles TO authenticated;
GRANT UPDATE (balance, full_name, phone, address, email, avatar_url, avatar_updated_at, username, country, updated_at) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

-- deposits
DROP POLICY IF EXISTS "Users read own deposits" ON public.deposits;
CREATE POLICY "Users read own deposits" ON public.deposits FOR SELECT TO authenticated
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Users create own deposits" ON public.deposits;
CREATE POLICY "Users create own deposits" ON public.deposits FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);
GRANT SELECT, INSERT ON public.deposits TO authenticated;
GRANT ALL ON public.deposits TO service_role;

-- withdrawals
DROP POLICY IF EXISTS "Users read own withdrawals" ON public.withdrawals;
CREATE POLICY "Users read own withdrawals" ON public.withdrawals FOR SELECT TO authenticated
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Users create own withdrawals" ON public.withdrawals;
CREATE POLICY "Users create own withdrawals" ON public.withdrawals FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users cancel own pending withdrawals" ON public.withdrawals;
CREATE POLICY "Users cancel own pending withdrawals" ON public.withdrawals FOR UPDATE TO authenticated
USING (auth.uid() = user_id AND status = 'pending')
WITH CHECK (auth.uid() = user_id);
GRANT SELECT, INSERT ON public.withdrawals TO authenticated;
GRANT UPDATE (status, processed_at) ON public.withdrawals TO authenticated;
GRANT ALL ON public.withdrawals TO service_role;

-- bot_trades
DROP POLICY IF EXISTS "Users read own bot trades" ON public.bot_trades;
CREATE POLICY "Users read own bot trades" ON public.bot_trades FOR SELECT TO authenticated
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Users create own bot trades" ON public.bot_trades;
CREATE POLICY "Users create own bot trades" ON public.bot_trades FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);
GRANT SELECT, INSERT ON public.bot_trades TO authenticated;
GRANT ALL ON public.bot_trades TO service_role;

-- bot_trades_pending
DROP POLICY IF EXISTS "Users read own pending bot trades" ON public.bot_trades_pending;
CREATE POLICY "Users read own pending bot trades" ON public.bot_trades_pending FOR SELECT TO authenticated
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Users create own pending bot trades" ON public.bot_trades_pending;
CREATE POLICY "Users create own pending bot trades" ON public.bot_trades_pending FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users delete own pending bot trades" ON public.bot_trades_pending;
CREATE POLICY "Users delete own pending bot trades" ON public.bot_trades_pending FOR DELETE TO authenticated
USING (auth.uid() = user_id);
GRANT SELECT, INSERT, DELETE ON public.bot_trades_pending TO authenticated;
GRANT ALL ON public.bot_trades_pending TO service_role;

-- investments
DROP POLICY IF EXISTS "Users read own investments" ON public.investments;
CREATE POLICY "Users read own investments" ON public.investments FOR SELECT TO authenticated
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Users create own investments" ON public.investments;
CREATE POLICY "Users create own investments" ON public.investments FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);
GRANT SELECT, INSERT ON public.investments TO authenticated;
GRANT ALL ON public.investments TO service_role;

-- investment_plans
DROP POLICY IF EXISTS "Users read own investment plans" ON public.investment_plans;
CREATE POLICY "Users read own investment plans" ON public.investment_plans FOR SELECT TO authenticated
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Users create own investment plans" ON public.investment_plans;
CREATE POLICY "Users create own investment plans" ON public.investment_plans FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users update own investment plans" ON public.investment_plans;
CREATE POLICY "Users update own investment plans" ON public.investment_plans FOR UPDATE TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users delete own investment plans" ON public.investment_plans;
CREATE POLICY "Users delete own investment plans" ON public.investment_plans FOR DELETE TO authenticated
USING (auth.uid() = user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.investment_plans TO authenticated;
GRANT ALL ON public.investment_plans TO service_role;

-- daily_profits
DROP POLICY IF EXISTS "Users read own daily profits" ON public.daily_profits;
CREATE POLICY "Users read own daily profits" ON public.daily_profits FOR SELECT TO authenticated
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Service role can insert daily profits" ON public.daily_profits;
CREATE POLICY "Service role can insert daily profits" ON public.daily_profits FOR INSERT TO service_role
WITH CHECK (true);
GRANT SELECT ON public.daily_profits TO authenticated;
GRANT ALL ON public.daily_profits TO service_role;

-- referrals + referral_earnings
DROP POLICY IF EXISTS "Users read own referrals" ON public.referrals;
CREATE POLICY "Users read own referrals" ON public.referrals FOR SELECT TO authenticated
USING (auth.uid() = referrer_id OR auth.uid() = referred_id OR has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Service role can insert referrals" ON public.referrals;
CREATE POLICY "Service role can insert referrals" ON public.referrals FOR INSERT TO service_role
WITH CHECK (true);
GRANT SELECT ON public.referrals TO authenticated;
GRANT ALL ON public.referrals TO service_role;

DROP POLICY IF EXISTS "Users read own referral earnings" ON public.referral_earnings;
CREATE POLICY "Users read own referral earnings" ON public.referral_earnings FOR SELECT TO authenticated
USING (auth.uid() = referrer_id OR auth.uid() = referee_id OR has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.referral_earnings TO authenticated;
GRANT ALL ON public.referral_earnings TO service_role;

-- coins
DROP POLICY IF EXISTS "Anyone can read coins" ON public.coins;
CREATE POLICY "Anyone can read coins" ON public.coins FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Service role manages coins" ON public.coins;
CREATE POLICY "Service role manages coins" ON public.coins FOR ALL TO service_role USING (true) WITH CHECK (true);
GRANT SELECT ON public.coins TO anon, authenticated;
GRANT ALL ON public.coins TO service_role;

-- events
DROP POLICY IF EXISTS "Anyone can view active events" ON public.events;
CREATE POLICY "Anyone can view active events" ON public.events FOR SELECT TO authenticated
USING (is_active = true OR has_role(auth.uid(), 'admin'::user_role));
DROP POLICY IF EXISTS "Admins can manage events" ON public.events;
CREATE POLICY "Admins can manage events" ON public.events FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::user_role)) WITH CHECK (has_role(auth.uid(), 'admin'::user_role));
DROP POLICY IF EXISTS "Service role manages events" ON public.events;
CREATE POLICY "Service role manages events" ON public.events FOR ALL TO service_role USING (true) WITH CHECK (true);
GRANT SELECT ON public.events TO authenticated;
GRANT ALL ON public.events TO service_role;

-- user_event_progress
DROP POLICY IF EXISTS "Users can view their own progress" ON public.user_event_progress;
CREATE POLICY "Users can view their own progress" ON public.user_event_progress FOR SELECT TO authenticated
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Service role manages progress" ON public.user_event_progress;
CREATE POLICY "Service role manages progress" ON public.user_event_progress FOR ALL TO service_role USING (true) WITH CHECK (true);
GRANT SELECT ON public.user_event_progress TO authenticated;
GRANT ALL ON public.user_event_progress TO service_role;

-- admin_settings
DROP POLICY IF EXISTS "Only admins can read admin settings" ON public.admin_settings;
CREATE POLICY "Only admins can read admin settings" ON public.admin_settings FOR SELECT TO authenticated
USING (has_role(auth.uid(), 'admin'::user_role));
DROP POLICY IF EXISTS "Service role manages admin settings" ON public.admin_settings;
CREATE POLICY "Service role manages admin settings" ON public.admin_settings FOR ALL TO service_role USING (true) WITH CHECK (true);
GRANT SELECT ON public.admin_settings TO authenticated;
GRANT ALL ON public.admin_settings TO service_role;

-- dashboard_overrides
DROP POLICY IF EXISTS "Users read own dashboard overrides" ON public.dashboard_overrides;
CREATE POLICY "Users read own dashboard overrides" ON public.dashboard_overrides FOR SELECT TO authenticated
USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Service role manages dashboard overrides" ON public.dashboard_overrides;
CREATE POLICY "Service role manages dashboard overrides" ON public.dashboard_overrides FOR ALL TO service_role USING (true) WITH CHECK (true);
GRANT SELECT ON public.dashboard_overrides TO authenticated;
GRANT ALL ON public.dashboard_overrides TO service_role;

-- user_activity_logs
DROP POLICY IF EXISTS "Users read own activity logs" ON public.user_activity_logs;
CREATE POLICY "Users read own activity logs" ON public.user_activity_logs FOR SELECT TO authenticated
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Service role can insert activity logs" ON public.user_activity_logs;
CREATE POLICY "Service role can insert activity logs" ON public.user_activity_logs FOR INSERT TO service_role
WITH CHECK (true);
GRANT SELECT ON public.user_activity_logs TO authenticated;
GRANT ALL ON public.user_activity_logs TO service_role;

-- binance_direct_options
DROP POLICY IF EXISTS "Signed-in users can view binance direct options" ON public.binance_direct_options;
CREATE POLICY "Signed-in users can view binance direct options" ON public.binance_direct_options FOR SELECT TO authenticated
USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Admins can manage binance direct options" ON public.binance_direct_options;
CREATE POLICY "Admins can manage binance direct options" ON public.binance_direct_options FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::user_role)) WITH CHECK (has_role(auth.uid(), 'admin'::user_role));
DROP POLICY IF EXISTS "Service role manages binance direct options" ON public.binance_direct_options;
CREATE POLICY "Service role manages binance direct options" ON public.binance_direct_options FOR ALL TO service_role USING (true) WITH CHECK (true);
GRANT SELECT ON public.binance_direct_options TO authenticated;
GRANT ALL ON public.binance_direct_options TO service_role;

-- admin_wallet
DROP POLICY IF EXISTS "Signed-in users can view admin wallet addresses" ON public.admin_wallet;
CREATE POLICY "Signed-in users can view admin wallet addresses" ON public.admin_wallet FOR SELECT TO authenticated
USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Admins can manage admin wallet addresses" ON public.admin_wallet;
CREATE POLICY "Admins can manage admin wallet addresses" ON public.admin_wallet FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::user_role)) WITH CHECK (has_role(auth.uid(), 'admin'::user_role));
DROP POLICY IF EXISTS "Service role manages admin wallet addresses" ON public.admin_wallet;
CREATE POLICY "Service role manages admin wallet addresses" ON public.admin_wallet FOR ALL TO service_role USING (true) WITH CHECK (true);
GRANT SELECT ON public.admin_wallet TO authenticated;
GRANT ALL ON public.admin_wallet TO service_role;

-- withdraw_otp
DROP POLICY IF EXISTS "Users can manage their own OTPs" ON public.withdraw_otp;
CREATE POLICY "Users can manage their own OTPs" ON public.withdraw_otp FOR ALL TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Service role can manage all OTPs" ON public.withdraw_otp;
CREATE POLICY "Service role can manage all OTPs" ON public.withdraw_otp FOR ALL TO service_role
USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, DELETE ON public.withdraw_otp TO authenticated;
GRANT ALL ON public.withdraw_otp TO service_role;

-- withdraw_passwords
DROP POLICY IF EXISTS "Users can view their own withdrawal passwords" ON public.withdraw_passwords;
CREATE POLICY "Users can view their own withdrawal passwords" ON public.withdraw_passwords FOR SELECT TO authenticated
USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can create their own withdrawal passwords" ON public.withdraw_passwords;
CREATE POLICY "Users can create their own withdrawal passwords" ON public.withdraw_passwords FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Service role can manage all withdrawal passwords" ON public.withdraw_passwords;
CREATE POLICY "Service role can manage all withdrawal passwords" ON public.withdraw_passwords FOR ALL TO service_role
USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Admins can view all withdrawal passwords" ON public.withdraw_passwords;
CREATE POLICY "Admins can view all withdrawal passwords" ON public.withdraw_passwords FOR SELECT TO authenticated
USING (has_role(auth.uid(), 'admin'::user_role));
GRANT SELECT, INSERT ON public.withdraw_passwords TO authenticated;
GRANT ALL ON public.withdraw_passwords TO service_role;

-- leaderboard
DROP POLICY IF EXISTS "Signed-in users can view leaderboard" ON public.leaderboard;
CREATE POLICY "Signed-in users can view leaderboard" ON public.leaderboard FOR SELECT TO authenticated
USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Admins can manage leaderboard" ON public.leaderboard;
CREATE POLICY "Admins can manage leaderboard" ON public.leaderboard FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::user_role)) WITH CHECK (has_role(auth.uid(), 'admin'::user_role));
DROP POLICY IF EXISTS "Service role manages leaderboard" ON public.leaderboard;
CREATE POLICY "Service role manages leaderboard" ON public.leaderboard FOR ALL TO service_role USING (true) WITH CHECK (true);
GRANT SELECT ON public.leaderboard TO authenticated;
GRANT ALL ON public.leaderboard TO service_role;

-- Seed initial data
INSERT INTO public.coins (name, symbol, fake_price)
VALUES
  ('Bitcoin', 'BTC', 97000),
  ('Ethereum', 'ETH', 3400),
  ('TRON', 'TRX', 0.24),
  ('Solana', 'SOL', 190),
  ('BNB', 'BNB', 640),
  ('XRP', 'XRP', 2.2),
  ('Dogecoin', 'DOGE', 0.32),
  ('Cardano', 'ADA', 0.95),
  ('Tether', 'USDT', 1),
  ('USD Coin', 'USDC', 1)
ON CONFLICT (symbol) DO NOTHING;

INSERT INTO public.binance_direct_options (label, win_probability, is_active)
VALUES
  ('Conservative', 70, true),
  ('Balanced', 50, true),
  ('Aggressive', 30, true)
ON CONFLICT DO NOTHING;

INSERT INTO public.contact_info (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

SELECT public.generate_fake_leaderboard_data();

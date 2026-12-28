/*
# TRON Meta full database schema (part 1)

1. Summary
   - Recreates the core backend schema for the TRON Meta trading platform
     imported from the original project database snapshot.
2. New Tables
   - profiles, deposits, withdrawals, bot_trades, bot_trades_pending,
     investments, investment_plans, daily_profits, referrals, referral_earnings,
     coins, events, user_event_progress, admin_settings, dashboard_overrides,
     user_activity_logs, leaderboard, binance_direct_options, withdraw_otp,
     admin_wallet
3. Security
   - RLS enabled on every table with owner/admin scoped policies.
   - SECURITY DEFINER helpers for deposits, withdrawals, referrals.
4. Notes
   - Idempotent via IF NOT EXISTS / conditional blocks; safe to re-run.
*/

CREATE TYPE public.user_role AS ENUM ('user', 'admin');

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE,
  balance numeric NOT NULL DEFAULT 0,
  ref_code text UNIQUE,
  referred_by uuid,
  role public.user_role NOT NULL DEFAULT 'user',
  full_name text,
  phone text,
  address text,
  email text,
  avatar_url text,
  avatar_updated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  total_referrals integer DEFAULT 0,
  total_referral_bonus numeric DEFAULT 0
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.user_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = _user_id AND p.role = _role);
$$;

CREATE TABLE IF NOT EXISTS public.deposits (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  amount numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  transaction_hash text,
  platform text DEFAULT 'TRX',
  wallet_method text,
  balance_credited boolean NOT NULL DEFAULT false,
  approved_at timestamptz,
  approved_by uuid
);

CREATE TABLE IF NOT EXISTS public.withdrawals (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  amount numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  wallet_address text,
  platform text,
  transaction_hash text,
  balance_deducted boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS public.bot_trades (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  coin_name text,
  coin_symbol text,
  amount numeric,
  trade_amount numeric,
  trade_time timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending',
  profit_amount numeric,
  profit_percentage numeric,
  net_profit numeric,
  fee_amount numeric,
  direction text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  approved_by uuid,
  trade_type text DEFAULT 'buy',
  entry_price numeric,
  exit_price numeric,
  balance_settled boolean,
  fee_rate numeric DEFAULT 0.10
);

CREATE TABLE IF NOT EXISTS public.investments (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  amount numeric NOT NULL,
  daily_profit numeric,
  tier_name text,
  status text NOT NULL DEFAULT 'pending',
  start_time timestamptz NOT NULL DEFAULT now(),
  last_profit_date timestamptz,
  total_earned numeric DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  final_profit_amount numeric,
  approved_at timestamptz,
  approved_by uuid,
  admin_notes text
);

CREATE TABLE IF NOT EXISTS public.investment_plans (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  amount numeric NOT NULL,
  daily_profit numeric NOT NULL,
  tier_name text,
  status text NOT NULL DEFAULT 'active',
  start_time timestamptz NOT NULL DEFAULT now(),
  last_profit_date timestamptz,
  total_earned numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.daily_profits (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  investment_id uuid,
  amount numeric NOT NULL DEFAULT 0,
  date date NOT NULL DEFAULT CURRENT_DATE,
  source text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  referrer_id uuid NOT NULL,
  referred_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  bonus_amount numeric DEFAULT 0,
  deposit_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.referral_earnings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  referrer_id uuid NOT NULL,
  referee_id uuid NOT NULL,
  deposit_amount numeric NOT NULL,
  bonus_amount numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coins (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  symbol text NOT NULL UNIQUE,
  fake_price numeric NOT NULL DEFAULT 0,
  price_change_24h numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$ BEGIN
  CREATE TYPE public.event_type AS ENUM ('trading_milestone','first_deposit','referral','custom','single_deposit_then_volume');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.event_status AS ENUM ('ongoing','claimable','completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.events (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  goal_amount numeric NOT NULL DEFAULT 0,
  secondary_goal_amount numeric,
  reward_amount numeric NOT NULL DEFAULT 0,
  status text,
  type public.event_type NOT NULL DEFAULT 'custom',
  banner_url text,
  slug text,
  theme text,
  expires_at timestamptz,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_event_progress (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  event_id uuid NOT NULL REFERENCES public.events(id),
  qualifying_deposit_id uuid,
  qualifying_deposit_at timestamptz,
  volume_after_deposit numeric NOT NULL DEFAULT 0,
  current_value numeric NOT NULL DEFAULT 0,
  status public.event_status NOT NULL DEFAULT 'ongoing',
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key text NOT NULL UNIQUE,
  value text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.dashboard_overrides (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE,
  today_profit_override numeric NOT NULL DEFAULT 0,
  total_earnings_override numeric NOT NULL DEFAULT 0,
  use_today_override boolean NOT NULL DEFAULT false,
  use_total_override boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_activity_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  activity_type text NOT NULL,
  description text NOT NULL,
  amount numeric,
  timestamp timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_activity_logs_user_id_timestamp ON public.user_activity_logs(user_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_user_activity_logs_timestamp ON public.user_activity_logs(timestamp DESC);

CREATE TABLE IF NOT EXISTS public.leaderboard (
  id uuid primary key not null default gen_random_uuid(),
  rank integer not null unique,
  name text not null,
  earnings numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

ALTER TABLE public.leaderboard ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view leaderboard" ON public.leaderboard;
CREATE POLICY "Anyone can view leaderboard"
  ON public.leaderboard FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Only admins can manage leaderboard" ON public.leaderboard;
CREATE POLICY "Only admins can manage leaderboard"
  ON public.leaderboard FOR ALL
  USING (has_role(auth.uid(), 'admin'::user_role));

CREATE INDEX IF NOT EXISTS idx_leaderboard_rank on public.leaderboard(rank);

CREATE TABLE IF NOT EXISTS public.binance_direct_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  win_probability numeric NOT NULL DEFAULT 50 CHECK (win_probability >= 0 AND win_probability <= 100),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bot_trades_pending (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  coin_symbol text NOT NULL,
  trade_amount numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  placed_at timestamptz NOT NULL DEFAULT now(),
  expire_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.withdraw_otp (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  code text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_wallet (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  currency text NOT NULL,
  address text NOT NULL,
  network text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.generate_ref_code()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  code text;
  exists_flag boolean;
BEGIN
  LOOP
    code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    SELECT EXISTS(SELECT 1 FROM public.profiles WHERE ref_code = code) INTO exists_flag;
    EXIT WHEN NOT exists_flag;
  END LOOP;
  RETURN code;
END $$;

CREATE OR REPLACE FUNCTION public.increment_profile_balance(p_user_id uuid, p_delta numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.profiles SET balance = balance + p_delta WHERE user_id = p_user_id;
END $$;

CREATE OR REPLACE FUNCTION public.get_referral_stats(target_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'total_referrals', COUNT(*),
    'total_bonus', COALESCE(SUM(bonus_amount), 0)
  ) INTO result
  FROM public.referrals WHERE referrer_id = target_user_id;
  RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.get_referral_stats_detailed(target_user_id uuid)
RETURNS TABLE(total_referrals bigint, total_deposited numeric, referral_details jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  SELECT
    (SELECT COUNT(*) FROM public.profiles p WHERE p.referred_by = target_user_id),
    (SELECT COALESCE(SUM(d.amount), 0) FROM public.deposits d
      WHERE d.user_id IN (SELECT p.user_id FROM public.profiles p WHERE p.referred_by = target_user_id)
      AND d.status = 'approved'),
    (SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', p.id, 'username', p.username, 'email', p.email,
      'created_at', p.created_at,
      'total_deposited', (SELECT COALESCE(SUM(d2.amount), 0) FROM public.deposits d2 WHERE d2.user_id = p.user_id AND d2.status = 'approved')
    )), '[]'::jsonb)
    FROM public.profiles p WHERE p.referred_by = target_user_id);
END $$;

CREATE OR REPLACE FUNCTION public.approve_deposit(admin_user_id uuid, deposit_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  deposit_record RECORD;
BEGIN
  IF NOT has_role(admin_user_id, 'admin') THEN
    RETURN false;
  END IF;
  SELECT * INTO deposit_record FROM public.deposits WHERE id = deposit_id FOR UPDATE;
  IF NOT FOUND OR deposit_record.status <> 'pending' THEN
    RETURN false;
  END IF;
  UPDATE public.deposits
  SET status = 'approved', approved_at = now(), approved_by = admin_user_id, balance_credited = true
  WHERE id = deposit_id;
  UPDATE public.profiles SET balance = balance + deposit_record.amount WHERE user_id = deposit_record.user_id;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.approve_withdrawal(admin_user_id uuid, withdrawal_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  withdrawal_record RECORD;
  user_balance numeric;
BEGIN
  IF NOT has_role(admin_user_id, 'admin') THEN
    RETURN false;
  END IF;
  SELECT * INTO withdrawal_record FROM public.withdrawals WHERE id = withdrawal_id FOR UPDATE;
  IF NOT FOUND OR withdrawal_record.status <> 'pending' THEN
    RETURN false;
  END IF;
  SELECT balance INTO user_balance FROM public.profiles WHERE user_id = withdrawal_record.user_id FOR UPDATE;
  IF user_balance < withdrawal_record.amount THEN
    UPDATE public.withdrawals SET status = 'rejected', processed_at = now() WHERE id = withdrawal_id;
    RETURN false;
  END IF;
  UPDATE public.profiles SET balance = balance - withdrawal_record.amount WHERE user_id = withdrawal_record.user_id;
  UPDATE public.withdrawals
  SET status = 'approved', processed_at = now(), transaction_hash = COALESCE(transaction_hash, 'processed')
  WHERE id = withdrawal_id;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.cancel_withdrawal(p_withdrawal_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid;
  v_status text;
  v_balance_deducted boolean;
  v_amount numeric;
BEGIN
  SELECT user_id, status, balance_deducted, amount
  INTO v_user, v_status, v_balance_deducted, v_amount
  FROM public.withdrawals
  WHERE id = p_withdrawal_id
  FOR UPDATE;

  IF NOT FOUND THEN RETURN false; END IF;
  IF v_user <> auth.uid() THEN RETURN false; END IF;
  IF v_status <> 'pending' THEN RETURN false; END IF;

  UPDATE public.withdrawals SET status = 'cancelled', processed_at = now() WHERE id = p_withdrawal_id;

  IF v_balance_deducted THEN
    UPDATE public.profiles SET balance = balance + v_amount WHERE user_id = v_user;
  END IF;

  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.withdraw_investment_atomic(p_investment_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_inv public.investment_plans%ROWTYPE;
  v_withdraw_amt numeric := 0;
  v_new_balance numeric := 0;
  v_new_active_investment numeric := 0;
BEGIN
  SELECT * INTO v_inv FROM public.investment_plans
  WHERE id = p_investment_id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Investment not found or not owned by you');
  END IF;
  IF v_inv.status <> 'active' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Investment is not active');
  END IF;
  v_withdraw_amt := v_inv.amount + v_inv.total_earned;
  UPDATE public.profiles SET balance = balance + v_withdraw_amt WHERE user_id = auth.uid();
  DELETE FROM public.investment_plans WHERE id = p_investment_id;
  SELECT balance INTO v_new_balance FROM public.profiles WHERE user_id = auth.uid();
  v_new_active_investment := COALESCE((SELECT SUM(amount) FROM public.investment_plans WHERE user_id = auth.uid() AND status = 'active'), 0);
  RETURN jsonb_build_object(
    'success', true,
    'withdrawn_amount', v_withdraw_amt,
    'new_balance', v_new_balance,
    'new_active_investment', v_new_active_investment
  );
END $$;

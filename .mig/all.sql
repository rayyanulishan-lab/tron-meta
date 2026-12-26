-- Data rows from the uploaded database snapshot were omitted; schema retained.
\echo >> baseline.sql#0
SELECT public.__setup_exec($stq$-- Baseline schema: tables assumed to pre-exist by the tracked migrations.
CREATE TYPE public.user_role AS ENUM ('user', 'admin')$stq$);

\echo >> baseline.sql#1
SELECT public.__setup_exec($stq$CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$$stq$);

\echo >> baseline.sql#2
SELECT public.__setup_exec($stq$CREATE TABLE public.profiles (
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
)$stq$);

\echo >> baseline.sql#3
SELECT public.__setup_exec($stq$CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.user_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = _user_id AND p.role = _role);
$$$stq$);

\echo >> baseline.sql#4
SELECT public.__setup_exec($stq$CREATE TABLE public.deposits (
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
)$stq$);

\echo >> baseline.sql#5
SELECT public.__setup_exec($stq$CREATE TABLE public.withdrawals (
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
)$stq$);

\echo >> baseline.sql#6
SELECT public.__setup_exec($stq$CREATE TABLE public.bot_trades (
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
)$stq$);

\echo >> baseline.sql#7
SELECT public.__setup_exec($stq$CREATE TABLE public.investments (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  amount numeric NOT NULL,
  daily_profit numeric,
  tier_name text,
  status text NOT NULL DEFAULT 'pending',
  start_time timestamptz NOT NULL DEFAULT now(),
  last_profit_date date,
  total_earned numeric DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  approved_by uuid,
  final_profit_amount numeric DEFAULT 0,
  admin_notes text
)$stq$);

\echo >> baseline.sql#8
SELECT public.__setup_exec($stq$CREATE TABLE public.referrals (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  referrer_id uuid NOT NULL,
  referred_id uuid NOT NULL,
  deposit_id uuid,
  bonus_amount numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
)$stq$);

\echo >> baseline.sql#9
SELECT public.__setup_exec($stq$CREATE TABLE public.daily_profits (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  investment_id uuid,
  amount numeric NOT NULL DEFAULT 0,
  profit_date date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now()
)$stq$);

\echo >> baseline.sql#10
SELECT public.__setup_exec($stq$CREATE TABLE public.admin_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key text NOT NULL UNIQUE,
  value text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
)$stq$);

\echo >> baseline.sql#11
SELECT public.__setup_exec($stq$ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY$stq$);

\echo >> baseline.sql#12
SELECT public.__setup_exec($stq$ALTER TABLE public.deposits ENABLE ROW LEVEL SECURITY$stq$);

\echo >> baseline.sql#13
SELECT public.__setup_exec($stq$ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY$stq$);

\echo >> baseline.sql#14
SELECT public.__setup_exec($stq$ALTER TABLE public.bot_trades ENABLE ROW LEVEL SECURITY$stq$);

\echo >> baseline.sql#15
SELECT public.__setup_exec($stq$ALTER TABLE public.investments ENABLE ROW LEVEL SECURITY$stq$);

\echo >> baseline.sql#16
SELECT public.__setup_exec($stq$ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY$stq$);

\echo >> baseline.sql#17
SELECT public.__setup_exec($stq$ALTER TABLE public.daily_profits ENABLE ROW LEVEL SECURITY$stq$);

\echo >> baseline.sql#18
SELECT public.__setup_exec($stq$ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY$stq$);

\echo >> baseline.sql#19
SELECT public.__setup_exec($stq$CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'))$stq$);

\echo >> baseline.sql#20
SELECT public.__setup_exec($stq$CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)$stq$);

\echo >> baseline.sql#21
SELECT public.__setup_exec($stq$CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id)$stq$);

\echo >> baseline.sql#22
SELECT public.__setup_exec($stq$CREATE POLICY "Users view own deposits" ON public.deposits FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'))$stq$);

\echo >> baseline.sql#23
SELECT public.__setup_exec($stq$CREATE POLICY "Users create own deposits" ON public.deposits FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id)$stq$);

\echo >> baseline.sql#24
SELECT public.__setup_exec($stq$CREATE POLICY "Admins manage deposits" ON public.deposits FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'))$stq$);

\echo >> baseline.sql#25
SELECT public.__setup_exec($stq$CREATE POLICY "Users view own withdrawals" ON public.withdrawals FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'))$stq$);

\echo >> baseline.sql#26
SELECT public.__setup_exec($stq$CREATE POLICY "Users create own withdrawals" ON public.withdrawals FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id)$stq$);

\echo >> baseline.sql#27
SELECT public.__setup_exec($stq$CREATE POLICY "Admins manage withdrawals" ON public.withdrawals FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'))$stq$);

\echo >> baseline.sql#28
SELECT public.__setup_exec($stq$CREATE POLICY "Users view own trades" ON public.bot_trades FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'))$stq$);

\echo >> baseline.sql#29
SELECT public.__setup_exec($stq$CREATE POLICY "Users create own trades" ON public.bot_trades FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id)$stq$);

\echo >> baseline.sql#30
SELECT public.__setup_exec($stq$CREATE POLICY "Admins manage trades" ON public.bot_trades FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'))$stq$);

\echo >> baseline.sql#31
SELECT public.__setup_exec($stq$CREATE POLICY "Users view own investments" ON public.investments FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'))$stq$);

\echo >> baseline.sql#32
SELECT public.__setup_exec($stq$CREATE POLICY "Users create own investments" ON public.investments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id)$stq$);

\echo >> baseline.sql#33
SELECT public.__setup_exec($stq$CREATE POLICY "Admins manage investments" ON public.investments FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'))$stq$);

\echo >> baseline.sql#34
SELECT public.__setup_exec($stq$CREATE POLICY "Users view own referrals" ON public.referrals FOR SELECT TO authenticated USING (auth.uid() = referrer_id OR auth.uid() = referred_id OR public.has_role(auth.uid(), 'admin'))$stq$);

\echo >> baseline.sql#35
SELECT public.__setup_exec($stq$CREATE POLICY "Users view own daily profits" ON public.daily_profits FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'))$stq$);

\echo >> baseline.sql#36
SELECT public.__setup_exec($stq$CREATE POLICY "Admins manage settings" ON public.admin_settings FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'))$stq$);

\echo >> baseline.sql#37
SELECT public.__setup_exec($stq$CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()$stq$);

\echo >> baseline.sql#38
SELECT public.__setup_exec($stq$CREATE TRIGGER update_admin_settings_updated_at BEFORE UPDATE ON public.admin_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()$stq$);

\echo >> 20250802133854_454bb972-08ac-4067-985d-2b5053f059d5.sql#0
SELECT public.__setup_exec($stq$-- Create admin_wallet table for deposit addresses
CREATE TABLE public.admin_wallet (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  method TEXT NOT NULL,
  address TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
)$stq$);

\echo >> 20250802133854_454bb972-08ac-4067-985d-2b5053f059d5.sql#1
SELECT public.__setup_exec($stq$-- Enable RLS on admin_wallet
ALTER TABLE public.admin_wallet ENABLE ROW LEVEL SECURITY$stq$);

\echo >> 20250802133854_454bb972-08ac-4067-985d-2b5053f059d5.sql#2
SELECT public.__setup_exec($stq$-- Create policies for admin_wallet
CREATE POLICY "Anyone can view admin wallet addresses"
ON public.admin_wallet
FOR SELECT
USING (true)$stq$);

\echo >> 20250802133854_454bb972-08ac-4067-985d-2b5053f059d5.sql#3
SELECT public.__setup_exec($stq$CREATE POLICY "Only admins can manage wallet addresses"
ON public.admin_wallet
FOR ALL
USING (has_role(auth.uid(), 'admin'::user_role))$stq$);

\echo >> 20250802133854_454bb972-08ac-4067-985d-2b5053f059d5.sql#4
SELECT public.__setup_exec($stq$-- Add trigger for admin_wallet updated_at
CREATE TRIGGER update_admin_wallet_updated_at
BEFORE UPDATE ON public.admin_wallet
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column()$stq$);

\echo >> 20250802133854_454bb972-08ac-4067-985d-2b5053f059d5.sql#5
SELECT public.__setup_exec($stq$-- Update withdrawals table with additional fields
ALTER TABLE public.withdrawals 
ADD COLUMN IF NOT EXISTS wallet_address TEXT,
ADD COLUMN IF NOT EXISTS platform TEXT,
ADD COLUMN IF NOT EXISTS transaction_hash TEXT$stq$);

\echo >> 20250802133854_454bb972-08ac-4067-985d-2b5053f059d5.sql#6
SELECT public.__setup_exec($stq$-- Update deposits table with additional fields
ALTER TABLE public.deposits 
ADD COLUMN IF NOT EXISTS transaction_hash TEXT,
ADD COLUMN IF NOT EXISTS platform TEXT DEFAULT 'TRX',
ADD COLUMN IF NOT EXISTS wallet_method TEXT$stq$);

\echo >> 20250802133854_454bb972-08ac-4067-985d-2b5053f059d5.sql#7
SELECT public.__setup_exec($stq$-- Add status column to bot_trades for approval flow
ALTER TABLE public.bot_trades 
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'completed',
ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS approved_by UUID$stq$);

\echo >> 20250802133854_454bb972-08ac-4067-985d-2b5053f059d5.sql#8
SELECT public.__setup_exec($stq$-- Update investments table with approval flow
ALTER TABLE public.investments 
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS approved_by UUID,
ADD COLUMN IF NOT EXISTS final_profit_amount NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS admin_notes TEXT$stq$);

\echo >> 20250802133854_454bb972-08ac-4067-985d-2b5053f059d5.sql#10
SELECT public.__setup_exec($stq$-- Create function to handle deposit approval
CREATE OR REPLACE FUNCTION public.approve_deposit(
  deposit_id UUID,
  admin_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  deposit_record RECORD;
BEGIN
  -- Check if admin has permission
  IF NOT has_role(admin_user_id, 'admin'::user_role) THEN
    RAISE EXCEPTION 'Only admins can approve deposits';
  END IF;

  -- Get deposit record
  SELECT * INTO deposit_record 
  FROM public.deposits 
  WHERE id = deposit_id AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Deposit not found or already processed';
  END IF;

  -- Update deposit status
  UPDATE public.deposits 
  SET 
    status = 'approved',
    approved_at = now()
  WHERE id = deposit_id;

  -- Add amount to user balance
  UPDATE public.profiles 
  SET balance = balance + deposit_record.amount
  WHERE user_id = deposit_record.user_id;

  RETURN TRUE;
END;
$$$stq$);

\echo >> 20250802133854_454bb972-08ac-4067-985d-2b5053f059d5.sql#11
SELECT public.__setup_exec($stq$-- Create function to handle withdrawal approval
CREATE OR REPLACE FUNCTION public.approve_withdrawal(
  withdrawal_id UUID,
  admin_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  withdrawal_record RECORD;
  user_balance NUMERIC;
BEGIN
  -- Check if admin has permission
  IF NOT has_role(admin_user_id, 'admin'::user_role) THEN
    RAISE EXCEPTION 'Only admins can approve withdrawals';
  END IF;

  -- Get withdrawal record
  SELECT * INTO withdrawal_record 
  FROM public.withdrawals 
  WHERE id = withdrawal_id AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Withdrawal not found or already processed';
  END IF;

  -- Check user balance
  SELECT balance INTO user_balance 
  FROM public.profiles 
  WHERE user_id = withdrawal_record.user_id;

  IF user_balance < withdrawal_record.amount THEN
    RAISE EXCEPTION 'Insufficient balance';
  END IF;

  -- Update withdrawal status
  UPDATE public.withdrawals 
  SET 
    status = 'approved',
    processed_at = now()
  WHERE id = withdrawal_id;

  -- Deduct amount from user balance
  UPDATE public.profiles 
  SET balance = balance - withdrawal_record.amount
  WHERE user_id = withdrawal_record.user_id;

  RETURN TRUE;
END;
$$$stq$);

\echo >> 20250802133934_73f69ad7-47b3-4a98-adcb-b58a659605dc.sql#0
SELECT public.__setup_exec($stq$-- Fix security warnings by setting search_path for all functions

-- Update approve_deposit function
CREATE OR REPLACE FUNCTION public.approve_deposit(
  deposit_id UUID,
  admin_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  deposit_record RECORD;
BEGIN
  -- Check if admin has permission
  IF NOT public.has_role(admin_user_id, 'admin'::public.user_role) THEN
    RAISE EXCEPTION 'Only admins can approve deposits';
  END IF;

  -- Get deposit record
  SELECT * INTO deposit_record 
  FROM public.deposits 
  WHERE id = deposit_id AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Deposit not found or already processed';
  END IF;

  -- Update deposit status
  UPDATE public.deposits 
  SET 
    status = 'approved',
    approved_at = now()
  WHERE id = deposit_id;

  -- Add amount to user balance
  UPDATE public.profiles 
  SET balance = balance + deposit_record.amount
  WHERE user_id = deposit_record.user_id;

  RETURN TRUE;
END;
$$$stq$);

\echo >> 20250802133934_73f69ad7-47b3-4a98-adcb-b58a659605dc.sql#1
SELECT public.__setup_exec($stq$-- Update approve_withdrawal function
CREATE OR REPLACE FUNCTION public.approve_withdrawal(
  withdrawal_id UUID,
  admin_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  withdrawal_record RECORD;
  user_balance NUMERIC;
BEGIN
  -- Check if admin has permission
  IF NOT public.has_role(admin_user_id, 'admin'::public.user_role) THEN
    RAISE EXCEPTION 'Only admins can approve withdrawals';
  END IF;

  -- Get withdrawal record
  SELECT * INTO withdrawal_record 
  FROM public.withdrawals 
  WHERE id = withdrawal_id AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Withdrawal not found or already processed';
  END IF;

  -- Check user balance
  SELECT balance INTO user_balance 
  FROM public.profiles 
  WHERE user_id = withdrawal_record.user_id;

  IF user_balance < withdrawal_record.amount THEN
    RAISE EXCEPTION 'Insufficient balance';
  END IF;

  -- Update withdrawal status
  UPDATE public.withdrawals 
  SET 
    status = 'approved',
    processed_at = now()
  WHERE id = withdrawal_id;

  -- Deduct amount from user balance
  UPDATE public.profiles 
  SET balance = balance - withdrawal_record.amount
  WHERE user_id = withdrawal_record.user_id;

  RETURN TRUE;
END;
$$$stq$);

\echo >> 20250802133934_73f69ad7-47b3-4a98-adcb-b58a659605dc.sql#2
SELECT public.__setup_exec($stq$-- Update has_role function with proper search_path
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.user_role)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE user_id = _user_id AND role = _role
  )
$function$$stq$);

\echo >> 20250802133934_73f69ad7-47b3-4a98-adcb-b58a659605dc.sql#4
SELECT public.__setup_exec($stq$-- Update update_updated_at_column function with proper search_path
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$$stq$);

\echo >> 20250802133959_b7bbee2d-4beb-40c8-b60a-97a13cad4860.sql#0
SELECT public.__setup_exec($stq$-- Fix the remaining function security warning
CREATE OR REPLACE FUNCTION public.generate_ref_code()
RETURNS text
LANGUAGE sql
STABLE
SET search_path = ''
AS $function$
  SELECT 'TRX' || UPPER(LEFT(MD5(RANDOM()::TEXT), 6))
$function$$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#0
SELECT public.__setup_exec($stq$-- Create investment_plans table for active user investment plans
CREATE TABLE public.investment_plans (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  amount NUMERIC NOT NULL,
  daily_profit NUMERIC NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  start_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
)$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#1
SELECT public.__setup_exec($stq$-- Enable RLS on investment_plans
ALTER TABLE public.investment_plans ENABLE ROW LEVEL SECURITY$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#2
SELECT public.__setup_exec($stq$-- RLS policies for investment_plans
CREATE POLICY "Users can view their own investment plans"
ON public.investment_plans
FOR SELECT
USING (auth.uid() = user_id)$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#3
SELECT public.__setup_exec($stq$CREATE POLICY "Users can create their own investment plans"
ON public.investment_plans
FOR INSERT
WITH CHECK (auth.uid() = user_id)$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#4
SELECT public.__setup_exec($stq$CREATE POLICY "Users can update their own investment plans"
ON public.investment_plans
FOR UPDATE
USING (auth.uid() = user_id)$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#5
SELECT public.__setup_exec($stq$CREATE POLICY "Admins can manage all investment plans"
ON public.investment_plans
FOR ALL
USING (has_role(auth.uid(), 'admin'::user_role))$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#6
SELECT public.__setup_exec($stq$-- Create bot_trades_pending table for pending crypto trades
CREATE TABLE public.bot_trades_pending (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  coin_symbol TEXT NOT NULL,
  trade_amount NUMERIC NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'expired')),
  placed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expire_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + INTERVAL '12 hours'),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
)$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#7
SELECT public.__setup_exec($stq$-- Enable RLS on bot_trades_pending
ALTER TABLE public.bot_trades_pending ENABLE ROW LEVEL SECURITY$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#8
SELECT public.__setup_exec($stq$-- RLS policies for bot_trades_pending
CREATE POLICY "Users can view their own pending trades"
ON public.bot_trades_pending
FOR SELECT
USING (auth.uid() = user_id)$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#9
SELECT public.__setup_exec($stq$CREATE POLICY "Users can create their own pending trades"
ON public.bot_trades_pending
FOR INSERT
WITH CHECK (auth.uid() = user_id)$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#10
SELECT public.__setup_exec($stq$CREATE POLICY "Admins can manage all pending trades"
ON public.bot_trades_pending
FOR ALL
USING (has_role(auth.uid(), 'admin'::user_role))$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#11
SELECT public.__setup_exec($stq$-- Add indexes for better performance
CREATE INDEX idx_investment_plans_user_id ON public.investment_plans(user_id)$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#12
SELECT public.__setup_exec($stq$CREATE INDEX idx_investment_plans_status ON public.investment_plans(status)$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#13
SELECT public.__setup_exec($stq$CREATE INDEX idx_bot_trades_pending_user_id ON public.bot_trades_pending(user_id)$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#14
SELECT public.__setup_exec($stq$CREATE INDEX idx_bot_trades_pending_status ON public.bot_trades_pending(status)$stq$);

\echo >> 20250802144441_10712b99-e91b-4e68-910f-16134029c399.sql#15
SELECT public.__setup_exec($stq$CREATE INDEX idx_bot_trades_pending_expire_at ON public.bot_trades_pending(expire_at)$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#0
SELECT public.__setup_exec($stq$-- Fix investment_plans table to better support multiple investments per user
-- Add more detailed tracking fields
ALTER TABLE investment_plans ADD COLUMN IF NOT EXISTS tier_name TEXT$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#1
SELECT public.__setup_exec($stq$ALTER TABLE investment_plans ADD COLUMN IF NOT EXISTS total_earned NUMERIC DEFAULT 0$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#2
SELECT public.__setup_exec($stq$ALTER TABLE investment_plans ADD COLUMN IF NOT EXISTS last_profit_date DATE$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#3
SELECT public.__setup_exec($stq$-- Create coins table with 30+ cryptocurrencies
CREATE TABLE IF NOT EXISTS public.coins (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  symbol TEXT NOT NULL UNIQUE,
  fake_price NUMERIC NOT NULL DEFAULT 0,
  price_change_24h NUMERIC DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
)$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#5
SELECT public.__setup_exec($stq$-- Enable RLS on coins table
ALTER TABLE public.coins ENABLE ROW LEVEL SECURITY$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#6
SELECT public.__setup_exec($stq$-- Allow everyone to read coins
CREATE POLICY "Anyone can view coins" ON public.coins FOR SELECT USING (true)$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#7
SELECT public.__setup_exec($stq$-- Only admins can manage coins
CREATE POLICY "Only admins can manage coins" ON public.coins FOR ALL USING (has_role(auth.uid(), 'admin'::user_role))$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#8
SELECT public.__setup_exec($stq$-- Update bot_trades table to reference coins properly
ALTER TABLE bot_trades ADD COLUMN IF NOT EXISTS trade_type TEXT DEFAULT 'buy'$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#9
SELECT public.__setup_exec($stq$ALTER TABLE bot_trades ADD COLUMN IF NOT EXISTS entry_price NUMERIC$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#10
SELECT public.__setup_exec($stq$ALTER TABLE bot_trades ADD COLUMN IF NOT EXISTS exit_price NUMERIC$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#11
SELECT public.__setup_exec($stq$-- Add referral system tables
CREATE TABLE IF NOT EXISTS public.referral_earnings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  referrer_id UUID NOT NULL,
  referee_id UUID NOT NULL,
  deposit_amount NUMERIC NOT NULL,
  bonus_amount NUMERIC NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
)$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#12
SELECT public.__setup_exec($stq$ALTER TABLE public.referral_earnings ENABLE ROW LEVEL SECURITY$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#13
SELECT public.__setup_exec($stq$CREATE POLICY "Users can view their own referral earnings" ON public.referral_earnings 
FOR SELECT USING (auth.uid() = referrer_id)$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#14
SELECT public.__setup_exec($stq$CREATE POLICY "System can insert referral earnings" ON public.referral_earnings 
FOR INSERT WITH CHECK (true)$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#15
SELECT public.__setup_exec($stq$-- Update profiles table for referral system
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS total_referrals INTEGER DEFAULT 0$stq$);

\echo >> 20250802155952_0dff115d-bc8e-4add-8263-fbdf6d24ac7f.sql#16
SELECT public.__setup_exec($stq$ALTER TABLE profiles ADD COLUMN IF NOT EXISTS total_referral_bonus NUMERIC DEFAULT 0$stq$);

\echo >> 20250802160059_9db748fc-6a02-4312-b19b-92c1f0226912.sql#0
SELECT public.__setup_exec($stq$-- Fix the coins table structure and populate with crypto data
-- First, drop the existing coins table if it exists to recreate properly
DROP TABLE IF EXISTS public.coins CASCADE$stq$);

\echo >> 20250802160059_9db748fc-6a02-4312-b19b-92c1f0226912.sql#1
SELECT public.__setup_exec($stq$-- Create coins table with proper structure
CREATE TABLE public.coins (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  symbol TEXT NOT NULL UNIQUE,
  fake_price NUMERIC NOT NULL DEFAULT 0,
  price_change_24h NUMERIC DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
)$stq$);

\echo >> 20250802160059_9db748fc-6a02-4312-b19b-92c1f0226912.sql#3
SELECT public.__setup_exec($stq$-- Enable RLS
ALTER TABLE public.coins ENABLE ROW LEVEL SECURITY$stq$);

\echo >> 20250802160059_9db748fc-6a02-4312-b19b-92c1f0226912.sql#4
SELECT public.__setup_exec($stq$-- RLS Policies
CREATE POLICY "Anyone can view coins" ON public.coins FOR SELECT USING (true)$stq$);

\echo >> 20250802160059_9db748fc-6a02-4312-b19b-92c1f0226912.sql#5
SELECT public.__setup_exec($stq$CREATE POLICY "Only admins can manage coins" ON public.coins FOR ALL USING (has_role(auth.uid(), 'admin'::user_role))$stq$);

\echo >> 20250802160810_fe748c24-15f0-42ba-846c-b74a1741baa6.sql#0
SELECT public.__setup_exec($stq$-- Add missing columns to investment_plans table
ALTER TABLE investment_plans ADD COLUMN IF NOT EXISTS tier_name TEXT$stq$);

\echo >> 20250802160810_fe748c24-15f0-42ba-846c-b74a1741baa6.sql#1
SELECT public.__setup_exec($stq$ALTER TABLE investment_plans ADD COLUMN IF NOT EXISTS total_earned NUMERIC DEFAULT 0$stq$);

\echo >> 20250802160810_fe748c24-15f0-42ba-846c-b74a1741baa6.sql#2
SELECT public.__setup_exec($stq$ALTER TABLE investment_plans ADD COLUMN IF NOT EXISTS last_profit_date DATE$stq$);

\echo >> 20250802171837_86310a1c-4527-4d11-b71c-06b17d7a8f25.sql#0
SELECT public.__setup_exec($stq$-- Update bot_trades table for manual bot trading system
ALTER TABLE bot_trades 
ADD COLUMN IF NOT EXISTS coin_name TEXT,
ADD COLUMN IF NOT EXISTS trade_time TIMESTAMP WITH TIME ZONE DEFAULT now(),
ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMP WITH TIME ZONE$stq$);

\echo >> 20250802171837_86310a1c-4527-4d11-b71c-06b17d7a8f25.sql#1
SELECT public.__setup_exec($stq$-- Make profit_amount nullable since it starts as null for pending trades
ALTER TABLE bot_trades ALTER COLUMN profit_amount DROP NOT NULL$stq$);

\echo >> 20250802171837_86310a1c-4527-4d11-b71c-06b17d7a8f25.sql#2
SELECT public.__setup_exec($stq$-- Update default status to pending
ALTER TABLE bot_trades ALTER COLUMN status SET DEFAULT 'pending'$stq$);

\echo >> 20250802171837_86310a1c-4527-4d11-b71c-06b17d7a8f25.sql#3
SELECT public.__setup_exec($stq$-- Add index for better performance on status queries
CREATE INDEX IF NOT EXISTS idx_bot_trades_status ON bot_trades(status)$stq$);

\echo >> 20250802171837_86310a1c-4527-4d11-b71c-06b17d7a8f25.sql#4
SELECT public.__setup_exec($stq$CREATE INDEX IF NOT EXISTS idx_bot_trades_user_status ON bot_trades(user_id, status)$stq$);

\echo >> 20250802171837_86310a1c-4527-4d11-b71c-06b17d7a8f25.sql#5
SELECT public.__setup_exec($stq$-- Update RLS policies for admin control
DROP POLICY IF EXISTS "Admins can manage all trades" ON bot_trades$stq$);

\echo >> 20250802171837_86310a1c-4527-4d11-b71c-06b17d7a8f25.sql#6
SELECT public.__setup_exec($stq$CREATE POLICY "Admins can manage all bot trades" ON bot_trades
FOR ALL USING (has_role(auth.uid(), 'admin'::user_role))$stq$);

\echo >> 20250802171837_86310a1c-4527-4d11-b71c-06b17d7a8f25.sql#7
SELECT public.__setup_exec($stq$-- Allow admins to update trade results
CREATE POLICY "Admins can update trade results" ON bot_trades
FOR UPDATE USING (has_role(auth.uid(), 'admin'::user_role))$stq$);

\echo >> 20250802172705_d7c046a2-1688-45bb-b7cd-7d3b5ff4db73.sql#0
SELECT public.__setup_exec($stq$-- Make profit_percentage nullable for manual bot trading
ALTER TABLE bot_trades ALTER COLUMN profit_percentage DROP NOT NULL$stq$);

\echo >> 20250804150435_048589ce-e247-4183-9790-b276d2bfd0c4.sql#0
SELECT public.__setup_exec($stq$-- Add balance_settled column to bot_trades table
ALTER TABLE bot_trades ADD COLUMN balance_settled BOOLEAN DEFAULT NULL$stq$);

\echo >> 20250804150435_048589ce-e247-4183-9790-b276d2bfd0c4.sql#1
SELECT public.__setup_exec($stq$-- Create function to automatically settle bot trade balances when status changes to completed
CREATE OR REPLACE FUNCTION handle_bot_trade_completion()
RETURNS TRIGGER AS $$
DECLARE
  total_return NUMERIC;
BEGIN
  -- Only process when status changes to 'completed' and balance hasn't been settled
  IF NEW.status = 'completed' AND OLD.status != 'completed' AND NEW.balance_settled IS NULL THEN
    -- Calculate total return (original amount + profit/loss)
    total_return := NEW.amount + COALESCE(NEW.profit_amount, 0);
    
    -- Add total return to user balance
    UPDATE profiles 
    SET balance = balance + total_return
    WHERE user_id = NEW.user_id;
    
    -- Mark trade as balance settled
    NEW.balance_settled := TRUE;
    
    -- Log the settlement
    RAISE NOTICE 'Auto-settled bot trade %: User % received $%', NEW.id, NEW.user_id, total_return;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql$stq$);

\echo >> 20250804150435_048589ce-e247-4183-9790-b276d2bfd0c4.sql#2
SELECT public.__setup_exec($stq$-- Create trigger for automatic balance settlement
CREATE TRIGGER trigger_bot_trade_balance_settlement
  BEFORE UPDATE ON bot_trades
  FOR EACH ROW
  EXECUTE FUNCTION handle_bot_trade_completion()$stq$);

\echo >> 20250804150504_aadf10b7-3aaf-4af3-abb7-88b918ad8ba1.sql#0
SELECT public.__setup_exec($stq$-- Fix function search path security issue
DROP FUNCTION IF EXISTS handle_bot_trade_completion()$stq$);

\echo >> 20250804150504_aadf10b7-3aaf-4af3-abb7-88b918ad8ba1.sql#1
SELECT public.__setup_exec($stq$-- Recreate the function with secure search path
CREATE OR REPLACE FUNCTION handle_bot_trade_completion()
RETURNS TRIGGER AS $$
DECLARE
  total_return NUMERIC;
BEGIN
  -- Only process when status changes to 'completed' and balance hasn't been settled
  IF NEW.status = 'completed' AND OLD.status != 'completed' AND NEW.balance_settled IS NULL THEN
    -- Calculate total return (original amount + profit/loss)
    total_return := NEW.amount + COALESCE(NEW.profit_amount, 0);
    
    -- Add total return to user balance
    UPDATE public.profiles 
    SET balance = balance + total_return
    WHERE user_id = NEW.user_id;
    
    -- Mark trade as balance settled
    NEW.balance_settled := TRUE;
    
    -- Log the settlement
    RAISE NOTICE 'Auto-settled bot trade %: User % received $%', NEW.id, NEW.user_id, total_return;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''$stq$);

\echo >> 20250804150546_2bb3d817-e4bb-4d55-a426-a85024894835.sql#0
SELECT public.__setup_exec($stq$-- Fix function search path security issue
DROP TRIGGER IF EXISTS trigger_bot_trade_balance_settlement ON bot_trades$stq$);

\echo >> 20250804150546_2bb3d817-e4bb-4d55-a426-a85024894835.sql#1
SELECT public.__setup_exec($stq$DROP FUNCTION IF EXISTS handle_bot_trade_completion()$stq$);

\echo >> 20250804150546_2bb3d817-e4bb-4d55-a426-a85024894835.sql#2
SELECT public.__setup_exec($stq$-- Recreate the function with secure search path
CREATE OR REPLACE FUNCTION handle_bot_trade_completion()
RETURNS TRIGGER AS $$
DECLARE
  total_return NUMERIC;
BEGIN
  -- Only process when status changes to 'completed' and balance hasn't been settled
  IF NEW.status = 'completed' AND OLD.status != 'completed' AND NEW.balance_settled IS NULL THEN
    -- Calculate total return (original amount + profit/loss)
    total_return := NEW.amount + COALESCE(NEW.profit_amount, 0);
    
    -- Add total return to user balance
    UPDATE public.profiles 
    SET balance = balance + total_return
    WHERE user_id = NEW.user_id;
    
    -- Mark trade as balance settled
    NEW.balance_settled := TRUE;
    
    -- Log the settlement
    RAISE NOTICE 'Auto-settled bot trade %: User % received $%', NEW.id, NEW.user_id, total_return;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''$stq$);

\echo >> 20250804150546_2bb3d817-e4bb-4d55-a426-a85024894835.sql#3
SELECT public.__setup_exec($stq$-- Recreate the trigger
CREATE TRIGGER trigger_bot_trade_balance_settlement
  BEFORE UPDATE ON bot_trades
  FOR EACH ROW
  EXECUTE FUNCTION handle_bot_trade_completion()$stq$);

\echo >> 20250804152516_be697eb0-9f62-4c41-996b-55408e6bc48d.sql#0
SELECT public.__setup_exec($stq$-- Create user activity logs table
CREATE TABLE public.user_activity_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  activity_type TEXT NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC,
  timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
)$stq$);

\echo >> 20250804152516_be697eb0-9f62-4c41-996b-55408e6bc48d.sql#1
SELECT public.__setup_exec($stq$-- Enable Row Level Security
ALTER TABLE public.user_activity_logs ENABLE ROW LEVEL SECURITY$stq$);

\echo >> 20250804152516_be697eb0-9f62-4c41-996b-55408e6bc48d.sql#2
SELECT public.__setup_exec($stq$-- Create policies for user access
CREATE POLICY "Users can view their own activity logs" 
ON public.user_activity_logs 
FOR SELECT 
USING (auth.uid() = user_id)$stq$);

\echo >> 20250804152516_be697eb0-9f62-4c41-996b-55408e6bc48d.sql#3
SELECT public.__setup_exec($stq$CREATE POLICY "System can insert activity logs" 
ON public.user_activity_logs 
FOR INSERT 
WITH CHECK (true)$stq$);

\echo >> 20250804152516_be697eb0-9f62-4c41-996b-55408e6bc48d.sql#4
SELECT public.__setup_exec($stq$-- Create policy for admins to view all logs
CREATE POLICY "Admins can view all activity logs" 
ON public.user_activity_logs 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::user_role))$stq$);

\echo >> 20250804152516_be697eb0-9f62-4c41-996b-55408e6bc48d.sql#5
SELECT public.__setup_exec($stq$-- Create index for performance
CREATE INDEX idx_user_activity_logs_user_id_timestamp ON public.user_activity_logs(user_id, timestamp DESC)$stq$);

\echo >> 20250804152516_be697eb0-9f62-4c41-996b-55408e6bc48d.sql#6
SELECT public.__setup_exec($stq$CREATE INDEX idx_user_activity_logs_timestamp ON public.user_activity_logs(timestamp DESC)$stq$);

\echo >> 20250808150305_1421e33e-8911-4510-9bca-50db9e3e2805.sql#0
SELECT public.__setup_exec($stq$-- Create leaderboard table for admin-managed top traders
create table if not exists public.leaderboard (
  id uuid primary key not null default gen_random_uuid(),
  rank integer not null unique,
  name text not null,
  earnings numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
)$stq$);

\echo >> 20250808150305_1421e33e-8911-4510-9bca-50db9e3e2805.sql#1
SELECT public.__setup_exec($stq$-- Enable RLS
alter table public.leaderboard enable row level security$stq$);

\echo >> 20250808150305_1421e33e-8911-4510-9bca-50db9e3e2805.sql#2
SELECT public.__setup_exec($stq$-- Policies
create policy if not exists "Anyone can view leaderboard"
  on public.leaderboard for select
  using (true)$stq$);

\echo >> 20250808150305_1421e33e-8911-4510-9bca-50db9e3e2805.sql#3
SELECT public.__setup_exec($stq$create policy if not exists "Only admins can manage leaderboard"
  on public.leaderboard for all
  using (has_role(auth.uid(), 'admin'::user_role))$stq$);

\echo >> 20250808150305_1421e33e-8911-4510-9bca-50db9e3e2805.sql#4
SELECT public.__setup_exec($stq$-- Trigger function to update updated_at
create or replace function public.update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql$stq$);

\echo >> 20250808150305_1421e33e-8911-4510-9bca-50db9e3e2805.sql#5
SELECT public.__setup_exec($stq$-- Trigger on leaderboard
create trigger if not exists update_leaderboard_updated_at
before update on public.leaderboard
for each row execute function public.update_updated_at_column()$stq$);

\echo >> 20250808150305_1421e33e-8911-4510-9bca-50db9e3e2805.sql#6
SELECT public.__setup_exec($stq$-- Add profile fields for user details
alter table public.profiles
  add column if not exists full_name text,
  add column if not exists phone text,
  add column if not exists address text,
  add column if not exists avatar_url text$stq$);

\echo >> 20250808150305_1421e33e-8911-4510-9bca-50db9e3e2805.sql#7
SELECT public.__setup_exec($stq$-- Helpful index
create index if not exists idx_leaderboard_rank on public.leaderboard(rank)$stq$);

\echo >> 20250808150421_35c4f3c8-d21c-4ab1-b122-aeda442f9485.sql#0
SELECT public.__setup_exec($stq$-- Create leaderboard table for admin-managed top traders
create table if not exists public.leaderboard (
  id uuid primary key not null default gen_random_uuid(),
  rank integer not null unique,
  name text not null,
  earnings numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
)$stq$);

\echo >> 20250808150421_35c4f3c8-d21c-4ab1-b122-aeda442f9485.sql#1
SELECT public.__setup_exec($stq$-- Enable RLS
alter table public.leaderboard enable row level security$stq$);

\echo >> 20250808150421_35c4f3c8-d21c-4ab1-b122-aeda442f9485.sql#2
SELECT public.__setup_exec($stq$-- Policies with safety checks
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname='public' AND tablename='leaderboard' AND policyname='Anyone can view leaderboard'
  ) THEN
    CREATE POLICY "Anyone can view leaderboard"
      ON public.leaderboard FOR SELECT
      USING (true);
  END IF;
END$$$stq$);

\echo >> 20250808150421_35c4f3c8-d21c-4ab1-b122-aeda442f9485.sql#3
SELECT public.__setup_exec($stq$DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname='public' AND tablename='leaderboard' AND policyname='Only admins can manage leaderboard'
  ) THEN
    CREATE POLICY "Only admins can manage leaderboard"
      ON public.leaderboard FOR ALL
      USING (has_role(auth.uid(), 'admin'::user_role));
  END IF;
END$$$stq$);

\echo >> 20250808150421_35c4f3c8-d21c-4ab1-b122-aeda442f9485.sql#4
SELECT public.__setup_exec($stq$-- Ensure trigger function exists (already present in project, but keep in sync)
create or replace function public.update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql$stq$);

\echo >> 20250808150421_35c4f3c8-d21c-4ab1-b122-aeda442f9485.sql#5
SELECT public.__setup_exec($stq$-- Create trigger only if missing
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'update_leaderboard_updated_at'
  ) THEN
    CREATE TRIGGER update_leaderboard_updated_at
    BEFORE UPDATE ON public.leaderboard
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END$$$stq$);

\echo >> 20250808150421_35c4f3c8-d21c-4ab1-b122-aeda442f9485.sql#6
SELECT public.__setup_exec($stq$-- Add profile fields for user details
alter table public.profiles
  add column if not exists full_name text,
  add column if not exists phone text,
  add column if not exists address text,
  add column if not exists avatar_url text$stq$);

\echo >> 20250808150421_35c4f3c8-d21c-4ab1-b122-aeda442f9485.sql#7
SELECT public.__setup_exec($stq$-- Helpful index
create index if not exists idx_leaderboard_rank on public.leaderboard(rank)$stq$);

\echo >> 20250808150457_dfca4a20-a6ba-47ef-ac97-5aa8e9ad9f31.sql#0
SELECT public.__setup_exec($stq$-- Harden update_updated_at_column function per linter
create or replace function public.update_updated_at_column()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$$stq$);

\echo >> 20250808174554_6444c582-5f5e-40c2-9c59-edf63d9d6952.sql#0
SELECT public.__setup_exec($stq$-- Create function to increment profile balance atomically
CREATE OR REPLACE FUNCTION public.increment_profile_balance(p_user_id uuid, p_delta numeric)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  UPDATE public.profiles
  SET balance = balance + p_delta,
      updated_at = now()
  WHERE user_id = p_user_id;
END;
$$$stq$);

\echo >> 20250808174554_6444c582-5f5e-40c2-9c59-edf63d9d6952.sql#1
SELECT public.__setup_exec($stq$-- Ensure only one referral bonus per referee (first deposit bonus)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = 'public' AND indexname = 'uniq_referrals_per_referee'
  ) THEN
    CREATE UNIQUE INDEX uniq_referrals_per_referee
    ON public.referrals (referee_id);
  END IF;
END $$$stq$);

\echo >> 20250808174816_2dd8568d-f7c1-4606-ab33-ca59a0b4b3b9.sql#2
SELECT public.__setup_exec($stq$-- Ensure referral codes are unique (for reliable lookups)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'uniq_profiles_ref_code'
  ) THEN
    CREATE UNIQUE INDEX uniq_profiles_ref_code ON public.profiles (ref_code);
  END IF;
END $$$stq$);

\echo >> 20250808180713_1528ee46-bfd2-4902-85b4-0c10ff8e7bbe.sql#0
SELECT public.__setup_exec($stq$-- 1) Ensure unique referral awarding per deposit and enhance approve_deposit to handle referral bonus
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'uniq_referrals_per_deposit'
  ) THEN
    ALTER TABLE public.referrals
    ADD CONSTRAINT uniq_referrals_per_deposit UNIQUE (deposit_id);
  END IF;
END $$$stq$);

\echo >> 20250808180713_1528ee46-bfd2-4902-85b4-0c10ff8e7bbe.sql#2
SELECT public.__setup_exec($stq$-- 2) Withdrawal cancelation RPC and policies
-- Create or replace RPC to safely cancel a pending withdrawal and refund balance
CREATE OR REPLACE FUNCTION public.cancel_withdrawal(p_withdrawal_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  w RECORD;
BEGIN
  -- Load and verify ownership + status
  SELECT * INTO w
  FROM public.withdrawals
  WHERE id = p_withdrawal_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Withdrawal not found';
  END IF;

  IF w.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'You can only cancel your own withdrawal';
  END IF;

  IF w.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending withdrawals can be canceled';
  END IF;

  -- Mark as cancelled and refund balance
  UPDATE public.withdrawals
  SET status = 'cancelled', processed_at = now()
  WHERE id = p_withdrawal_id;

  UPDATE public.profiles
  SET balance = balance + w.amount, updated_at = now()
  WHERE user_id = w.user_id;

  -- Log activity
  PERFORM public.log_user_activity(
    w.user_id,
    'withdrawal_cancel',
    'Canceled withdrawal by user - amount refunded',
    w.amount
  );

  RETURN TRUE;
END;
$function$$stq$);

\echo >> 20250808180713_1528ee46-bfd2-4902-85b4-0c10ff8e7bbe.sql#3
SELECT public.__setup_exec($stq$-- RLS policy to allow users to update their own withdrawal to cancelled via the RPC (definer bypasses RLS for balance update, but policy helps other safe updates if any)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'withdrawals' AND policyname = 'Users can update their own pending withdrawals'
  ) THEN
    CREATE POLICY "Users can update their own pending withdrawals"
    ON public.withdrawals
    FOR UPDATE
    USING (auth.uid() = user_id AND status = 'pending')
    WITH CHECK (auth.uid() = user_id);
  END IF;
END $$$stq$);

\echo >> 20250808180945_fc1a0e4e-5b35-4a4d-bda7-27a15bdc56f3.sql#0
SELECT public.__setup_exec($stq$-- Fix cancel_withdrawal to use valid enum value 'rejected' instead of 'cancelled'
CREATE OR REPLACE FUNCTION public.cancel_withdrawal(p_withdrawal_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  w RECORD;
BEGIN
  SELECT * INTO w
  FROM public.withdrawals
  WHERE id = p_withdrawal_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Withdrawal not found';
  END IF;

  IF w.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'You can only cancel your own withdrawal';
  END IF;

  IF w.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending withdrawals can be canceled';
  END IF;

  -- Mark as rejected (representing cancelled by user) and refund balance
  UPDATE public.withdrawals
  SET status = 'rejected', processed_at = now()
  WHERE id = p_withdrawal_id;

  UPDATE public.profiles
  SET balance = balance + w.amount, updated_at = now()
  WHERE user_id = w.user_id;

  PERFORM public.log_user_activity(
    w.user_id,
    'withdrawal_cancel',
    'Canceled withdrawal by user - amount refunded',
    w.amount
  );

  RETURN TRUE;
END;
$function$$stq$);

\echo >> 20250808185003_de018e9f-bea0-42b4-88d0-f963eef255ec.sql#0
SELECT public.__setup_exec($stq$-- Ensure unique referral per deposit to make the logic idempotent
CREATE UNIQUE INDEX IF NOT EXISTS uq_referrals_deposit_id ON public.referrals(deposit_id)$stq$);

\echo >> 20250808185003_de018e9f-bea0-42b4-88d0-f963eef255ec.sql#2
SELECT public.__setup_exec($stq$-- Attach trigger to deposits table
DROP TRIGGER IF EXISTS trg_award_referral_on_deposit_approval ON public.deposits$stq$);

\echo >> 20250808185003_de018e9f-bea0-42b4-88d0-f963eef255ec.sql#3
SELECT public.__setup_exec($stq$CREATE TRIGGER trg_award_referral_on_deposit_approval
AFTER UPDATE ON public.deposits
FOR EACH ROW
EXECUTE FUNCTION public.award_referral_on_deposit_approval()$stq$);

\echo >> 20250808191811_6e48b429-6a56-4420-8cbd-23611565867e.sql#0
SELECT public.__setup_exec($stq$-- Remove the problematic trigger temporarily to isolate the issue
DROP TRIGGER IF EXISTS trg_award_referral_on_deposit_approval ON public.deposits$stq$);

\echo >> 20250808191811_6e48b429-6a56-4420-8cbd-23611565867e.sql#1
SELECT public.__setup_exec($stq$-- Check if there are any other triggers interfering
SELECT trigger_name, trigger_schema, event_object_table, action_statement 
FROM information_schema.triggers 
WHERE event_object_table = 'deposits'$stq$);

\echo >> 20250809081947_f836afd7-26b6-4248-b484-db07f7348199.sql#0
SELECT public.__setup_exec($stq$-- 1) Add a safety flag to avoid double deductions
ALTER TABLE public.withdrawals
  ADD COLUMN IF NOT EXISTS balance_deducted boolean NOT NULL DEFAULT false$stq$);

\echo >> 20250809081947_f836afd7-26b6-4248-b484-db07f7348199.sql#1
SELECT public.__setup_exec($stq$-- 2) Trigger function: auto-deduct when status becomes 'approved' (covers manual table edits)
CREATE OR REPLACE FUNCTION public.handle_withdrawal_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  -- Only act when transitioning to approved and not already deducted
  IF NEW.status = 'approved'::public.transaction_status
     AND COALESCE(OLD.status::text, '') <> 'approved'
     AND NOT COALESCE(OLD.balance_deducted, false)
     AND NOT COALESCE(NEW.balance_deducted, false) THEN

    -- Ensure sufficient balance
    IF (SELECT balance FROM public.profiles WHERE user_id = NEW.user_id) < NEW.amount THEN
      RAISE EXCEPTION 'Insufficient balance for approval';
    END IF;

    -- Deduct balance
    UPDATE public.profiles
    SET balance = balance - NEW.amount, updated_at = now()
    WHERE user_id = NEW.user_id;

    -- Mark as deducted and set processed time if missing
    NEW.balance_deducted := true;
    IF NEW.processed_at IS NULL THEN
      NEW.processed_at := now();
    END IF;

    -- Log activity
    PERFORM public.log_user_activity(
      NEW.user_id,
      'withdraw_approved',
      'Withdrawal approved and balance deducted',
      NEW.amount
    );
  END IF;

  RETURN NEW;
END;
$$$stq$);

\echo >> 20250809081947_f836afd7-26b6-4248-b484-db07f7348199.sql#2
SELECT public.__setup_exec($stq$-- 3) Attach trigger to withdrawals table
DROP TRIGGER IF EXISTS trg_handle_withdrawal_status_change ON public.withdrawals$stq$);

\echo >> 20250809081947_f836afd7-26b6-4248-b484-db07f7348199.sql#3
SELECT public.__setup_exec($stq$CREATE TRIGGER trg_handle_withdrawal_status_change
BEFORE UPDATE OF status ON public.withdrawals
FOR EACH ROW
EXECUTE FUNCTION public.handle_withdrawal_status_change()$stq$);

\echo >> 20250809081947_f836afd7-26b6-4248-b484-db07f7348199.sql#4
SELECT public.__setup_exec($stq$-- 4) Update existing RPC to set the flag, preventing double-deduction
CREATE OR REPLACE FUNCTION public.approve_withdrawal(withdrawal_id uuid, admin_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  withdrawal_record RECORD;
  user_balance NUMERIC;
BEGIN
  -- Permission check
  IF NOT public.has_role(admin_user_id, 'admin'::public.user_role) THEN
    RAISE EXCEPTION 'Only admins can approve withdrawals';
  END IF;

  -- Load pending withdrawal
  SELECT * INTO withdrawal_record
  FROM public.withdrawals
  WHERE id = withdrawal_id AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Withdrawal not found or already processed';
  END IF;

  -- Balance check
  SELECT balance INTO user_balance
  FROM public.profiles
  WHERE user_id = withdrawal_record.user_id;

  IF user_balance < withdrawal_record.amount AND NOT COALESCE(withdrawal_record.balance_deducted, false) THEN
    RAISE EXCEPTION 'Insufficient balance';
  END IF;

  -- Deduct if not already deducted earlier
  IF NOT COALESCE(withdrawal_record.balance_deducted, false) THEN
    UPDATE public.profiles
    SET balance = balance - withdrawal_record.amount, updated_at = now()
    WHERE user_id = withdrawal_record.user_id;
  END IF;

  -- Mark approved and flag as deducted
  UPDATE public.withdrawals
  SET status = 'approved', processed_at = now(), balance_deducted = true
  WHERE id = withdrawal_id;

  RETURN TRUE;
END;
$function$$stq$);

\echo >> 20250809082935_f6f4f036-875c-4e1b-87e4-33afe65f3ef8.sql#0
SELECT public.__setup_exec($stq$-- 1) Add a safety flag to avoid double credits on deposits
ALTER TABLE public.deposits
  ADD COLUMN IF NOT EXISTS balance_credited boolean NOT NULL DEFAULT false$stq$);

\echo >> 20250809082935_f6f4f036-875c-4e1b-87e4-33afe65f3ef8.sql#2
SELECT public.__setup_exec($stq$-- 3) Attach trigger to deposits table
DROP TRIGGER IF EXISTS trg_handle_deposit_status_change ON public.deposits$stq$);

\echo >> 20250809082935_f6f4f036-875c-4e1b-87e4-33afe65f3ef8.sql#3
SELECT public.__setup_exec($stq$CREATE TRIGGER trg_handle_deposit_status_change
BEFORE UPDATE OF status ON public.deposits
FOR EACH ROW
EXECUTE FUNCTION public.handle_deposit_status_change()$stq$);

\echo >> 20250809082935_f6f4f036-875c-4e1b-87e4-33afe65f3ef8.sql#4
SELECT public.__setup_exec($stq$-- 4) Update existing RPC to rely on trigger (avoid double crediting)
CREATE OR REPLACE FUNCTION public.approve_deposit(deposit_id uuid, admin_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  deposit_record RECORD;
BEGIN
  -- Check if admin has permission
  IF NOT public.has_role(admin_user_id, 'admin'::public.user_role) THEN
    RAISE EXCEPTION 'Only admins can approve deposits';
  END IF;

  -- Get deposit record (must be pending)
  SELECT * INTO deposit_record 
  FROM public.deposits 
  WHERE id = deposit_id AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Deposit not found or already processed';
  END IF;

  -- Set to approved; trigger will handle crediting and referrals
  UPDATE public.deposits 
  SET status = 'approved', approved_at = now()
  WHERE id = deposit_id;

  RETURN TRUE;
END;
$function$$stq$);

\echo >> 20250810152923_a178cd7c-9ddf-4c6b-a070-d610a002b652.sql#0
SELECT public.__setup_exec($stq$-- Create table for Binance Direct quick deposit options
CREATE TABLE IF NOT EXISTS public.binance_direct_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  amount NUMERIC NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USDT',
  link_url TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
)$stq$);

\echo >> 20250810152923_a178cd7c-9ddf-4c6b-a070-d610a002b652.sql#1
SELECT public.__setup_exec($stq$-- Enable RLS
ALTER TABLE public.binance_direct_options ENABLE ROW LEVEL SECURITY$stq$);

\echo >> 20250810152923_a178cd7c-9ddf-4c6b-a070-d610a002b652.sql#2
SELECT public.__setup_exec($stq$-- Policies: anyone can read options, only admins can manage
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'binance_direct_options' AND policyname = 'Anyone can view binance direct options'
  ) THEN
    CREATE POLICY "Anyone can view binance direct options"
    ON public.binance_direct_options
    FOR SELECT
    USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'binance_direct_options' AND policyname = 'Only admins can manage binance direct options'
  ) THEN
    CREATE POLICY "Only admins can manage binance direct options"
    ON public.binance_direct_options
    FOR ALL
    USING (public.has_role(auth.uid(), 'admin'::public.user_role));
  END IF;
END $$$stq$);

\echo >> 20250810152923_a178cd7c-9ddf-4c6b-a070-d610a002b652.sql#3
SELECT public.__setup_exec($stq$-- Trigger to maintain updated_at
DROP TRIGGER IF EXISTS trg_binance_direct_options_updated_at ON public.binance_direct_options$stq$);

\echo >> 20250810152923_a178cd7c-9ddf-4c6b-a070-d610a002b652.sql#4
SELECT public.__setup_exec($stq$CREATE TRIGGER trg_binance_direct_options_updated_at
BEFORE UPDATE ON public.binance_direct_options
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column()$stq$);

\echo >> 20250811083436_ced75d8d-6d37-4009-9dcf-12a13bc87b8e.sql#0
SELECT public.__setup_exec($stq$-- Create table for per-user dashboard override controls
create table if not exists public.dashboard_overrides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  use_today_override boolean not null default false,
  today_profit_override numeric not null default 0,
  use_total_override boolean not null default false,
  total_earnings_override numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
)$stq$);

\echo >> 20250811083436_ced75d8d-6d37-4009-9dcf-12a13bc87b8e.sql#1
SELECT public.__setup_exec($stq$-- Enable RLS
alter table public.dashboard_overrides enable row level security$stq$);

\echo >> 20250811083436_ced75d8d-6d37-4009-9dcf-12a13bc87b8e.sql#2
SELECT public.__setup_exec($stq$-- Policies
create policy if not exists "Admins can manage all dashboard overrides"
  on public.dashboard_overrides
  for all
  using (public.has_role(auth.uid(), 'admin'::public.user_role))
  with check (public.has_role(auth.uid(), 'admin'::public.user_role))$stq$);

\echo >> 20250811083436_ced75d8d-6d37-4009-9dcf-12a13bc87b8e.sql#3
SELECT public.__setup_exec($stq$create policy if not exists "Users can view their own overrides"
  on public.dashboard_overrides
  for select
  using (auth.uid() = user_id)$stq$);

\echo >> 20250811083436_ced75d8d-6d37-4009-9dcf-12a13bc87b8e.sql#4
SELECT public.__setup_exec($stq$-- Trigger to keep updated_at fresh
create trigger if not exists update_dashboard_overrides_updated_at
before update on public.dashboard_overrides
for each row execute function public.update_updated_at_column()$stq$);

\echo >> 20250811083504_c5088d30-7902-4390-88cb-cad4ee637208.sql#0
SELECT public.__setup_exec($stq$-- Create table for per-user dashboard override controls
create table public.dashboard_overrides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  use_today_override boolean not null default false,
  today_profit_override numeric not null default 0,
  use_total_override boolean not null default false,
  total_earnings_override numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
)$stq$);

\echo >> 20250811083504_c5088d30-7902-4390-88cb-cad4ee637208.sql#1
SELECT public.__setup_exec($stq$-- Enable RLS
alter table public.dashboard_overrides enable row level security$stq$);

\echo >> 20250811083504_c5088d30-7902-4390-88cb-cad4ee637208.sql#2
SELECT public.__setup_exec($stq$-- Policies
create policy "Admins can manage all dashboard overrides"
  on public.dashboard_overrides
  for all
  using (public.has_role(auth.uid(), 'admin'::public.user_role))
  with check (public.has_role(auth.uid(), 'admin'::public.user_role))$stq$);

\echo >> 20250811083504_c5088d30-7902-4390-88cb-cad4ee637208.sql#3
SELECT public.__setup_exec($stq$create policy "Users can view their own overrides"
  on public.dashboard_overrides
  for select
  using (auth.uid() = user_id)$stq$);

\echo >> 20250811083504_c5088d30-7902-4390-88cb-cad4ee637208.sql#4
SELECT public.__setup_exec($stq$-- Trigger to keep updated_at fresh
create trigger update_dashboard_overrides_updated_at
before update on public.dashboard_overrides
for each row execute function public.update_updated_at_column()$stq$);

\echo >> 20250813053936-.sql#0
SELECT public.__setup_exec($stq$-- Atomically withdraw an investment amount: credit user balance and decrement investment amount in one transaction
-- Returns new balance and updated investment summary for immediate UI updates
CREATE OR REPLACE FUNCTION public.withdraw_investment_atomic(
  p_investment_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_inv RECORD;
  v_withdraw_amt NUMERIC := 0;
  v_new_balance NUMERIC := 0;
  v_new_amount NUMERIC := 0;
BEGIN
  -- Lock the investment row and ensure it belongs to the caller
  SELECT * INTO v_inv
  FROM public.investment_plans
  WHERE id = p_investment_id AND user_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Investment not found or not owned by user';
  END IF;

  -- Withdraw the full current investment amount (principal)
  v_withdraw_amt := COALESCE(v_inv.amount, 0);

  -- If nothing to withdraw, just return current state
  IF v_withdraw_amt <= 0 THEN
    SELECT balance INTO v_new_balance FROM public.profiles WHERE user_id = v_inv.user_id;
    RETURN jsonb_build_object(
      'investment_id', v_inv.id,
      'withdrawn_amount', 0,
      'new_investment_amount', v_inv.amount,
      'new_investment_status', v_inv.status,
      'new_balance', v_new_balance
    );
  END IF;

  -- Credit user balance
  UPDATE public.profiles
  SET balance = balance + v_withdraw_amt, updated_at = now()
  WHERE user_id = v_inv.user_id
  RETURNING balance INTO v_new_balance;

  -- Decrease the investment amount by the same withdrawn amount (down to zero)
  v_new_amount := GREATEST(v_inv.amount - v_withdraw_amt, 0);
  UPDATE public.investment_plans
  SET amount = v_new_amount,
      -- keep existing status as-is to satisfy requirement, but update timestamp
      updated_at = now()
  WHERE id = v_inv.id;

  -- Log activity
  PERFORM public.log_user_activity(
    v_inv.user_id,
    'investment_withdraw',
    'Withdrew investment principal to wallet balance',
    v_withdraw_amt
  );

  RETURN jsonb_build_object(
    'investment_id', v_inv.id,
    'withdrawn_amount', v_withdraw_amt,
    'new_investment_amount', v_new_amount,
    'new_investment_status', v_inv.status,
    'new_balance', v_new_balance
  );
END;
$$$stq$);

\echo >> 20250813055550-.sql#0
SELECT public.__setup_exec($stq$-- Update atomic withdraw function to include profit and delete the investment row
CREATE OR REPLACE FUNCTION public.withdraw_investment_atomic(
  p_investment_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_inv public.investment_plans%ROWTYPE;
  v_principal NUMERIC := 0;
  v_profit NUMERIC := 0;
  v_withdraw_amt NUMERIC := 0;
  v_new_balance NUMERIC := 0;
  v_new_active_investment NUMERIC := 0;
BEGIN
  -- Lock the investment row and ensure it belongs to the caller
  SELECT * INTO v_inv
  FROM public.investment_plans
  WHERE id = p_investment_id AND user_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Investment not found or not owned by user';
  END IF;

  -- Calculate amounts
  v_principal := COALESCE(v_inv.amount, 0);
  v_profit := COALESCE(v_inv.total_earned, 0);
  v_withdraw_amt := v_principal + v_profit;

  -- Credit user balance with principal + profit
  IF v_withdraw_amt > 0 THEN
    UPDATE public.profiles
    SET balance = balance + v_withdraw_amt
    WHERE user_id = v_inv.user_id
    RETURNING balance INTO v_new_balance;
  ELSE
    SELECT balance INTO v_new_balance FROM public.profiles WHERE user_id = v_inv.user_id;
  END IF;

  -- Decrease the user's total active investment by principal only (not profit)
  UPDATE public.profiles
  SET active_investment = GREATEST(active_investment - v_principal, 0)
  WHERE user_id = v_inv.user_id
  RETURNING active_investment INTO v_new_active_investment;

  -- Remove the investment record
  DELETE FROM public.investment_plans WHERE id = v_inv.id;

  -- Log activity
  PERFORM public.log_user_activity(
    v_inv.user_id,
    'investment_withdraw',
    'Withdrew investment (principal + profit) to wallet balance',
    v_withdraw_amt
  );

  RETURN jsonb_build_object(
    'investment_id', v_inv.id,
    'withdrawn_amount', v_withdraw_amt,
    'principal_amount', v_principal,
    'profit_amount', v_profit,
    'new_investment_amount', 0,
    'new_balance', v_new_balance,
    'new_active_investment', v_new_active_investment
  );
END;
$function$$stq$);

\echo >> 20250814075354_f94de858-a7da-4bbb-842e-a67fbc1b68d3.sql#0
SELECT public.__setup_exec($stq$-- Add email and username columns to profiles table
ALTER TABLE public.profiles 
  ADD COLUMN email text,
  ADD COLUMN username text$stq$);

\echo >> 20250814075354_f94de858-a7da-4bbb-842e-a67fbc1b68d3.sql#1
SELECT public.__setup_exec($stq$-- Add constraint for username length (max 12 characters)
ALTER TABLE public.profiles 
  ADD CONSTRAINT username_length_check CHECK (length(username) <= 12)$stq$);

\echo >> 20250814080607_779df552-943f-4b83-8ff4-aa11becdd393.sql#0
SELECT public.__setup_exec($stq$-- Fix withdrawal calculation to only withdraw remaining investment amount
CREATE OR REPLACE FUNCTION public.withdraw_investment_atomic(p_investment_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_inv public.investment_plans%ROWTYPE;
  v_withdraw_amt NUMERIC := 0;
  v_new_balance NUMERIC := 0;
  v_new_active_investment NUMERIC := 0;
BEGIN
  -- Lock the investment row and ensure it belongs to the caller
  SELECT * INTO v_inv
  FROM public.investment_plans
  WHERE id = p_investment_id AND user_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Investment not found or not owned by user';
  END IF;

  -- Only withdraw the remaining investment amount (not any claimed profits)
  v_withdraw_amt := COALESCE(v_inv.amount, 0);

  -- Credit user balance with only the remaining investment amount
  IF v_withdraw_amt > 0 THEN
    UPDATE public.profiles
    SET balance = balance + v_withdraw_amt
    WHERE user_id = v_inv.user_id
    RETURNING balance INTO v_new_balance;
  ELSE
    SELECT balance INTO v_new_balance FROM public.profiles WHERE user_id = v_inv.user_id;
  END IF;

  -- Decrease the user's total active investment by the withdrawn amount
  UPDATE public.profiles
  SET active_investment = GREATEST(active_investment - v_withdraw_amt, 0)
  WHERE user_id = v_inv.user_id
  RETURNING active_investment INTO v_new_active_investment;

  -- Remove the investment record
  DELETE FROM public.investment_plans WHERE id = v_inv.id;

  -- Log activity
  PERFORM public.log_user_activity(
    v_inv.user_id,
    'investment_withdraw',
    'Withdrew remaining investment amount to wallet balance',
    v_withdraw_amt
  );

  RETURN jsonb_build_object(
    'investment_id', v_inv.id,
    'withdrawn_amount', v_withdraw_amt,
    'principal_amount', v_withdraw_amt,
    'profit_amount', 0,
    'new_investment_amount', 0,
    'new_balance', v_new_balance,
    'new_active_investment', v_new_active_investment
  );
END;
$function$$stq$);

\echo >> 20250814080624_cbac8b13-b566-453f-9f76-1a60d9b6c7c9.sql#0
SELECT public.__setup_exec($stq$-- Fix withdrawal calculation to only withdraw remaining investment amount
CREATE OR REPLACE FUNCTION public.withdraw_investment_atomic(p_investment_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_inv public.investment_plans%ROWTYPE;
  v_withdraw_amt NUMERIC := 0;
  v_new_balance NUMERIC := 0;
  v_new_active_investment NUMERIC := 0;
BEGIN
  -- Lock the investment row and ensure it belongs to the caller
  SELECT * INTO v_inv
  FROM public.investment_plans
  WHERE id = p_investment_id AND user_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Investment not found or not owned by user';
  END IF;

  -- Only withdraw the remaining investment amount (not any claimed profits)
  v_withdraw_amt := COALESCE(v_inv.amount, 0);

  -- Credit user balance with only the remaining investment amount
  IF v_withdraw_amt > 0 THEN
    UPDATE public.profiles
    SET balance = balance + v_withdraw_amt
    WHERE user_id = v_inv.user_id
    RETURNING balance INTO v_new_balance;
  ELSE
    SELECT balance INTO v_new_balance FROM public.profiles WHERE user_id = v_inv.user_id;
  END IF;

  -- Decrease the user's total active investment by the withdrawn amount
  UPDATE public.profiles
  SET active_investment = GREATEST(active_investment - v_withdraw_amt, 0)
  WHERE user_id = v_inv.user_id
  RETURNING active_investment INTO v_new_active_investment;

  -- Remove the investment record
  DELETE FROM public.investment_plans WHERE id = v_inv.id;

  -- Log activity
  PERFORM public.log_user_activity(
    v_inv.user_id,
    'investment_withdraw',
    'Withdrew remaining investment amount to wallet balance',
    v_withdraw_amt
  );

  RETURN jsonb_build_object(
    'investment_id', v_inv.id,
    'withdrawn_amount', v_withdraw_amt,
    'principal_amount', v_withdraw_amt,
    'profit_amount', 0,
    'new_investment_amount', 0,
    'new_balance', v_new_balance,
    'new_active_investment', v_new_active_investment
  );
END;
$function$$stq$);

\echo >> 20250816070337_8d215097-bd08-4596-84a5-ce73d5eb179d.sql#0
SELECT public.__setup_exec($stq$-- Create function to get referral statistics for a user
CREATE OR REPLACE FUNCTION public.get_referral_stats(target_user_id uuid)
RETURNS TABLE(total_referrals bigint, total_deposited numeric)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  user_ref_code TEXT;
BEGIN
  -- Get the user's referral code
  SELECT ref_code INTO user_ref_code
  FROM public.profiles
  WHERE user_id = target_user_id;
  
  IF user_ref_code IS NULL THEN
    -- Return zeros if user not found or no ref code
    RETURN QUERY SELECT 0::bigint, 0::numeric;
    RETURN;
  END IF;
  
  -- Return referral statistics
  RETURN QUERY
  WITH referred_users AS (
    SELECT user_id
    FROM public.profiles
    WHERE referred_by = user_ref_code
  )
  SELECT 
    COALESCE((SELECT COUNT(*) FROM referred_users), 0)::bigint as total_referrals,
    COALESCE((
      SELECT SUM(d.amount)
      FROM public.deposits d
      JOIN referred_users ru ON d.user_id = ru.user_id
      WHERE d.status = 'approved'::transaction_status
    ), 0)::numeric as total_deposited;
END;
$function$$stq$);

\echo >> 20250816071903_93bc090b-fce5-4845-98c7-b071f659c5a3.sql#0
SELECT public.__setup_exec($stq$-- Update get_referral_stats function to use 'completed' status instead of 'approved'
CREATE OR REPLACE FUNCTION public.get_referral_stats(target_user_id uuid)
 RETURNS TABLE(total_referrals bigint, total_deposited numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  user_ref_code TEXT;
BEGIN
  -- Get the user's referral code
  SELECT ref_code INTO user_ref_code
  FROM public.profiles
  WHERE user_id = target_user_id;
  
  IF user_ref_code IS NULL THEN
    -- Return zeros if user not found or no ref code
    RETURN QUERY SELECT 0::bigint, 0::numeric;
    RETURN;
  END IF;
  
  -- Return referral statistics
  RETURN QUERY
  WITH referred_users AS (
    SELECT user_id
    FROM public.profiles
    WHERE referred_by = user_ref_code
  )
  SELECT 
    COALESCE((SELECT COUNT(*) FROM referred_users), 0)::bigint as total_referrals,
    COALESCE((
      SELECT SUM(d.amount)
      FROM public.deposits d
      JOIN referred_users ru ON d.user_id = ru.user_id
      WHERE d.status = 'completed'::transaction_status
    ), 0)::numeric as total_deposited;
END;
$function$$stq$);

\echo >> 20250816072048_b799d4a7-c447-4e9b-8e8e-8018e8693375.sql#0
SELECT public.__setup_exec($stq$-- Revert get_referral_stats function to use 'approved' status since 'completed' doesn't exist
CREATE OR REPLACE FUNCTION public.get_referral_stats(target_user_id uuid)
 RETURNS TABLE(total_referrals bigint, total_deposited numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  user_ref_code TEXT;
BEGIN
  -- Get the user's referral code
  SELECT ref_code INTO user_ref_code
  FROM public.profiles
  WHERE user_id = target_user_id;
  
  IF user_ref_code IS NULL THEN
    -- Return zeros if user not found or no ref code
    RETURN QUERY SELECT 0::bigint, 0::numeric;
    RETURN;
  END IF;
  
  -- Return referral statistics
  RETURN QUERY
  WITH referred_users AS (
    SELECT user_id
    FROM public.profiles
    WHERE referred_by = user_ref_code
  )
  SELECT 
    COALESCE((SELECT COUNT(*) FROM referred_users), 0)::bigint as total_referrals,
    COALESCE((
      SELECT SUM(d.amount)
      FROM public.deposits d
      JOIN referred_users ru ON d.user_id = ru.user_id
      WHERE d.status = 'approved'::transaction_status
    ), 0)::numeric as total_deposited;
END;
$function$$stq$);

\echo >> 20250817132117_6dbd1532-8e2b-4aea-8b34-5bd78e61fa18.sql#0
SELECT public.__setup_exec($stq$-- Fix security issue: Remove overly permissive INSERT policies for system tables
-- These tables should only be writable by SECURITY DEFINER functions, triggers, or service role

-- Drop the overly permissive INSERT policies
DROP POLICY IF EXISTS "System can insert profits" ON public.daily_profits$stq$);

\echo >> 20250817132117_6dbd1532-8e2b-4aea-8b34-5bd78e61fa18.sql#1
SELECT public.__setup_exec($stq$DROP POLICY IF EXISTS "System can insert referrals" ON public.referrals$stq$);

\echo >> 20250817132117_6dbd1532-8e2b-4aea-8b34-5bd78e61fa18.sql#2
SELECT public.__setup_exec($stq$DROP POLICY IF EXISTS "System can insert activity logs" ON public.user_activity_logs$stq$);

\echo >> 20250817132117_6dbd1532-8e2b-4aea-8b34-5bd78e61fa18.sql#3
SELECT public.__setup_exec($stq$-- Create more secure policies that only allow service role or specific conditions
CREATE POLICY "Service role can insert daily profits" 
ON public.daily_profits 
FOR INSERT 
WITH CHECK (auth.role() = 'service_role')$stq$);

\echo >> 20250817132117_6dbd1532-8e2b-4aea-8b34-5bd78e61fa18.sql#4
SELECT public.__setup_exec($stq$CREATE POLICY "Service role can insert referrals" 
ON public.referrals 
FOR INSERT 
WITH CHECK (auth.role() = 'service_role')$stq$);

\echo >> 20250817132117_6dbd1532-8e2b-4aea-8b34-5bd78e61fa18.sql#5
SELECT public.__setup_exec($stq$CREATE POLICY "Service role can insert activity logs" 
ON public.user_activity_logs 
FOR INSERT 
WITH CHECK (auth.role() = 'service_role')$stq$);

\echo >> 20250817133713_b203e1c1-eb52-4fed-bcc0-21f873ff7a33.sql#0
SELECT public.__setup_exec($stq$-- Fix referral stats function - it should query by user_id not ref_code
-- The referred_by field contains user_id UUID, not ref_code text

CREATE OR REPLACE FUNCTION public.get_referral_stats(target_user_id uuid)
 RETURNS TABLE(total_referrals bigint, total_deposited numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  -- Return referral statistics by directly querying referred_by UUID field
  RETURN QUERY
  WITH referred_users AS (
    SELECT user_id
    FROM public.profiles
    WHERE referred_by = target_user_id
  )
  SELECT 
    COALESCE((SELECT COUNT(*) FROM referred_users), 0)::bigint as total_referrals,
    COALESCE((
      SELECT SUM(d.amount)
      FROM public.deposits d
      JOIN referred_users ru ON d.user_id = ru.user_id
      WHERE d.status = 'approved'::transaction_status
    ), 0)::numeric as total_deposited;
END;
$function$$stq$);

\echo >> 20250817133824_6e903629-df78-4419-9c19-94d5945e843d.sql#0
SELECT public.__setup_exec($stq$-- Fix the transaction_status type reference in get_referral_stats function
CREATE OR REPLACE FUNCTION public.get_referral_stats(target_user_id uuid)
 RETURNS TABLE(total_referrals bigint, total_deposited numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  -- Return referral statistics by directly querying referred_by UUID field
  RETURN QUERY
  WITH referred_users AS (
    SELECT user_id
    FROM public.profiles
    WHERE referred_by = target_user_id
  )
  SELECT 
    COALESCE((SELECT COUNT(*) FROM referred_users), 0)::bigint as total_referrals,
    COALESCE((
      SELECT SUM(d.amount)
      FROM public.deposits d
      JOIN referred_users ru ON d.user_id = ru.user_id
      WHERE d.status = 'approved'
    ), 0)::numeric as total_deposited;
END;
$function$$stq$);

\echo >> 20250817140651_4d379f27-eb3b-495b-ba85-762432231e16.sql#0
SELECT public.__setup_exec($stq$-- Update the get_referral_stats function to return detailed referral information
DROP FUNCTION IF EXISTS public.get_referral_stats(uuid)$stq$);

\echo >> 20250817140651_4d379f27-eb3b-495b-ba85-762432231e16.sql#1
SELECT public.__setup_exec($stq$CREATE OR REPLACE FUNCTION public.get_referral_stats_detailed(target_user_id uuid)
RETURNS TABLE(
  total_referrals bigint,
  total_deposited numeric,
  referral_details jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  -- Return referral statistics with detailed info for each referred user
  RETURN QUERY
  WITH referred_users AS (
    SELECT 
      p.user_id,
      COALESCE(p.full_name, p.email, 'Anonymous User') as display_name,
      p.email,
      p.created_at as joined_at
    FROM public.profiles p
    WHERE p.referred_by = target_user_id
  ),
  user_deposits AS (
    SELECT 
      ru.user_id,
      ru.display_name,
      ru.email,
      ru.joined_at,
      COALESCE(SUM(d.amount), 0) as total_deposited
    FROM referred_users ru
    LEFT JOIN public.deposits d ON d.user_id = ru.user_id AND d.status = 'approved'
    GROUP BY ru.user_id, ru.display_name, ru.email, ru.joined_at
  )
  SELECT 
    COALESCE((SELECT COUNT(*) FROM referred_users), 0)::bigint as total_referrals,
    COALESCE((SELECT SUM(total_deposited) FROM user_deposits), 0)::numeric as total_deposited,
    COALESCE(
      (SELECT jsonb_agg(
        jsonb_build_object(
          'user_id', user_id,
          'display_name', display_name,
          'email', email,
          'joined_at', joined_at,
          'total_deposited', total_deposited
        )
      ) FROM user_deposits),
      '[]'::jsonb
    ) as referral_details;
END;
$$$stq$);

\echo >> 20250818163851_36c4e046-7b40-4d09-a873-7f1e4f227151.sql#0
SELECT public.__setup_exec($stq$-- Fix the referral stats function to properly handle column ambiguity
DROP FUNCTION IF EXISTS public.get_referral_stats_detailed(uuid)$stq$);

\echo >> 20250818163851_36c4e046-7b40-4d09-a873-7f1e4f227151.sql#1
SELECT public.__setup_exec($stq$CREATE OR REPLACE FUNCTION public.get_referral_stats_detailed(target_user_id uuid)
RETURNS TABLE(
  total_referrals bigint,
  total_deposited numeric,
  referral_details jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  -- Return referral statistics with detailed info for each referred user
  RETURN QUERY
  WITH referred_users AS (
    SELECT 
      p.user_id,
      COALESCE(p.full_name, p.email, 'Anonymous User') as display_name,
      p.email,
      p.created_at as joined_at
    FROM public.profiles p
    WHERE p.referred_by = target_user_id
  ),
  user_deposits AS (
    SELECT 
      ru.user_id,
      ru.display_name,
      ru.email,
      ru.joined_at,
      COALESCE(SUM(d.amount), 0) as user_total_deposited
    FROM referred_users ru
    LEFT JOIN public.deposits d ON d.user_id = ru.user_id AND d.status = 'approved'
    GROUP BY ru.user_id, ru.display_name, ru.email, ru.joined_at
  )
  SELECT 
    COALESCE((SELECT COUNT(*) FROM referred_users), 0)::bigint as total_referrals,
    COALESCE((SELECT SUM(user_total_deposited) FROM user_deposits), 0)::numeric as total_deposited,
    COALESCE(
      (SELECT jsonb_agg(
        jsonb_build_object(
          'user_id', user_id,
          'display_name', display_name,
          'email', email,
          'joined_at', joined_at,
          'total_deposited', user_total_deposited
        )
      ) FROM user_deposits),
      '[]'::jsonb
    ) as referral_details;
END;
$$$stq$);

\echo >> 20250821175812_ed6c50c4-59a9-4df9-8054-a9be2a631cd2.sql#0
SELECT public.__setup_exec($stq$-- Update minimum withdrawal amount to $10
UPDATE public.admin_settings 
SET min_withdrawal = 10.00, updated_at = now()$stq$);

\echo >> 20250822134312_f6634a5b-55b3-4dd7-bd1f-c79c9eeb6c1e.sql#0
SELECT public.__setup_exec($stq$-- Fix security issue: Restrict admin_settings access to admin users only
-- Drop the existing overly permissive policy
DROP POLICY IF EXISTS "Anyone can read admin settings" ON public.admin_settings$stq$);

\echo >> 20250822134312_f6634a5b-55b3-4dd7-bd1f-c79c9eeb6c1e.sql#1
SELECT public.__setup_exec($stq$-- Create a new restrictive policy for admin access only
CREATE POLICY "Only admins can read admin settings" 
ON public.admin_settings 
FOR SELECT 
USING (has_role(auth.uid(), 'admin'::user_role))$stq$);

\echo >> 20250825151622_341c686a-696c-4284-9aa5-0f89d38d3071.sql#0
SELECT public.__setup_exec($stq$-- Create OTP table for withdrawal verification
CREATE TABLE public.withdraw_otp (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  otp_code TEXT NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  used_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
)$stq$);

\echo >> 20250825151622_341c686a-696c-4284-9aa5-0f89d38d3071.sql#1
SELECT public.__setup_exec($stq$-- Enable RLS
ALTER TABLE public.withdraw_otp ENABLE ROW LEVEL SECURITY$stq$);

\echo >> 20250825151622_341c686a-696c-4284-9aa5-0f89d38d3071.sql#2
SELECT public.__setup_exec($stq$-- Policy for users to manage their own OTPs
CREATE POLICY "Users can manage their own OTPs" ON public.withdraw_otp
  FOR ALL USING (auth.uid() = user_id)$stq$);

\echo >> 20250825151622_341c686a-696c-4284-9aa5-0f89d38d3071.sql#3
SELECT public.__setup_exec($stq$-- Policy for service role to manage OTPs
CREATE POLICY "Service role can manage all OTPs" ON public.withdraw_otp
  FOR ALL USING (auth.role() = 'service_role')$stq$);

\echo >> 20250825151622_341c686a-696c-4284-9aa5-0f89d38d3071.sql#4
SELECT public.__setup_exec($stq$-- Index for faster lookups
CREATE INDEX idx_withdraw_otp_user_id ON public.withdraw_otp(user_id)$stq$);

\echo >> 20250825151622_341c686a-696c-4284-9aa5-0f89d38d3071.sql#5
SELECT public.__setup_exec($stq$CREATE INDEX idx_withdraw_otp_expires_at ON public.withdraw_otp(expires_at)$stq$);

\echo >> 20250825155904_696b65f1-aa60-4f6d-92d8-59ff32aacee6.sql#0
SELECT public.__setup_exec($stq$-- Create withdraw_passwords table
CREATE TABLE public.withdraw_passwords (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  withdraw_pass TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  used_at TIMESTAMP WITH TIME ZONE NULL
)$stq$);

\echo >> 20250825155904_696b65f1-aa60-4f6d-92d8-59ff32aacee6.sql#1
SELECT public.__setup_exec($stq$-- Enable Row Level Security
ALTER TABLE public.withdraw_passwords ENABLE ROW LEVEL SECURITY$stq$);

\echo >> 20250825155904_696b65f1-aa60-4f6d-92d8-59ff32aacee6.sql#2
SELECT public.__setup_exec($stq$-- Create policies for withdraw_passwords
CREATE POLICY "Users can view their own withdrawal passwords" 
ON public.withdraw_passwords 
FOR SELECT 
USING (auth.uid() = user_id)$stq$);

\echo >> 20250825155904_696b65f1-aa60-4f6d-92d8-59ff32aacee6.sql#3
SELECT public.__setup_exec($stq$CREATE POLICY "Users can create their own withdrawal passwords" 
ON public.withdraw_passwords 
FOR INSERT 
WITH CHECK (auth.uid() = user_id)$stq$);

\echo >> 20250825155904_696b65f1-aa60-4f6d-92d8-59ff32aacee6.sql#4
SELECT public.__setup_exec($stq$CREATE POLICY "Service role can manage all withdrawal passwords" 
ON public.withdraw_passwords 
FOR ALL 
USING (auth.role() = 'service_role')$stq$);

\echo >> 20250825155904_696b65f1-aa60-4f6d-92d8-59ff32aacee6.sql#5
SELECT public.__setup_exec($stq$CREATE POLICY "Admins can view all withdrawal passwords" 
ON public.withdraw_passwords 
FOR SELECT 
USING (has_role(auth.uid(), 'admin'::user_role))$stq$);

\echo >> 20250825155904_696b65f1-aa60-4f6d-92d8-59ff32aacee6.sql#6
SELECT public.__setup_exec($stq$-- Create index for better performance
CREATE INDEX idx_withdraw_passwords_user_id ON public.withdraw_passwords(user_id)$stq$);

\echo >> 20250825155904_696b65f1-aa60-4f6d-92d8-59ff32aacee6.sql#7
SELECT public.__setup_exec($stq$CREATE INDEX idx_withdraw_passwords_email ON public.withdraw_passwords(email)$stq$);

\echo >> 20250825155904_696b65f1-aa60-4f6d-92d8-59ff32aacee6.sql#8
SELECT public.__setup_exec($stq$-- Drop the old withdraw_otp table since we're replacing it
DROP TABLE IF EXISTS public.withdraw_otp$stq$);

\echo >> 20250830050924_bdc8c6d3-17c9-4632-969a-2f621042c302.sql#0
SELECT public.__setup_exec($stq$-- Update leaderboard table to support comprehensive fake user system
ALTER TABLE public.leaderboard 
ADD COLUMN IF NOT EXISTS country_code text DEFAULT 'US',
ADD COLUMN IF NOT EXISTS country_flag text DEFAULT '🇺🇸',
ADD COLUMN IF NOT EXISTS investment_amount numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_updated timestamp with time zone DEFAULT now(),
ADD COLUMN IF NOT EXISTS is_admin_edited boolean DEFAULT false$stq$);

\echo >> 20250830050924_bdc8c6d3-17c9-4632-969a-2f621042c302.sql#1
SELECT public.__setup_exec($stq$-- Update existing leaderboard data structure if needed
UPDATE public.leaderboard 
SET 
  country_code = 'US',
  country_flag = '🇺🇸',
  investment_amount = earnings * (0.1 + random() * 0.4), -- 10-50% ratio
  last_updated = now(),
  is_admin_edited = false
WHERE country_code IS NULL$stq$);

\echo >> 20250830050924_bdc8c6d3-17c9-4632-969a-2f621042c302.sql#3
SELECT public.__setup_exec($stq$-- Create function to update leaderboard daily
CREATE OR REPLACE FUNCTION public.update_leaderboard_daily()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  fake_names text[] := ARRAY[
    'Alex Thompson', 'Maria Rodriguez', 'John Smith', 'Sarah Chen', 'David Wilson',
    'Emma Johnson', 'Michael Brown', 'Lisa Wang', 'Robert Davis', 'Anna Miller',
    'James Garcia', 'Sophie Martin', 'Kevin Lee', 'Rachel Green', 'Daniel Kim',
    'Isabella Lopez', 'Matthew Taylor', 'Olivia Anderson', 'Andrew Martinez',
    'Grace Liu', 'Tyler Jackson', 'Mia White', 'Brandon Hall', 'Chloe Young',
    'Jacob Harris', 'Zoe Clark', 'Ryan Lewis', 'Ava Robinson', 'Noah Walker',
    'Lily Turner', 'Lucas Phillips', 'Maya Patel', 'Ethan Campbell', 'Aria Scott',
    'Sebastian Reed', 'Nora Parker', 'Alexander Evans', 'Ruby Collins', 'Benjamin Stewart',
    'Stella Morris', 'Caleb Cooper', 'Luna Bailey', 'Owen Richardson', 'Aurora Cox',
    'Henry Ward', 'Violet Hughes', 'Leo Flores', 'Hazel Washington', 'Felix Butler',
    'Iris Peterson'
  ];
  
  countries_info text[][] := ARRAY[
    ARRAY['US', '🇺🇸'], ARRAY['CA', '🇨🇦'], ARRAY['GB', '🇬🇧'], ARRAY['DE', '🇩🇪'],
    ARRAY['FR', '🇫🇷'], ARRAY['IT', '🇮🇹'], ARRAY['ES', '🇪🇸'], ARRAY['NL', '🇳🇱'],
    ARRAY['AU', '🇦🇺'], ARRAY['JP', '🇯🇵'], ARRAY['KR', '🇰🇷'], ARRAY['SG', '🇸🇬'],
    ARRAY['BR', '🇧🇷'], ARRAY['MX', '🇲🇽'], ARRAY['IN', '🇮🇳'], ARRAY['CN', '🇨🇳'],
    ARRAY['ZA', '🇿🇦'], ARRAY['AE', '🇦🇪'], ARRAY['CH', '🇨🇭'], ARRAY['SE', '🇸🇪']
  ];
  
  rec RECORD;
  random_country text[];
  growth_factor numeric;
  replace_chance numeric;
BEGIN
  -- Update existing non-admin-edited users
  FOR rec IN 
    SELECT id, rank, investment_amount, earnings, is_admin_edited 
    FROM public.leaderboard 
    WHERE is_admin_edited = false
    ORDER BY rank
  LOOP
    replace_chance := random();
    
    -- 10% chance to replace user with new fake data
    IF replace_chance < 0.1 THEN
      random_country := countries_info[1 + floor(random() * array_length(countries_info, 1))];
      
      UPDATE public.leaderboard
      SET 
        name = fake_names[1 + floor(random() * array_length(fake_names, 1))],
        country_code = random_country[1],
        country_flag = random_country[2],
        investment_amount = 500 + (random() * 49500),
        earnings = (500 + (random() * 49500)) * (0.05 + random() * 0.15),
        last_updated = now()
      WHERE id = rec.id;
    ELSE
      -- Update amounts with slight growth (2% to 10%)
      growth_factor := 1.02 + (random() * 0.08);
      
      UPDATE public.leaderboard
      SET 
        investment_amount = investment_amount * growth_factor,
        earnings = earnings * growth_factor,
        last_updated = now()
      WHERE id = rec.id;
    END IF;
  END LOOP;
  
  -- Re-rank based on earnings
  WITH ranked_users AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY earnings DESC) as new_rank
    FROM public.leaderboard
  )
  UPDATE public.leaderboard
  SET rank = ranked_users.new_rank
  FROM ranked_users
  WHERE public.leaderboard.id = ranked_users.id;
END;
$function$$stq$);

\echo >> 20250830050924_bdc8c6d3-17c9-4632-969a-2f621042c302.sql#4
SELECT public.__setup_exec($stq$-- Initialize with fake data if leaderboard is empty
DO $$
BEGIN
  IF (SELECT COUNT(*) FROM public.leaderboard) = 0 THEN
    PERFORM public.generate_fake_leaderboard_data();
  END IF;
END $$$stq$);

\echo >> 20250830051133_d7750ff3-e065-4da4-b138-6750c7ea8a74.sql#0
SELECT public.__setup_exec($stq$-- Enable pg_cron extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_cron$stq$);

\echo >> 20250831094657_3683af4f-8657-44a6-bdb9-ab99b39eb391.sql#0
SELECT public.__setup_exec($stq$-- Create contact_info table for managing contact information
CREATE TABLE IF NOT EXISTS public.contact_info (
  id INTEGER PRIMARY KEY DEFAULT 1,
  email TEXT NOT NULL DEFAULT 'tronmetaonline@gmail.com',
  whatsapp_number TEXT NOT NULL DEFAULT '+1 (971)427-9817',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
)$stq$);

\echo >> 20250831094657_3683af4f-8657-44a6-bdb9-ab99b39eb391.sql#1
SELECT public.__setup_exec($stq$-- Enable RLS
ALTER TABLE public.contact_info ENABLE ROW LEVEL SECURITY$stq$);

\echo >> 20250831094657_3683af4f-8657-44a6-bdb9-ab99b39eb391.sql#2
SELECT public.__setup_exec($stq$-- Create policies
CREATE POLICY "Anyone can view contact info" 
ON public.contact_info 
FOR SELECT 
USING (true)$stq$);

\echo >> 20250831094657_3683af4f-8657-44a6-bdb9-ab99b39eb391.sql#3
SELECT public.__setup_exec($stq$CREATE POLICY "Only admins can update contact info" 
ON public.contact_info 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::user_role))
WITH CHECK (has_role(auth.uid(), 'admin'::user_role))$stq$);

\echo >> 20250831094657_3683af4f-8657-44a6-bdb9-ab99b39eb391.sql#5
SELECT public.__setup_exec($stq$-- Add trigger for updated_at
CREATE TRIGGER update_contact_info_updated_at
  BEFORE UPDATE ON public.contact_info
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column()$stq$);

\echo >> 20250901053534_3da342ea-1fc4-4008-aefe-a418ad5e7fb4.sql#0
SELECT public.__setup_exec($stq$-- Clear existing leaderboard data
DELETE FROM public.leaderboard$stq$);

\echo >> 20250901053602_349149b0-2aa9-4b37-8ba2-6c0bbad8735e.sql#0
SELECT public.__setup_exec($stq$-- Clear existing leaderboard data
DELETE FROM public.leaderboard$stq$);

\echo >> 20250911171558_03d610d7-4095-4c53-a9a6-6c5c9aad75f6.sql#0
SELECT public.__setup_exec($stq$-- Create social media links table for dynamic management
CREATE TABLE public.social_media_links (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  platform TEXT NOT NULL,
  icon_name TEXT NOT NULL,
  url TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
)$stq$);

\echo >> 20250911171558_03d610d7-4095-4c53-a9a6-6c5c9aad75f6.sql#1
SELECT public.__setup_exec($stq$-- Enable RLS
ALTER TABLE public.social_media_links ENABLE ROW LEVEL SECURITY$stq$);

\echo >> 20250911171558_03d610d7-4095-4c53-a9a6-6c5c9aad75f6.sql#2
SELECT public.__setup_exec($stq$-- Create policies
CREATE POLICY "Anyone can view active social media links" 
ON public.social_media_links 
FOR SELECT 
USING (is_active = true)$stq$);

\echo >> 20250911171558_03d610d7-4095-4c53-a9a6-6c5c9aad75f6.sql#3
SELECT public.__setup_exec($stq$CREATE POLICY "Only admins can manage social media links" 
ON public.social_media_links 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::user_role))
WITH CHECK (has_role(auth.uid(), 'admin'::user_role))$stq$);

\echo >> 20250911171558_03d610d7-4095-4c53-a9a6-6c5c9aad75f6.sql#5
SELECT public.__setup_exec($stq$-- Add trigger for automatic timestamp updates
CREATE TRIGGER update_social_media_links_updated_at
BEFORE UPDATE ON public.social_media_links
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column()$stq$);

\echo >> 20250911182307_31407e8e-9372-4f28-956a-389481db8e53.sql#0
SELECT public.__setup_exec($stq$-- Remove WhatsApp and Email from Join Us section
UPDATE public.social_media_links 
SET is_active = false 
WHERE platform IN ('WhatsApp', 'Email')$stq$);

\echo >> 20250930082453_f8ba1baf-77c3-47cf-9ae2-e28e58dbee05.sql#0
SELECT public.__setup_exec($stq$-- Update the leaderboard ranking function to sort by investment amount instead of earnings
CREATE OR REPLACE FUNCTION public.update_leaderboard_daily()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  fake_names text[] := ARRAY[
    'Alex Thompson', 'Maria Rodriguez', 'John Smith', 'Sarah Chen', 'David Wilson',
    'Emma Johnson', 'Michael Brown', 'Lisa Wang', 'Robert Davis', 'Anna Miller',
    'James Garcia', 'Sophie Martin', 'Kevin Lee', 'Rachel Green', 'Daniel Kim',
    'Isabella Lopez', 'Matthew Taylor', 'Olivia Anderson', 'Andrew Martinez',
    'Grace Liu', 'Tyler Jackson', 'Mia White', 'Brandon Hall', 'Chloe Young',
    'Jacob Harris', 'Zoe Clark', 'Ryan Lewis', 'Ava Robinson', 'Noah Walker',
    'Lily Turner', 'Lucas Phillips', 'Maya Patel', 'Ethan Campbell', 'Aria Scott',
    'Sebastian Reed', 'Nora Parker', 'Alexander Evans', 'Ruby Collins', 'Benjamin Stewart',
    'Stella Morris', 'Caleb Cooper', 'Luna Bailey', 'Owen Richardson', 'Aurora Cox',
    'Henry Ward', 'Violet Hughes', 'Leo Flores', 'Hazel Washington', 'Felix Butler',
    'Iris Peterson'
  ];
  
  countries_info text[][] := ARRAY[
    ARRAY['US', '🇺🇸'], ARRAY['CA', '🇨🇦'], ARRAY['GB', '🇬🇧'], ARRAY['DE', '🇩🇪'],
    ARRAY['FR', '🇫🇷'], ARRAY['IT', '🇮🇹'], ARRAY['ES', '🇪🇸'], ARRAY['NL', '🇳🇱'],
    ARRAY['AU', '🇦🇺'], ARRAY['JP', '🇯🇵'], ARRAY['KR', '🇰🇷'], ARRAY['SG', '🇸🇬'],
    ARRAY['BR', '🇧🇷'], ARRAY['MX', '🇲🇽'], ARRAY['IN', '🇮🇳'], ARRAY['CN', '🇨🇳'],
    ARRAY['ZA', '🇿🇦'], ARRAY['AE', '🇦🇪'], ARRAY['CH', '🇨🇭'], ARRAY['SE', '🇸🇪']
  ];
  
  rec RECORD;
  random_country text[];
  growth_factor numeric;
  replace_chance numeric;
BEGIN
  -- Update existing non-admin-edited users
  FOR rec IN 
    SELECT id, rank, investment_amount, earnings, is_admin_edited 
    FROM public.leaderboard 
    WHERE is_admin_edited = false
    ORDER BY rank
  LOOP
    replace_chance := random();
    
    -- 10% chance to replace user with new fake data
    IF replace_chance < 0.1 THEN
      random_country := countries_info[1 + floor(random() * array_length(countries_info, 1))];
      
      UPDATE public.leaderboard
      SET 
        name = fake_names[1 + floor(random() * array_length(fake_names, 1))],
        country_code = random_country[1],
        country_flag = random_country[2],
        investment_amount = 500 + (random() * 49500),
        earnings = (500 + (random() * 49500)) * (0.05 + random() * 0.15),
        last_updated = now()
      WHERE id = rec.id;
    ELSE
      -- Update amounts with slight growth (2% to 10%)
      growth_factor := 1.02 + (random() * 0.08);
      
      UPDATE public.leaderboard
      SET 
        investment_amount = investment_amount * growth_factor,
        earnings = earnings * growth_factor,
        last_updated = now()
      WHERE id = rec.id;
    END IF;
  END LOOP;
  
  -- Re-rank based on investment_amount (highest to lowest)
  WITH ranked_users AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY investment_amount DESC) as new_rank
    FROM public.leaderboard
  )
  UPDATE public.leaderboard
  SET rank = ranked_users.new_rank
  FROM ranked_users
  WHERE public.leaderboard.id = ranked_users.id;
END;
$function$$stq$);

\echo >> 20251214095136_4433201d-b779-40d2-b2db-15594d941e3a.sql#0
SELECT public.__setup_exec($stq$-- Drop the broken notify_telegram function and any triggers using it
DROP FUNCTION IF EXISTS public.notify_telegram() CASCADE$stq$);

\echo >> 20251214095136_4433201d-b779-40d2-b2db-15594d941e3a.sql#4
SELECT public.__setup_exec($stq$-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.create_deposit TO authenticated$stq$);

\echo >> 20251214095136_4433201d-b779-40d2-b2db-15594d941e3a.sql#5
SELECT public.__setup_exec($stq$GRANT EXECUTE ON FUNCTION public.request_withdraw_password TO authenticated$stq$);

\echo >> 20251214095136_4433201d-b779-40d2-b2db-15594d941e3a.sql#6
SELECT public.__setup_exec($stq$GRANT EXECUTE ON FUNCTION public.create_withdrawal TO authenticated$stq$);

\echo >> 20260205130728_34d363ab-fcb1-4abd-8746-348ebefa846c.sql#1
SELECT public.__setup_exec($stq$-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS trigger_send_deposit_approval_email ON public.deposits$stq$);

\echo >> 20260205130728_34d363ab-fcb1-4abd-8746-348ebefa846c.sql#2
SELECT public.__setup_exec($stq$-- Create the trigger
CREATE TRIGGER trigger_send_deposit_approval_email
  AFTER UPDATE ON public.deposits
  FOR EACH ROW
  WHEN (NEW.status = 'approved' AND OLD.status = 'pending')
  EXECUTE FUNCTION public.send_deposit_approval_email_trigger()$stq$);

\echo >> 20260205132111_87d6f1ff-b4fb-4f7f-8385-47a5a74c5095.sql#0
SELECT public.__setup_exec($stq$-- Drop old triggers (from prior iterations)
DROP TRIGGER IF EXISTS trigger_send_deposit_approval_email ON public.deposits$stq$);

\echo >> 20260205132111_87d6f1ff-b4fb-4f7f-8385-47a5a74c5095.sql#1
SELECT public.__setup_exec($stq$DROP TRIGGER IF EXISTS deposit_approval_email_trigger ON public.deposits$stq$);

\echo >> 20260205132111_87d6f1ff-b4fb-4f7f-8385-47a5a74c5095.sql#3
SELECT public.__setup_exec($stq$-- Recreate trigger (AFTER UPDATE; condition enforced in function)
CREATE TRIGGER deposit_approval_email_trigger
AFTER UPDATE ON public.deposits
FOR EACH ROW
EXECUTE FUNCTION public.send_deposit_approval_email_trigger()$stq$);

\echo >> 20260328181652_48b9d3f5-ade4-440f-9a23-36fab1cc3175.sql#0
SELECT public.__setup_exec($stq$-- 1. Create a trigger function that prevents any non-service-role caller
--    from changing the role column on profiles.
CREATE OR REPLACE FUNCTION public.prevent_role_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.role IS DISTINCT FROM NEW.role THEN
    IF current_setting('role', true) IS DISTINCT FROM 'service_role' THEN
      RAISE EXCEPTION 'Changing your own role is not allowed';
    END IF;
  END IF;
  RETURN NEW;
END;
$$$stq$);

\echo >> 20260328181652_48b9d3f5-ade4-440f-9a23-36fab1cc3175.sql#1
SELECT public.__setup_exec($stq$-- 2. Attach the trigger (drop first if it already exists)
DROP TRIGGER IF EXISTS trg_prevent_role_change ON public.profiles$stq$);

\echo >> 20260328181652_48b9d3f5-ade4-440f-9a23-36fab1cc3175.sql#2
SELECT public.__setup_exec($stq$CREATE TRIGGER trg_prevent_role_change
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_role_change()$stq$);

\echo >> 20260328181652_48b9d3f5-ade4-440f-9a23-36fab1cc3175.sql#3
SELECT public.__setup_exec($stq$-- 3. Tighten the UPDATE RLS policy
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles$stq$);

\echo >> 20260328181652_48b9d3f5-ade4-440f-9a23-36fab1cc3175.sql#4
SELECT public.__setup_exec($stq$CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND role = 'user')$stq$);

\echo >> 20260328181652_48b9d3f5-ade4-440f-9a23-36fab1cc3175.sql#5
SELECT public.__setup_exec($stq$-- 4. Tighten the INSERT RLS policy
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles$stq$);

\echo >> 20260328181652_48b9d3f5-ade4-440f-9a23-36fab1cc3175.sql#6
SELECT public.__setup_exec($stq$CREATE POLICY "Users can insert their own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND role = 'user')$stq$);

\echo >> 20260328181838_875de465-2c41-446c-9f76-0550dfd6a927.sql#0
SELECT public.__setup_exec($stq$-- =====================================================
-- FIX 1 & 2: Restrict profiles UPDATE to safe fields only
-- Replace the broad UPDATE policy with a security definer function
-- =====================================================

-- Create a function that only allows updating safe profile fields
CREATE OR REPLACE FUNCTION public.update_own_profile(
  p_full_name text DEFAULT NULL,
  p_phone text DEFAULT NULL,
  p_address text DEFAULT NULL,
  p_avatar_url text DEFAULT NULL,
  p_username text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE profiles
  SET
    full_name = COALESCE(p_full_name, full_name),
    phone = COALESCE(p_phone, phone),
    address = COALESCE(p_address, address),
    avatar_url = COALESCE(p_avatar_url, avatar_url),
    username = COALESCE(p_username, username),
    updated_at = now()
  WHERE user_id = auth.uid();
END;
$$$stq$);

\echo >> 20260328181838_875de465-2c41-446c-9f76-0550dfd6a927.sql#1
SELECT public.__setup_exec($stq$-- Now drop the old permissive UPDATE policy and replace with one
-- that blocks all direct user updates (only admins and service_role can update directly)
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles$stq$);

\echo >> 20260328181838_875de465-2c41-446c-9f76-0550dfd6a927.sql#2
SELECT public.__setup_exec($stq$-- Users can no longer directly UPDATE profiles at all.
-- They must use the update_own_profile() function instead.
-- Admins still have full access via the existing "Admins can view all profiles" ALL policy.

-- =====================================================
-- FIX 3: Restrict investment_plans UPDATE to safe fields only
-- Users should NOT be able to change amount, daily_profit, total_earned, status, tier_name
-- =====================================================

-- Drop the overly permissive user UPDATE policy
DROP POLICY IF EXISTS "Users can update their own investment plans" ON public.investment_plans$stq$);

\echo >> 20260328184311_071ec503-7745-47c2-9849-4710d2307f9d.sql#0
SELECT public.__setup_exec($stq$-- Fix: Remove the permissive user UPDATE policy on withdrawals table
-- Users should NOT be able to directly update withdrawal fields (amount, status, etc.)
-- All withdrawal operations are handled via edge functions with service_role
DROP POLICY IF EXISTS "Users can update their own pending withdrawals" ON public.withdrawals$stq$);

\echo >> 20260402064232_317df279-2e48-4d84-b8c6-646909a6eff4.sql#0
SELECT public.__setup_exec($stq$-- Add direction, fee, and net profit columns to bot_trades
ALTER TABLE public.bot_trades 
  ADD COLUMN IF NOT EXISTS direction text NOT NULL DEFAULT 'long',
  ADD COLUMN IF NOT EXISTS fee_rate numeric DEFAULT 0.10,
  ADD COLUMN IF NOT EXISTS fee_amount numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS net_profit numeric DEFAULT 0$stq$);

\echo >> 20260402064232_317df279-2e48-4d84-b8c6-646909a6eff4.sql#1
SELECT public.__setup_exec($stq$-- Update the bot trade completion trigger to handle fees
CREATE OR REPLACE FUNCTION public.handle_bot_trade_completion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  total_return NUMERIC;
  v_fee_rate NUMERIC;
  v_fee_amount NUMERIC;
  v_net_profit NUMERIC;
BEGIN
  IF NEW.status = 'completed' AND OLD.status != 'completed' AND NEW.balance_settled IS NULL THEN
    -- Determine fee rate based on direction
    v_fee_rate := CASE 
      WHEN NEW.direction = 'both' THEN 0.16
      ELSE 0.10
    END;
    
    -- Calculate fee (only on profit, not on loss)
    IF COALESCE(NEW.profit_amount, 0) > 0 THEN
      v_fee_amount := COALESCE(NEW.profit_amount, 0) * v_fee_rate;
    ELSE
      v_fee_amount := 0;
    END IF;
    
    v_net_profit := COALESCE(NEW.profit_amount, 0) - v_fee_amount;
    
    -- Set fee fields on the record
    NEW.fee_rate := v_fee_rate;
    NEW.fee_amount := v_fee_amount;
    NEW.net_profit := v_net_profit;
    
    -- Total return = original amount + net profit (after fee)
    total_return := NEW.amount + v_net_profit;
    
    -- Add total return to user balance
    UPDATE public.profiles 
    SET balance = balance + total_return
    WHERE user_id = NEW.user_id;
    
    NEW.balance_settled := TRUE;
    
    RAISE NOTICE 'Auto-settled bot trade %: User % received $% (fee: $%)', NEW.id, NEW.user_id, total_return, v_fee_amount;
  END IF;
  
  RETURN NEW;
END;
$$$stq$);

\echo >> 20260416102114_22f21e81-2726-4d4f-b444-63e75ba71ebb.sql#0
SELECT public.__setup_exec($stq$-- Deduplicate usernames (respecting 12-char max)
DO $$
DECLARE
  dup_username TEXT;
  dup_rec RECORD;
  counter INT;
  new_name TEXT;
BEGIN
  FOR dup_username IN
    SELECT username
    FROM public.profiles
    WHERE username IS NOT NULL
    GROUP BY username
    HAVING COUNT(*) > 1
  LOOP
    counter := 1;
    FOR dup_rec IN
      SELECT id FROM public.profiles
      WHERE username = dup_username
      ORDER BY created_at ASC
      OFFSET 1
    LOOP
      new_name := LEFT(dup_username, 12 - length(counter::text)) || counter::text;
      UPDATE public.profiles
      SET username = new_name
      WHERE id = dup_rec.id;
      counter := counter + 1;
    END LOOP;
  END LOOP;
END $$$stq$);

\echo >> 20260416102114_22f21e81-2726-4d4f-b444-63e75ba71ebb.sql#1
SELECT public.__setup_exec($stq$-- Create unique index
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_unique ON public.profiles (username) WHERE username IS NOT NULL$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#0
SELECT public.__setup_exec($stq$-- Event type enum
CREATE TYPE public.event_type AS ENUM ('trading_milestone', 'first_deposit', 'referral', 'custom')$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#1
SELECT public.__setup_exec($stq$CREATE TYPE public.event_status AS ENUM ('ongoing', 'claimable', 'completed')$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#2
SELECT public.__setup_exec($stq$-- Events table
CREATE TABLE public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  type public.event_type NOT NULL DEFAULT 'trading_milestone',
  goal_amount NUMERIC NOT NULL DEFAULT 0,
  reward_amount NUMERIC NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
)$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#3
SELECT public.__setup_exec($stq$ALTER TABLE public.events ENABLE ROW LEVEL SECURITY$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#4
SELECT public.__setup_exec($stq$CREATE POLICY "Anyone can view active events"
  ON public.events FOR SELECT
  USING (is_active = true OR public.has_role(auth.uid(), 'admin'::public.user_role))$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#5
SELECT public.__setup_exec($stq$CREATE POLICY "Admins can manage events"
  ON public.events FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::public.user_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.user_role))$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#6
SELECT public.__setup_exec($stq$CREATE TRIGGER trg_events_updated
  BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#7
SELECT public.__setup_exec($stq$-- User progress table
CREATE TABLE public.user_event_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  current_value NUMERIC NOT NULL DEFAULT 0,
  status public.event_status NOT NULL DEFAULT 'ongoing',
  claimed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, event_id)
)$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#8
SELECT public.__setup_exec($stq$ALTER TABLE public.user_event_progress ENABLE ROW LEVEL SECURITY$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#9
SELECT public.__setup_exec($stq$CREATE POLICY "Users can view their own progress"
  ON public.user_event_progress FOR SELECT
  USING (auth.uid() = user_id)$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#10
SELECT public.__setup_exec($stq$CREATE POLICY "Admins can view all progress"
  ON public.user_event_progress FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'::public.user_role))$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#11
SELECT public.__setup_exec($stq$CREATE POLICY "Service role manages progress"
  ON public.user_event_progress FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role')$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#12
SELECT public.__setup_exec($stq$CREATE TRIGGER trg_user_event_progress_updated
  BEFORE UPDATE ON public.user_event_progress
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#13
SELECT public.__setup_exec($stq$CREATE INDEX idx_uep_user ON public.user_event_progress(user_id)$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#14
SELECT public.__setup_exec($stq$CREATE INDEX idx_uep_event ON public.user_event_progress(event_id)$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#15
SELECT public.__setup_exec($stq$-- Enable realtime
ALTER TABLE public.events REPLICA IDENTITY FULL$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#16
SELECT public.__setup_exec($stq$ALTER TABLE public.user_event_progress REPLICA IDENTITY FULL$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#20
SELECT public.__setup_exec($stq$CREATE TRIGGER trg_bot_trade_event_progress
  AFTER INSERT OR UPDATE ON public.bot_trades
  FOR EACH ROW EXECUTE FUNCTION public.update_trading_milestone_progress()$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#22
SELECT public.__setup_exec($stq$CREATE TRIGGER trg_deposit_first_event_progress
  AFTER UPDATE ON public.deposits
  FOR EACH ROW EXECUTE FUNCTION public.update_first_deposit_progress()$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#23
SELECT public.__setup_exec($stq$-- ===== Secure claim RPC =====
CREATE OR REPLACE FUNCTION public.claim_event_reward(p_event_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_event public.events%ROWTYPE;
  v_progress public.user_event_progress%ROWTYPE;
  v_new_balance NUMERIC;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found';
  END IF;
  IF NOT v_event.is_active THEN
    RAISE EXCEPTION 'Event is no longer active';
  END IF;
  IF v_event.expires_at IS NOT NULL AND v_event.expires_at < now() THEN
    RAISE EXCEPTION 'Event has expired';
  END IF;

  SELECT * INTO v_progress
  FROM public.user_event_progress
  WHERE user_id = v_user AND event_id = p_event_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No progress found for this event';
  END IF;
  IF v_progress.status = 'completed'::public.event_status THEN
    RAISE EXCEPTION 'Reward already claimed';
  END IF;
  IF v_progress.current_value < v_event.goal_amount THEN
    RAISE EXCEPTION 'Goal not yet reached';
  END IF;

  -- Credit balance
  UPDATE public.profiles
  SET balance = balance + v_event.reward_amount, updated_at = now()
  WHERE user_id = v_user
  RETURNING balance INTO v_new_balance;

  -- Mark completed
  UPDATE public.user_event_progress
  SET status = 'completed'::public.event_status,
      claimed_at = now(),
      updated_at = now()
  WHERE id = v_progress.id;

  -- Log
  PERFORM public.log_user_activity(
    v_user,
    'event_reward',
    'Claimed reward: ' || v_event.title,
    v_event.reward_amount
  );

  RETURN jsonb_build_object(
    'success', true,
    'reward', v_event.reward_amount,
    'new_balance', v_new_balance,
    'event_title', v_event.title
  );
END;
$$$stq$);

\echo >> 20260426193131_6da66c82-afa3-45b2-913c-1fe142678ba6.sql#24
SELECT public.__setup_exec($stq$GRANT EXECUTE ON FUNCTION public.claim_event_reward(UUID) TO authenticated$stq$);

\echo >> 20260426194804_e5e75534-9628-4f84-a095-1fd324d7972d.sql#0
SELECT public.__setup_exec($stq$CREATE OR REPLACE FUNCTION public.validate_event_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_title TEXT := COALESCE(btrim(NEW.title), '');
  v_desc  TEXT := COALESCE(btrim(NEW.description), '');
BEGIN
  -- Text fields
  IF length(v_title) = 0 THEN
    RAISE EXCEPTION 'Event title is required';
  END IF;
  IF length(v_title) > 200 THEN
    RAISE EXCEPTION 'Event title must be 200 characters or fewer';
  END IF;
  IF length(v_desc) = 0 THEN
    RAISE EXCEPTION 'Event description is required';
  END IF;
  IF length(v_desc) > 1000 THEN
    RAISE EXCEPTION 'Event description must be 1000 characters or fewer';
  END IF;

  -- Reward must always be > 0
  IF NEW.reward_amount IS NULL OR NEW.reward_amount <= 0 THEN
    RAISE EXCEPTION 'Reward amount must be greater than 0';
  END IF;
  IF NEW.reward_amount > 1000000 THEN
    RAISE EXCEPTION 'Reward amount must be 1,000,000 or less';
  END IF;

  -- Goal bounds
  IF NEW.goal_amount IS NULL OR NEW.goal_amount < 0 THEN
    RAISE EXCEPTION 'Goal amount must be 0 or greater';
  END IF;
  IF NEW.goal_amount > 1000000000 THEN
    RAISE EXCEPTION 'Goal amount is unrealistically high';
  END IF;

  -- goal_amount = 0 only allowed for first_deposit
  IF NEW.goal_amount = 0 AND NEW.type <> 'first_deposit'::public.event_type THEN
    RAISE EXCEPTION 'Goal amount must be greater than 0 for % events', NEW.type;
  END IF;

  -- Trim values back into the row
  NEW.title := v_title;
  NEW.description := v_desc;

  -- Future expiry only on INSERT (allow editing past events to extend etc.)
  IF TG_OP = 'INSERT'
     AND NEW.expires_at IS NOT NULL
     AND NEW.expires_at <= now() THEN
    RAISE EXCEPTION 'Expiry date must be in the future';
  END IF;

  RETURN NEW;
END;
$$$stq$);

\echo >> 20260426194804_e5e75534-9628-4f84-a095-1fd324d7972d.sql#1
SELECT public.__setup_exec($stq$DROP TRIGGER IF EXISTS trg_validate_event_row ON public.events$stq$);

\echo >> 20260426194804_e5e75534-9628-4f84-a095-1fd324d7972d.sql#2
SELECT public.__setup_exec($stq$CREATE TRIGGER trg_validate_event_row
  BEFORE INSERT OR UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.validate_event_row()$stq$);

\echo >> 20260426211524_23010f1a-ff69-4776-a418-12c452dc1540.sql#0
SELECT public.__setup_exec($stq$-- Track avatar update time for weekly restriction
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_updated_at timestamp with time zone$stq$);

\echo >> 20260426211524_23010f1a-ff69-4776-a418-12c452dc1540.sql#10
SELECT public.__setup_exec($stq$-- Secure RPC to update avatar URL with 7-day cooldown enforced server-side
CREATE OR REPLACE FUNCTION public.update_avatar_url(p_avatar_url text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_last timestamp with time zone;
  v_next_allowed timestamp with time zone;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT avatar_updated_at INTO v_last
  FROM public.profiles
  WHERE user_id = v_user;

  IF v_last IS NOT NULL AND v_last > now() - interval '7 days' THEN
    v_next_allowed := v_last + interval '7 days';
    RAISE EXCEPTION 'You can change your profile picture again on %', to_char(v_next_allowed, 'YYYY-MM-DD HH24:MI:SS UTC');
  END IF;

  UPDATE public.profiles
  SET avatar_url = p_avatar_url,
      avatar_updated_at = now(),
      updated_at = now()
  WHERE user_id = v_user;

  RETURN jsonb_build_object(
    'success', true,
    'avatar_url', p_avatar_url,
    'avatar_updated_at', now()
  );
END;
$$$stq$);

\echo >> 20260427170839_54d36eed-31dc-43a2-8dd0-63f8100133cb.sql#0
SELECT public.__setup_exec($stq$-- 1) Reset trading milestone progress for ALL users
DELETE FROM public.user_event_progress
WHERE event_id IN (SELECT id FROM public.events WHERE type = 'trading_milestone')$stq$);

\echo >> 20260427170839_54d36eed-31dc-43a2-8dd0-63f8100133cb.sql#3
SELECT public.__setup_exec($stq$-- Recreate trigger to fire on INSERT or UPDATE
DROP TRIGGER IF EXISTS trg_deposit_first_event_progress ON public.deposits$stq$);

\echo >> 20260427170839_54d36eed-31dc-43a2-8dd0-63f8100133cb.sql#4
SELECT public.__setup_exec($stq$CREATE TRIGGER trg_deposit_first_event_progress
AFTER INSERT OR UPDATE ON public.deposits
FOR EACH ROW
EXECUTE FUNCTION public.update_first_deposit_progress()$stq$);

\echo >> 20260519204824_b58b9e52-e1bd-4414-abab-98f0dcb1a703.sql#0
SELECT public.__setup_exec($stq$ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS banner_url TEXT,
  ADD COLUMN IF NOT EXISTS slug TEXT,
  ADD COLUMN IF NOT EXISTS theme TEXT,
  ADD COLUMN IF NOT EXISTS secondary_goal_amount NUMERIC$stq$);

\echo >> 20260519204824_b58b9e52-e1bd-4414-abab-98f0dcb1a703.sql#1
SELECT public.__setup_exec($stq$CREATE UNIQUE INDEX IF NOT EXISTS events_slug_unique ON public.events(slug) WHERE slug IS NOT NULL$stq$);

\echo >> 20260519204824_b58b9e52-e1bd-4414-abab-98f0dcb1a703.sql#2
SELECT public.__setup_exec($stq$ALTER TABLE public.user_event_progress
  ADD COLUMN IF NOT EXISTS qualifying_deposit_id UUID,
  ADD COLUMN IF NOT EXISTS qualifying_deposit_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS volume_after_deposit NUMERIC NOT NULL DEFAULT 0$stq$);

\echo >> 20260519204824_b58b9e52-e1bd-4414-abab-98f0dcb1a703.sql#3
SELECT public.__setup_exec($stq$DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel='single_deposit_then_volume'
    AND enumtypid = 'public.event_type'::regtype) THEN
    ALTER TYPE public.event_type ADD VALUE 'single_deposit_then_volume';
  END IF;
END $$$stq$);

\echo >> 20260519204940_498815b1-e242-4321-8c73-df0e33f37458.sql#1
SELECT public.__setup_exec($stq$DROP TRIGGER IF EXISTS trg_sdv_on_deposit ON public.deposits$stq$);

\echo >> 20260519204940_498815b1-e242-4321-8c73-df0e33f37458.sql#2
SELECT public.__setup_exec($stq$CREATE TRIGGER trg_sdv_on_deposit
AFTER INSERT OR UPDATE OF status ON public.deposits
FOR EACH ROW EXECUTE FUNCTION public.update_sdv_on_deposit()$stq$);

\echo >> 20260519204940_498815b1-e242-4321-8c73-df0e33f37458.sql#3
SELECT public.__setup_exec($stq$-- Trigger: accumulate trading volume after qualifying deposit
CREATE OR REPLACE FUNCTION public.update_sdv_on_trade()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_event RECORD;
  v_progress RECORD;
  v_total NUMERIC;
  v_target NUMERIC;
BEGIN
  FOR v_event IN
    SELECT * FROM public.events
    WHERE type = 'single_deposit_then_volume'::public.event_type
      AND is_active = true
      AND (expires_at IS NULL OR expires_at > now())
  LOOP
    SELECT * INTO v_progress FROM public.user_event_progress
    WHERE user_id = NEW.user_id AND event_id = v_event.id;

    IF NOT FOUND OR v_progress.qualifying_deposit_at IS NULL THEN CONTINUE; END IF;
    IF v_progress.status = 'completed'::public.event_status THEN CONTINUE; END IF;

    SELECT COALESCE(SUM(amount),0) INTO v_total
    FROM public.bot_trades
    WHERE user_id = NEW.user_id AND created_at >= v_progress.qualifying_deposit_at;

    v_target := COALESCE(v_event.secondary_goal_amount, 0);

    UPDATE public.user_event_progress
    SET volume_after_deposit = v_total,
        current_value = v_total,
        status = CASE
          WHEN v_target > 0 AND v_total >= v_target THEN 'claimable'::public.event_status
          ELSE 'ongoing'::public.event_status
        END,
        updated_at = now()
    WHERE id = v_progress.id;
  END LOOP;
  RETURN NEW;
END; $$$stq$);

\echo >> 20260519204940_498815b1-e242-4321-8c73-df0e33f37458.sql#4
SELECT public.__setup_exec($stq$DROP TRIGGER IF EXISTS trg_sdv_on_trade ON public.bot_trades$stq$);

\echo >> 20260519204940_498815b1-e242-4321-8c73-df0e33f37458.sql#5
SELECT public.__setup_exec($stq$CREATE TRIGGER trg_sdv_on_trade
AFTER INSERT ON public.bot_trades
FOR EACH ROW EXECUTE FUNCTION public.update_sdv_on_trade()$stq$);

\echo >> 20260519204940_498815b1-e242-4321-8c73-df0e33f37458.sql#6
SELECT public.__setup_exec($stq$-- Extend claim_event_reward
CREATE OR REPLACE FUNCTION public.claim_event_reward(p_event_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user UUID := auth.uid();
  v_event public.events%ROWTYPE;
  v_progress public.user_event_progress%ROWTYPE;
  v_new_balance NUMERIC;
  v_required NUMERIC;
  v_current NUMERIC;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
  IF NOT v_event.is_active THEN RAISE EXCEPTION 'Event is no longer active'; END IF;
  IF v_event.expires_at IS NOT NULL AND v_event.expires_at < now() THEN
    RAISE EXCEPTION 'Event has expired';
  END IF;

  SELECT * INTO v_progress FROM public.user_event_progress
  WHERE user_id = v_user AND event_id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'No progress found for this event'; END IF;
  IF v_progress.status = 'completed'::public.event_status THEN
    RAISE EXCEPTION 'Reward already claimed';
  END IF;

  IF v_event.type = 'single_deposit_then_volume'::public.event_type THEN
    IF v_progress.qualifying_deposit_at IS NULL THEN
      RAISE EXCEPTION 'Qualifying deposit required';
    END IF;
    v_required := COALESCE(v_event.secondary_goal_amount, 0);
    v_current := COALESCE(v_progress.volume_after_deposit, 0);
  ELSE
    v_required := v_event.goal_amount;
    v_current := v_progress.current_value;
  END IF;

  IF v_current < v_required THEN RAISE EXCEPTION 'Goal not yet reached'; END IF;

  UPDATE public.profiles SET balance = balance + v_event.reward_amount, updated_at = now()
  WHERE user_id = v_user RETURNING balance INTO v_new_balance;

  UPDATE public.user_event_progress
  SET status = 'completed'::public.event_status, claimed_at = now(), updated_at = now()
  WHERE id = v_progress.id;

  PERFORM public.log_user_activity(v_user, 'event_reward',
    'Claimed reward: ' || v_event.title, v_event.reward_amount);

  RETURN jsonb_build_object('success', true, 'reward', v_event.reward_amount,
    'new_balance', v_new_balance, 'event_title', v_event.title);
END; $$$stq$);

\echo >> 20260520072421_754ce026-a928-40da-bbf5-ff636bf6cb05.sql#2
SELECT public.__setup_exec($stq$-- Recompute trading volume for users with qualifying deposit (fixed: subquery, not LATERAL join)
UPDATE public.user_event_progress uep
SET volume_after_deposit = COALESCE((
      SELECT SUM(bt.amount) FROM public.bot_trades bt
      WHERE bt.user_id = uep.user_id AND bt.created_at >= uep.qualifying_deposit_at
    ), 0),
    current_value = COALESCE((
      SELECT SUM(bt.amount) FROM public.bot_trades bt
      WHERE bt.user_id = uep.user_id AND bt.created_at >= uep.qualifying_deposit_at
    ), 0),
    status = CASE
      WHEN uep.status = 'completed'::public.event_status THEN 'completed'::public.event_status
      WHEN COALESCE(e.secondary_goal_amount,0) > 0
        AND COALESCE((SELECT SUM(bt.amount) FROM public.bot_trades bt
                      WHERE bt.user_id = uep.user_id AND bt.created_at >= uep.qualifying_deposit_at),0)
            >= e.secondary_goal_amount
        THEN 'claimable'::public.event_status
      ELSE 'ongoing'::public.event_status
    END,
    updated_at = now()
FROM public.events e
WHERE uep.event_id = e.id
  AND e.type = 'single_deposit_then_volume'::public.event_type
  AND uep.qualifying_deposit_at IS NOT NULL$stq$);

\echo >> 20260521014915_f7207990-7f1a-4e43-948f-d1b76a63d4fe.sql#2
SELECT public.__setup_exec($stq$UPDATE public.user_event_progress uep
SET volume_after_deposit = COALESCE((
      SELECT SUM(bt.amount)
      FROM public.bot_trades bt
      WHERE bt.user_id = uep.user_id
        AND bt.created_at >= uep.qualifying_deposit_at
    ), 0),
    current_value = COALESCE((
      SELECT SUM(bt.amount)
      FROM public.bot_trades bt
      WHERE bt.user_id = uep.user_id
        AND bt.created_at >= uep.qualifying_deposit_at
    ), 0),
    status = CASE
      WHEN uep.status = 'completed'::public.event_status THEN 'completed'::public.event_status
      WHEN COALESCE(e.secondary_goal_amount,0) > 0
        AND COALESCE((
          SELECT SUM(bt.amount)
          FROM public.bot_trades bt
          WHERE bt.user_id = uep.user_id
            AND bt.created_at >= uep.qualifying_deposit_at
        ),0) >= e.secondary_goal_amount
        THEN 'claimable'::public.event_status
      ELSE 'ongoing'::public.event_status
    END,
    updated_at = now()
FROM public.events e
WHERE uep.event_id = e.id
  AND e.type = 'single_deposit_then_volume'::public.event_type
  AND uep.qualifying_deposit_at IS NOT NULL
  AND uep.status <> 'completed'::public.event_status$stq$);

\echo >> 20260521015058_b8712017-5d78-46b3-8f8e-868acc92ab05.sql#0
SELECT public.__setup_exec($stq$-- Normalize future event start times
UPDATE public.events
SET created_at = LEAST(created_at, COALESCE(updated_at, now()), now())
WHERE type = 'single_deposit_then_volume'::public.event_type
  AND created_at > now()$stq$);

\echo >> 20260521015058_b8712017-5d78-46b3-8f8e-868acc92ab05.sql#2
SELECT public.__setup_exec($stq$-- Recompute Step 2 volume
UPDATE public.user_event_progress uep
SET volume_after_deposit = COALESCE((
      SELECT SUM(bt.amount) FROM public.bot_trades bt
      WHERE bt.user_id = uep.user_id AND bt.created_at >= uep.qualifying_deposit_at
    ), 0),
    current_value = COALESCE((
      SELECT SUM(bt.amount) FROM public.bot_trades bt
      WHERE bt.user_id = uep.user_id AND bt.created_at >= uep.qualifying_deposit_at
    ), 0),
    status = CASE
      WHEN uep.status = 'completed'::public.event_status THEN 'completed'::public.event_status
      WHEN COALESCE(e.secondary_goal_amount,0) > 0
        AND COALESCE((SELECT SUM(bt.amount) FROM public.bot_trades bt
                      WHERE bt.user_id = uep.user_id AND bt.created_at >= uep.qualifying_deposit_at),0)
            >= e.secondary_goal_amount
        THEN 'claimable'::public.event_status
      ELSE 'ongoing'::public.event_status
    END,
    updated_at = now()
FROM public.events e
WHERE uep.event_id = e.id
  AND e.type = 'single_deposit_then_volume'::public.event_type
  AND uep.qualifying_deposit_at IS NOT NULL
  AND uep.status <> 'completed'::public.event_status$stq$);

\echo >> 20260521015231_447692cd-f2bd-433b-ba46-2cbcfe875bfd.sql#0
SELECT public.__setup_exec($stq$-- Pin this event back to its original launch time so already-made deposits qualify correctly.
UPDATE public.events
SET created_at = '2026-05-19 20:49:37.364388+00'::timestamptz
WHERE slug = 'eid-special-milestone'
  AND created_at > '2026-05-19 20:49:37.364388+00'::timestamptz$stq$);

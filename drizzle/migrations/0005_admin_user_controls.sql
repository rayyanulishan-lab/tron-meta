ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_banned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ban_reason text,
  ADD COLUMN IF NOT EXISTS banned_until timestamptz,
  ADD COLUMN IF NOT EXISTS withdrawals_locked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS trading_locked boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.profiles.is_banned IS 'Set by admin control panel. When true the account is suspended.';
COMMENT ON COLUMN public.profiles.banned_until IS 'NULL with is_banned = true means a permanent suspension.';

CREATE OR REPLACE FUNCTION public.account_restrictions(_user_id uuid)
RETURNS TABLE(banned boolean, withdrawals_locked boolean, trading_locked boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    (p.is_banned AND (p.banned_until IS NULL OR p.banned_until > now())) AS banned,
    p.withdrawals_locked,
    p.trading_locked
  FROM public.profiles p
  WHERE p.user_id = _user_id
$$;

GRANT EXECUTE ON FUNCTION public.account_restrictions(uuid) TO authenticated, service_role;
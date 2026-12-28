/*
# Align admin_wallet and binance_direct_options with the admin UI

1. Summary
   - The Control Panel "Payment Methods" editor writes a different column set
     than the original migration created, so saving a payment method failed
     with "column admin_wallet.method does not exist" (and Binance Direct
     edits failed on "active"/"amount"/"link_url" the same way).
   - Instead of dropping existing columns (which would destroy data), this
     migration adds the columns the UI writes and backfills them from the
     old columns so nothing is lost.

2. Modified Tables
   - `admin_wallet`
     - ADD `method text` (network/method label the UI edits, e.g. "TRC20").
       NOT NULL only via a default so existing rows stay valid.
       Backfilled from `network` where `method` is null/empty.
     - ADD `updated_at` trigger already exists globally; re-attach here.
   - `binance_direct_options`
     - ADD `amount numeric NOT NULL DEFAULT 0` (preset amount).
     - ADD `currency text NOT NULL DEFAULT 'USDT'`.
     - ADD `link_url text NOT NULL DEFAULT ''` (redirect link).
     - ADD `active boolean NOT NULL DEFAULT true` (UI-facing flag; kept in
       sync with the legacy `is_active` column).
     - ADD `sort_order integer NOT NULL DEFAULT 0`.
     - Existing legacy rows (label/win_probability) are backfilled: label is
       copied into link_url only if the label looks like a URL, otherwise a
       placeholder is used so the NOT NULL default holds. Legacy rows are NOT
       deleted - admins can delete them from the panel.

3. Data Backfill
   - `admin_wallet.method` <- `network`.
   - `binance_direct_options`: legacy rows get amount 0 / currency USDT /
     link_url from label (if URL-like) / active from is_active / sort_order
     sequential by created_at.

4. Security
   - No policy changes. Column grants for anon/authenticated were already
     table-wide; service_role keeps full access.

5. Notes
   - Fully idempotent: safe to re-run (IF NOT EXISTS / DO-block guards).
*/

-- ---------- admin_wallet: add `method` ----------
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'admin_wallet' AND column_name = 'method'
  ) THEN
    ALTER TABLE public.admin_wallet ADD COLUMN method text;
  END IF;
END $$;

UPDATE public.admin_wallet
SET method = COALESCE(NULLIF(method, ''), network, currency, '')
WHERE COALESCE(method, '') = '';

ALTER TABLE public.admin_wallet ALTER COLUMN method SET DEFAULT '';

-- ---------- binance_direct_options: add UI columns ----------
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'binance_direct_options' AND column_name = 'amount'
  ) THEN
    ALTER TABLE public.binance_direct_options ADD COLUMN amount numeric NOT NULL DEFAULT 0;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'binance_direct_options' AND column_name = 'currency'
  ) THEN
    ALTER TABLE public.binance_direct_options ADD COLUMN currency text NOT NULL DEFAULT 'USDT';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'binance_direct_options' AND column_name = 'link_url'
  ) THEN
    ALTER TABLE public.binance_direct_options ADD COLUMN link_url text NOT NULL DEFAULT '';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'binance_direct_options' AND column_name = 'active'
  ) THEN
    ALTER TABLE public.binance_direct_options ADD COLUMN active boolean NOT NULL DEFAULT true;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'binance_direct_options' AND column_name = 'sort_order'
  ) THEN
    ALTER TABLE public.binance_direct_options ADD COLUMN sort_order integer NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Backfill legacy rows (label/win_probability set) so they show up sensibly.
UPDATE public.binance_direct_options
SET amount   = COALESCE(NULLIF(amount, 0), 0),
    currency = 'USDT',
    link_url = CASE
                 WHEN COALESCE(link_url, '') = '' AND label LIKE 'http%' THEN label
                 ELSE COALESCE(NULLIF(link_url, ''), '')
               END,
    active  = is_active
WHERE COALESCE(amount, 0) = 0 AND label IS NOT NULL;

-- Sequential sort order for rows that still sit at 0.
WITH ordered AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY created_at) AS rn
  FROM public.binance_direct_options
  WHERE sort_order = 0
)
UPDATE public.binance_direct_options b
SET sort_order = o.rn
FROM ordered o
WHERE b.id = o.id;

-- Keep both flags in sync (legacy is_active stays authoritative on writes
-- that don't touch it, e.g. service-side updates).
CREATE OR REPLACE FUNCTION public.sync_binance_direct_active()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.active IS DISTINCT FROM OLD.active THEN
    NEW.is_active := NEW.active;
  ELSE
    NEW.active := OLD.is_active;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_sync_binance_direct_active ON public.binance_direct_options;
CREATE TRIGGER trg_sync_binance_direct_active
BEFORE UPDATE ON public.binance_direct_options
FOR EACH ROW EXECUTE FUNCTION public.sync_binance_direct_active();

-- updated_at maintenance for admin_wallet (part 1 migration may not have attached one).
DROP TRIGGER IF EXISTS trg_admin_wallet_updated_at ON public.admin_wallet;
CREATE TRIGGER trg_admin_wallet_updated_at
BEFORE UPDATE ON public.admin_wallet
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

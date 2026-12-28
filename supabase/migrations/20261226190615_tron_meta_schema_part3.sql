/*
# Add KYC status column to profiles

1. Summary
   - Completes the profiles table: adds the `kyc_status` column the app reads
     to decide whether a user's identity is verified.
2. Modified Tables
   - `profiles`: new `kyc_status` column (public.kyc_status enum, default
     'unverified', not null).
3. Security
   - No policy changes; the column follows the existing profile policies.
4. Notes
   - Idempotent; safe to re-run.
*/

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS kyc_status public.kyc_status NOT NULL DEFAULT 'unverified';

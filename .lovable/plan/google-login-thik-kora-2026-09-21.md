# Google login thik kora

Ekhon "Unsupported provider: missing OAuth secret" ashche — karon site-er Google button purono poddhotite kaj korche, ar Lovable-er nijer Google setup ta on kora nei.

## Ki korbo

1. Lovable-er managed Google sign-in চালু kora — kono client ID ba secret lagbe na, Lovable nijei handle korbe.
2. Login page ar Signup page-er "Continue with Google" button ta Lovable-er official Google flow diye chalano.
3. Google diye login korar por user sorasori dashboard-e jabe ar profile automatic toiri hobe (ager motoi).
4. Preview-te bastobe test kore dekha — button chaap dile Google window ashe ki na, error ase ki na.

Porey apni nijer domain kinle apnar nijer Google client ID/secret diye switch kora jabe — tokhon shudhu setting-e value bosiye dilei hobe, code bodlate hobe na.

## Technical details

- Call `supabase--configure_social_auth` with `providers: ["google"]` (managed credentials).
- Replace `supabase.auth.signInWithOAuth({ provider: "google", ... })` in `src/components/auth/AuthLoginForm.tsx` (line ~66) and `src/components/auth/AuthSignupFlow.tsx` (line ~424) with `lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin })` from `@/integrations/lovable/index`, handling `result.error` and `result.redirected`.
- Keep the existing `bootstrap_profile()` RPC call in `Auth.tsx` so the profile row is created after OAuth return.
- Verify with a headless browser run on `/auth` that the Google flow starts without the 400 validation_failed response.

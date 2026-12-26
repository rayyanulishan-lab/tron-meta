DROP POLICY IF EXISTS "Anyone can view binance direct options" ON public.binance_direct_options;
DROP POLICY IF EXISTS "System can insert referral earnings" ON public.referral_earnings;

DROP POLICY IF EXISTS "Anyone can view contact info" ON public.contact_info;
CREATE POLICY "Signed-in users can view contact info" ON public.contact_info FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Market shaping is public" ON public.market_shaping;
CREATE POLICY "Signed-in users can view market shaping" ON public.market_shaping FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Anyone can view leaderboard" ON public.leaderboard;
CREATE POLICY "Signed-in users can view leaderboard" ON public.leaderboard FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "market feed cache is public" ON public.market_feed_cache;
CREATE POLICY "Signed-in users can view market feed cache" ON public.market_feed_cache FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Anyone can view admin wallet addresses" ON public.admin_wallet;
CREATE POLICY "Signed-in users can view admin wallet addresses" ON public.admin_wallet FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Avatars readable by authenticated" ON storage.objects;
CREATE POLICY "Users read own avatar" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (auth.uid())::text);
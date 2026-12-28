/*
# Storage buckets for avatars and KYC documents

1. Summary
   - Creates the two storage buckets the app uses and their access policies.
2. Buckets
   - `avatars`: public read (profile photos render anywhere), writes scoped to
     the owning user's folder.
   - `kyc-documents`: fully private. Only the owner can read their own files;
     uploads happen through the kyc-preflight edge function (service role).
3. Security
   - Storage RLS policies on storage.objects for both buckets.
*/

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('kyc-documents', 'kyc-documents', false, 15728640)
ON CONFLICT (id) DO NOTHING;

-- Avatars: public read
DROP POLICY IF EXISTS "Public read avatars" ON storage.objects;
CREATE POLICY "Public read avatars" ON storage.objects
FOR SELECT TO anon, authenticated USING (bucket_id = 'avatars');

-- Avatars: user writes only inside their own folder
DROP POLICY IF EXISTS "User uploads own avatar" ON storage.objects;
CREATE POLICY "User uploads own avatar" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "User updates own avatar" ON storage.objects;
CREATE POLICY "User updates own avatar" ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "User deletes own avatar" ON storage.objects;
CREATE POLICY "User deletes own avatar" ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

-- KYC documents: owner-only read; uploads via service role
DROP POLICY IF EXISTS "User reads own kyc docs" ON storage.objects;
CREATE POLICY "User reads own kyc docs" ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'kyc-documents' AND auth.uid()::text = (storage.foldername(name))[1]);

GRANT ALL ON storage.objects TO service_role;

/*
# Allow secure owner-scoped KYC document uploads

1. Summary
   - KYC submission currently uploads browser-compressed photos directly to the
     private `kyc-documents` bucket before calling the review preflight.
   - The bucket had an owner-read policy but no authenticated INSERT, UPDATE, or
     DELETE policies, so every valid upload was rejected by Storage RLS with a
     403 error.
   - This migration adds the missing owner-scoped write policies without making
     identity documents public or granting access to another user's folder.

2. Storage Policies
   - `KYC users upload own documents`: authenticated users may insert only JPG
     objects under their own user-id folder, with the expected submission path
     shape `<user-id>/<submission-id>/<front|back|selfie>.jpg`.
   - `KYC users replace own documents`: authenticated users may update only
     objects under their own user-id folder with the same path restrictions.
     This supports the frontend's `upsert: true` retry behavior.
   - `KYC users delete own documents`: authenticated users may remove only their
     own KYC objects, allowing cleanup after a failed submission.

3. Security
   - The bucket remains private (`public = false`).
   - The existing owner-only SELECT policy remains unchanged, so users cannot
     read another user's documents.
   - Policies are scoped to `authenticated`; unauthenticated callers receive no
     upload, replacement, or deletion access.
   - The bucket's existing 15 MB file-size limit remains in force.

4. Important Notes
   - The KYC page already places each file beneath the signed-in user's UUID
     and uses only the three approved filenames.
   - The edge-function preflight and admin review paths continue to use their
     existing privileged access; no public URLs are introduced.
   - Policy creation is idempotent and safe to re-run.
*/

DROP POLICY IF EXISTS "KYC users upload own documents" ON storage.objects;
CREATE POLICY "KYC users upload own documents"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'kyc-documents'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND name ~ '^[^/]+/[^/]+/(front|back|selfie)\\.jpg$'
);

DROP POLICY IF EXISTS "KYC users replace own documents" ON storage.objects;
CREATE POLICY "KYC users replace own documents"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'kyc-documents'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND name ~ '^[^/]+/[^/]+/(front|back|selfie)\\.jpg$'
)
WITH CHECK (
  bucket_id = 'kyc-documents'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND name ~ '^[^/]+/[^/]+/(front|back|selfie)\\.jpg$'
);

DROP POLICY IF EXISTS "KYC users delete own documents" ON storage.objects;
CREATE POLICY "KYC users delete own documents"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'kyc-documents'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND name ~ '^[^/]+/[^/]+/(front|back|selfie)\\.jpg$'
);

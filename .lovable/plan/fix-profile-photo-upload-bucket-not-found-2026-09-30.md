# Fix profile photo upload ("Bucket not found")

## Problem
Profile photos are uploaded to a storage folder named `avatars`, but this remixed backend only has `kyc-documents` and `event-banners`. The `avatars` folder was never created, so every upload fails.

## Fix
1. Create a public `avatars` storage bucket (3MB file limit, matching the app's check).
2. Add access rules on storage objects:
   - Anyone can view avatar images (public read).
   - Signed-in users can upload/update/delete only files inside their own folder (`<user_id>/...`).
3. Verify the `update_avatar_url` database function exists (the app calls it after upload); recreate it with the 7-day cooldown if missing.

No app code changes needed.

## If public buckets are blocked
If the workspace blocks public buckets, keep it private and switch the app to signed URLs instead.

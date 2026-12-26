# AI-assisted KYC review and UID sharing

## Goal
Upgrade the existing KYC workflow so every required image passes a server-side AI quality check before submission, admins can review the complete application in one place, and users can copy or securely share their 10-digit UID from Profile.

## User KYC flow
- Keep the existing document rules: Passport requires its photo page and selfie; ID card, driving licence, and residence permit require front, back, and selfie.
- Preserve the current mobile upload, camera/gallery support, image compression, draft details, and private storage.
- After files upload, send their private storage paths to a new authenticated KYC verification function. The function will independently confirm the signed-in user owns every path and that all required files exist.
- Run `openai/gpt-6-astra` through Lovable AI Gateway on the server only, using multimodal image input and a strict structured result for each image: pass/fail, blur, crop/cut-off, readability, glare/lighting, wrong image type, and missing required file.
- Block submission when any required image fails. Show a clear result beside each photo, explain what must be retaken, and return the user directly to the affected photo step.
- Submit the database record only from the verified server function after every deterministic and AI check passes. Remove the direct browser insert path so the AI gate cannot be bypassed.
- Treat the AI result as image-quality screening, not identity approval; final KYC approval remains an admin decision.
- Preserve uploaded photos and entered details after a failed quality check so the user only needs to retake failed images. Clean up abandoned uploads where safely possible.
- Surface safe AI Gateway errors exactly and stop loading correctly. Retry only bounded transient `429`/`5xx` failures; configuration, credit, access, validation, refusal, and unavailable-model errors remain terminal.

## KYC data and statuses
- Add a distinct `info_requested` KYC status plus admin note and request timestamp fields.
- Store the AI quality report, check timestamp, and model identifier on each accepted KYC submission for audit and admin visibility.
- Update the profile-status sync and activity descriptions for `info_requested`.
- Keep the existing rule that verified and pending applications prevent duplicates. An `info_requested` application will not block a new complete application, matching the chosen “submit the whole application again” behavior.
- Update client KYC status handling and gates so `info_requested` is not treated as verified and shows the admin’s note with a clear “Start new application” action.
- Keep the storage bucket private and continue using short-lived signed image access only for authenticated server processing and admin review.

## Admin KYC dashboard
- Expand each queue item to show the user’s 10-digit UID, applicant name, document type, submitted date/time, current status, and all available images together.
- Keep front/back/selfie labels explicit; Passport naturally shows only its single document image plus selfie.
- Add a compact AI quality summary with overall result and per-image findings, while making it clear that AI does not approve identity.
- Add four status filters: Pending, Approved, More info, and Rejected.
- Keep Approve and Reject, and add “Request more info.” Reject and Request more info both require an admin reason.
- “Request more info” changes the application/profile status, records the note and time, and lets the user start a complete replacement application.
- Refresh the queue after every decision and keep loading/error states safe against duplicate actions.

## Profile UID controls
- Keep the generated UID exactly 10 digits and display it as the user’s support/referral identifier.
- Add an accessible copy icon with success/error feedback.
- Add native mobile sharing with a minimal message containing only the UID and its purpose—no email, name, balance, KYC data, or private account link.
- Fall back to clipboard copying when native sharing is unavailable, and disable both actions until a UID exists.

## Technical implementation
- Add a database migration for the new enum value/columns, profile sync behavior, and tightened KYC insert permissions; preserve authenticated read access and service-role access.
- Add and deploy a dedicated authenticated Edge Function for KYC preflight and final insertion. It will validate the JWT, storage path ownership, document-specific requirements, image bytes, AI response schema, and duplicate application state.
- Use streaming Responses API calls internally with required Astra reasoning settings and no timeout abort. Keep `LOVABLE_API_KEY` server-side and propagate the Gateway run ID.
- Update the existing admin function to include profile UID, return AI findings, and support the third review decision.
- Update the KYC page, KYC status hook/gate, admin panel, Profile UID row, generated database types, and the task roadmap.

## Verification
- Test clear and deliberately blurred/cropped/missing-file cases; confirm failed checks cannot create a KYC row.
- Test a successful document set end-to-end and confirm the AI report appears in admin review.
- Test Approve, Reject, and Request more info; confirm profile state, gate behavior, note visibility, and full resubmission eligibility.
- Test Passport versus all two-sided document types.
- Test UID copy and native-share fallback without exposing other profile data.
- Verify authenticated mobile flows at 393×849, desktop admin review, type checks, preview build, runtime logs, and database security checks.

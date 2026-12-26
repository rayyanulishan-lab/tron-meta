# Professional KYC Experience Upgrade

## Goal
Replace the generic single-page KYC form with a trustworthy, mobile-first guided verification experience tailored to each document type.

## User experience
- Introduce a clear multi-step flow: document choice, personal details, document capture, selfie capture, and final review.
- Give NID, passport, driving licence, and visa distinct visual instructions and required-photo sequences.
- Show progress, upload readiness, privacy reassurance, validation feedback, and recoverable error states.
- Preserve pending, verified, and rejected states while upgrading their presentation.

## Functional improvements
- Validate names, document numbers, dates, country, file type, file size, image dimensions, and required photos before submission.
- Compress and normalize mobile photos, revoke preview URLs safely, show per-photo processing state, and upload files concurrently with visible progress.
- Prevent duplicate submissions and make failed uploads retryable without losing entered information.

## Technical details
- Refactor the KYC page into focused local components and Zod-backed validation.
- Use existing semantic tokens and button/input components; no backend schema change is expected.
- Verify responsive rendering and the complete signed-in flow on mobile and desktop.

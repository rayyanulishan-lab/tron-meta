# Professional KYC Status Panel

## Goal
Replace the saturated verification-complete screen with the selected **Modern Slate Fintech** direction: restrained, trustworthy, and information-rich on mobile and desktop.

## Visual update
- Use the locked Charcoal + Steel palette with Sora headings and Manrope body text.
- Remove the bright red status label, red borders, glowing effects, and highly saturated action button from this screen.
- Build a compact verified header, muted success indicator, structured single-column summary, and calm primary action.
- Preserve the selected direction’s spacing, hierarchy, and polished mobile-first composition.

## Information shown
- Verification status and concise confirmation message.
- Verified document type.
- Masked document number; never expose the full value on this screen.
- Issuing country.
- Approval date and time.
- Review method: manual identity review.
- Short verification reference derived from the submission ID.
- Enabled access: AI Trade, investment plans, and withdrawals.
- Security note confirming that identity documents remain private.

## Behaviour
- Load the latest verified KYC submission for the signed-in user when the verified screen opens.
- Show a clean loading state while details are being retrieved.
- Fall back gracefully to the current verified summary if optional detail fields are unavailable.
- Keep “Return to profile” as the primary action.
- Keep the pending-review screen functional, but align its styling with the same low-saturation visual system.

## Technical details
- Update only the KYC presentation and its existing data read; no database schema changes.
- Use existing semantic design tokens and shared button components, adding KYC-specific semantic tokens only where needed.
- Keep all existing upload, validation, submission, approval, and access-gating logic unchanged.
- Verify the verified and pending states at 393px mobile and desktop widths, then confirm the preview build is clean.

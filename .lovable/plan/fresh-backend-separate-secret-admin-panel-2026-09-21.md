# Fresh backend + separate secret admin panel

## What you get

1. **Fresh start on the new Cloud backend** — the whole site runs on the new backend that was just rebuilt. It is completely empty: no old users, no old deposits, withdrawals or trades. Everyone who signs up from now on is a brand new account.
2. **Sign up / sign in** — email + password, plus Google sign-in, so people can create accounts right away.
3. **A separate admin panel** on its own secret link, protected by the password `admin54321`. It works on phone and PC.

## The admin panel link

`https://<your-site>/tm-control-9f3ax27q`

Nothing on the public site links to it. Anyone who opens it sees only a password box. Wrong password, or no password — nothing loads, no data is readable.

## What the admin panel controls

**Users**
- List of every account created on the new backend: name, email, balance, join date, referrals
- Adjust a user's balance, view their full activity

**Deposit requests**
- Pending / approved / rejected list, with amount, method, transaction hash, user
- Approve or reject; approving credits the user's balance automatically

**Withdrawal requests**
- Pending / approved / rejected list, with amount, wallet address, network
- Approve or reject; approving deducts the balance automatically

**Trades**
- All placed AI trades: user, coin, amount, status
- Set a trade's result (profit / loss) and complete it, which settles the user's balance

**Deposit settings** (what the user sees on the deposit page)
- Admin wallet addresses per network (TRC20, BEP20, ERC20 etc.) — add, edit, remove
- Binance Direct: every amount tile with its own payment link — add, edit, remove, reorder, turn on/off
- Any on-chain deposit option shown on the front end is editable here, no code change needed

**Site settings**
- Contact email and WhatsApp number
- Social media links
- Coins list and prices
- Leaderboard entries
- Events

## How the security works (technical)

- Admin sign-in is not a normal user account. The panel sends the typed password to a backend function that compares it against a stored secret (`ADMIN_PANEL_PASSWORD`, initial value `admin54321`). On success it returns a short-lived signed admin token kept in the browser session.
- Every admin read and write goes through a single backend function that verifies that token before touching the database. Admin data is never exposed to the browser's public key, so the tables stay locked by row-level rules for normal users.
- Rate limiting on the password check (a few wrong tries then a cooldown) to block guessing.
- Changing the admin password later is a one-line secret update, no code change.

## Build order

1. Point the app at the new Cloud backend and regenerate the database types so the site compiles clean.
2. Turn on email/password sign-up and Google sign-in; make sure a profile row is created automatically for each new account.
3. Add the tables/fields the admin panel needs that the old schema lacked (deposit wallet options per network, editable Binance amount links) and wire the deposit page to read from them.
4. Build the backend admin function (password check + all admin operations).
5. Build the admin panel UI at the secret link: mobile-friendly, with the sections listed above.
6. Test end to end: create a test account, make a deposit request, approve it from the admin panel, place a trade, settle it, request a withdrawal, approve it.

## Notes

- The ~30 backend functions copied from the old project belong to the old backend. Only the ones the site actually needs will be redeployed to the new backend; the rest stay unused.
- Old data is not migrated. If you later want the old users or balances brought over, that is a separate job.

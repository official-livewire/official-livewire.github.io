# LIVE WIRE SOCIAL — notification setup (draft)

This folder is preparation only. Nothing here is deployed and the live site is unchanged.

## What is prepared
- `social-notifications-worker.js` is a separate Cloudflare Worker draft.
- It has two intended routes:
  - `POST /notify-registration`: checks the signed-in Firebase account and its own Firestore user record, then emails the configured administrator.
  - `POST /notify-approved`: checks the caller is the verified configured administrator, checks the target Firestore record is approved, then emails that member.
- The existing stream-status Worker is not to be edited or replaced.

## Blocking checks before deployment
1. Confirm the one correct administrator sign-in email. The current `social.html` draft uses `dlyons184@googlemail.com`, but `firestore.rules` currently grants admin access to `dlyons184@gmail.com`. These do not match. Do not deploy until the actual Firebase account and the rules are reconciled.
2. Confirm Firebase Firestore rules are deployed and that the chosen administrator can read the users collection and update only membership approval fields.
3. Verify a sending domain in Resend and choose a sender address on that verified domain.
4. Create a new, separate Cloudflare Worker and configure secrets/variables there. Never put the Resend API key in website JavaScript or commit it to GitHub.
5. Add the Worker URL to the client integration only after testing the Worker endpoints.

## Worker configuration
Required Cloudflare Worker variables/secrets:
- `FIREBASE_API_KEY` — the existing Firebase web API key (public client configuration value).
- `FIREBASE_PROJECT_ID` — `live-wire-social`.
- `ADMIN_EMAIL` — only after the administrator identity is confirmed.
- `RESEND_API_KEY` — secret; enter directly in Cloudflare, never in chat or GitHub.
- `FROM_EMAIL` — sender address on the Resend-verified domain.
- `SITE_ORIGIN` — `https://official-livewire.github.io`.

## Important
- The draft does not send emails until deployed and called by the website.
- The current member registration and approval UI has not yet been wired to these endpoints.
- Test with a controlled test account before publishing any changes to the live site.
- Keep all work on `social-admin-dashboard-draft` until sign-in, permissions, notifications and mobile layout have been tested.

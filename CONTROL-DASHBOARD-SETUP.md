# LIVE WIRE Control Dashboard — handover and activation

## Current draft
This branch contains:
- `admin.html`: mobile-first admin landing page with Firebase Authentication and an email/verification allow-list gate.
- `social.html`: existing member registration, verification and chat, plus the expanded admin membership view (pending/approved tabs, counts, approval actions) and a link back to the Control Dashboard.
- `firestore.rules`: corrected admin email and a protected `siteControl/current` document rule.
- The dashboard writes website display settings to Firestore. The public homepage now reads `siteControl/current`: manual mode overrides the on-page status display; automatic mode preserves the existing schedule and Caster.fm/Worker stream checks. These settings do not control the broadcast or stream.

## Important deployment boundary
Nothing in this branch is live. The Firebase rules have been published in the `live-wire-social` project, and the existing Social page has been checked: the verified admin can sign in, the chat loads, and the membership admin panel appears. The homepage integration has been added to this draft branch but still needs browser testing before merge. Keep the current homepage automatic stream detection as the default; do not replace it.

## One-time Firebase step (requires the project owner's Firebase Console access)
1. Open Firebase Console and select project `live-wire-social`.
2. Open Firestore Database → Rules.
3. Review the rules in this branch's `firestore.rules` and publish them only after checking the project and admin identity.
4. Confirm the signed-in administrator is `dlyons184@googlemail.com` and the account's email is verified.
5. Test the admin can load member records and approve a test account. Test a normal member cannot list all users or change approval fields.
6. Confirm `siteControl/current` can be read publicly (it contains only public website display fields) and written only by the verified admin. This specific public-read/write test is still outstanding.

## GitHub Pages activation
After the public homepage integration has been tested on the draft branch:
1. Review this pull request and merge it to `main`.
2. Wait for GitHub Pages to publish.
3. Open `https://official-livewire.github.io/admin.html` and sign in.
4. Add the page to iPhone Home Screen from Safari's Share menu → Add to Home Screen.
5. On PC, open the page in Edge/Chrome and use the browser menu → Apps/More tools → Create shortcut (wording varies).

## Still deliberately not included
- Email notifications: deferred until the dashboard and approvals are stable, as previously agreed.
- Resend and a separate Cloudflare notifications Worker: not deployed.
- No change to the existing stream-status Worker, radio player, Caster.fm, VirtualDJ, broadcast equipment, or public website.

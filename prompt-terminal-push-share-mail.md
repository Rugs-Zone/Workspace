Pull the latest from GitHub first (git pull), then check that these Rugs Email changes are on main. If any is missing, apply it and push. Reply in one line.

1. App build 2026-12-07-1: "Show this mail to team members?" pop-up after a manager (Manager/Lead) replies. Ticked members get the conversation in their Inbox tagged "Shared by <name>"; the owner never changes.
   Files: server/patch-share-mail-app.js, server/patch-share-mail-server.js, server/test-share-mail.mjs.
   Server action shareMsg, setting shared_msgs.
2. Server version 2026-12-07-a: server/local-server/rugs-mail.bundle.mjs has the shareMsg action. Check that server/local-server/version.txt says 2026-12-07-a.
3. App build 2026-12-07-2: rule R8m now counts as "team member" anyone who has access to the manager's mailbox, not only people in the manager's own team (server/patch-mgr-team-access.js).

Checks before pushing:
- mail-version.txt and APP_BUILD in mail-app.html both say 2026-12-07-2.
- node server/check-scripts.js passes.
- node server/test-share-mail.mjs passes (10 checks).

Then git push to main and tell me: "pushed, app 2026-12-07-2, server 2026-12-07-a".

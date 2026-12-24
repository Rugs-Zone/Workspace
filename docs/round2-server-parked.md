# Round 2 server code - PARKED (25 Dec 2026)

Taken out of `server/faircosting-api.index.ts` on request so it is not deployed. Nothing here is live. The page for it was never built (removed too).

What is saved in `docs/parked/`:
- `round2-server.patch` - the exact change to `server/faircosting-api.index.ts` (commit 9a4a1d3). Put it back with `git apply docs/parked/round2-server.patch`.
- `2026-12-24-fair-round2.sql` - migration (tables fc_rate_book, fc_approvals, fc_visit_notes and the daily backup job). Not applied anywhere. Move it back to `server/fair-migrations/` before use.
- `test-fair-round2.mjs` - 62 server checks. Move back to `server/` before use.

What the code does (items from docs/PROMPT-fair-costing-round2.md):
- A rate book: admin edits, others read, shows which drafts use a rate, changes no draft.
- B approval flow Draft -> Checked -> Approved, enforced on the server, logged, approver told. Changes locking: the old "Confirm price and lock" path is refused.
- C staff scan (`scanStaff`), D buyer visit notes and After fair ranking, E daily Drive backup with restore preview.

To use later: apply the patch, move the SQL and test back, build the page (not done), run the tests and the gate, then migrate and deploy only after approval.

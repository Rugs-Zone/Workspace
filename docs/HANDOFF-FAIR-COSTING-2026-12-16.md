# Handoff: Fair Costing (16 Dec 2026, about 3 pm)

For the next chat. Read this first, then `docs/schema.md` section "Fair Costing" if you touch the database.
No keys or passwords are in this file. Never ask the user to paste one in the chat.

## What it is

Rugs Zone module for Heimtextil 2027 (HTX27). One line per article with 6 steps, each answered by its own person:

| Step | Who |
|---|---|
| Shade card | Person 21 |
| Photos | Person 22 / Person 23 |
| Photo in Sourcewiz | Person 24 (Showroom), or done by itself when the article has photos in Rugs Connect |
| Costing sheet | Person 9 (team not decided; added in People and access) |
| Price confirmed and locked | Person 17 Sir / Person 25 Sir (Person 25, Sampling Manager) |
| Price in Sourcewiz | Person 24 (Showroom) |

Screens: Dashboard, Articles, Costing. LOT 1 / LOT 2 / All lots switch on top.

## Start here: open work

### 1. Photos show twice (user's last request, NOT started)
In an article's photo window the shade card shows as a normal photo and again as "Shade card" (screenshot: RC-CAR26-0014, "5 of 5").
Reason: the larger shade card copies were saved as separate files (`fc_articles.card`), next to the same photo in `fc_photos`.

Planned fix:
- Data: set `fc_photos.file` = `fc_articles.card` for the photo that is the card. The list article -> file name is in `.tmp/fair-costing/lab/picks.json` (202 articles).
- Server `photos`: mark the photo whose `file` equals `card`; send the separate card only when no photo matches.
- Server `syncAdd` with `card: true`: when the article has a photo with the same name, point that photo to the new file too.
- Page `showPhoto`: show that one photo as "Shade card", do not add it again.
- Same window: buttons with `hidden` still show, because `.btn` sets `display`. Add `[hidden]{display:none!important}`.

### 2. Automatic Rugs Connect sign-in (built and tested here, NOT live)
- Why: the developer refused to set `PUBLIC_API_KEY`. The user said their own Rugs Connect ID can be used.
- Built: box in Articles > Rugs Connect. The user types user name and password once (plus the email code if asked). The server keeps them encrypted, reads the product list every hour, only reads.
- 158 local checks pass. The code is in `server/faircosting-api.index.ts` and `modules/fair-costing.html`, but the function is not deployed and `index.html` still has the version before it.
- Not known yet: whether Rugs Connect asks for an email code at every sign-in (then it cannot be automatic), and the size of `GET /api/products` (15,677 products) on the server.
- Told the user, not answered: ask Person 17 Sir for an OK, and a user that can only view products is safer than a personal ID.
- To finish: publish (steps below), then the user signs in in the box themselves, then check the result.

### 3. Waiting for the user
- 40 LOT 2 articles were not in Rugs Connect on 16 Dec: CAR26-0406 to 0420, 0422, 0423; RUG26-0355, 0356, 0360, 0361, 0370, 0376 to 0382; CUS26-0656 to 0662; THR26-0083 to 0086.
- RC-CAR26-0235 has no photo with details, so no shade card.
- 11 photos have no article number in the file name (3 in LOT 1: DSC07781 to DSC07783, a cream pouf; 8 in LOT 2).
- RC-THR-3270: main photo is a mustard throw, its label photo shows a beige one. Maybe the wrong product.
- Forwarding rate for poufs, seatpads and swatches is not known (shows "Missing").
- Not confirmed for this year: Rs 86 per dollar, 35% overhead, RATE LIST-2025.

## What is live now

- 203 articles (LOT 1: 84, LOT 2: 119), 819 photos, 202 shade card images (large copies).
- `faircosting-api` (v14 in PROGRESS.md) and the page in `index.html`.
- Rugs Connect marks: one-time read of 16 Dec, 163 articles done by itself (LOT 1 84, LOT 2 79). They do not update until point 2 is live.
- Card reading: one OpenRouter key is saved, free models only, 1 to 2 minutes a card. Tested on RC-PUF26-9235 (all figures right after the instructions were improved) and RC-RUG26-0332 (figures right, two ticked processes without a rate missed). A second key can be added in Card reading keys.
- No costing is saved. The user said: do not add costings, they will do it.

## How the costing is calculated

Same sums as last year's Excel "Consumption / Costing Sheet"; Cost Total matched on 336 of 337 old files (the other one was typed by hand).
Material = quantity x (1 + wastage %) x rate. Then + processes + forwarding, + overhead 35%, + margin, / 86 = dollars, per sqm (CAR & RUG) or per piece.
The sum is in two places that must stay the same: `calc()` in the page and in `server/faircosting-api.index.ts`.

## Files

| What | Where |
|---|---|
| Page source, edit these | `.tmp/fair-costing/top.html`, `app1.js`, `app2.js` (only on this PC, not in git) |
| Joined page | `modules/fair-costing.html` |
| Server | `server/faircosting-api.index.ts` |
| Puts the page into `index.html` | `server/patch-faircosting-module.js` |
| Local test server and checks | `.tmp/fair-costing/local.mjs`, `api-test.mjs` |
| Folder sync | `server/fair-sync/fair-sync.ps1`, running copy in `%LOCALAPPDATA%\FairCostingSync` |

If `.tmp` is ever lost, `modules/fair-costing.html` has everything: the style and the one script.

## How to publish a change

1. Edit the `.tmp/fair-costing` files, then `bash .tmp/fair-costing/join.sh`.
2. Test: stop the old local server on port 8792, start `node local.mjs` in `.tmp/fair-costing`, run `node api-test.mjs` (add `fill` to load the articles for a look in the browser at `http://127.0.0.1:8792/?as=Person 9`).
3. Server: copy `server/faircosting-api.index.ts` to `.tmp/fcdep/supabase/functions/faircosting-api/index.ts`, then in `.tmp/fcdep`: `supabase functions deploy faircosting-api --project-ref asbgfjngxsabnnzgxugu --no-verify-jwt --use-api`.
4. Page: `node server/patch-faircosting-module.js`, `node server/check-scripts.js`, one line in `PROGRESS.md`, commit and push.
5. An open Rugs Zone page can show the old version until it is refreshed.

## Folder sync

- Windows task "Rugs Zone Fair Costing folder sync" on this PC, every 10 minutes, hidden, while the user is signed in to Windows.
- Reads `\\10.0.10.3\Team photography\Fairs\HEIMTEXTILE FAIR 2027`, every folder with LOT in its name. Adds only what is new.
- The last photo of an article becomes its shade card by itself. Photos in a folder with SHADE in its name are shade cards; an empty SHADE CARD folder was made in both lots.
- An article removed in the portal is not brought back. Log: `%LOCALAPPDATA%\FairCostingSync\sync.log`.
- After changing the script, copy it to `%LOCALAPPDATA%\FairCostingSync\fair-sync.ps1` too.

## Access and limits

- Only people in Articles > People and access can open the module. "Manage Visibility" in Rugs Zone does not control it.
- Costings and prices are seen only by the costing, price and price-in-Sourcewiz people, and module admins.
- Keys, passwords and sign-in codes are always typed by the user.
- A temporary test login on the live server was refused earlier. Test with the local server instead.
- Photos are in Google Drive (mis@, "Fair Costing Files"). Photos from Rugs Connect are not shown, by the user's wish: only the done mark.
- The user writes short messages and wants simple, short answers and quick work.

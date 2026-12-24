# Rugs Email desktop 1.8.7 (15 Dec 2026) - fix for "70 GB on C:"

## What was wrong (measured on Priyanshu's PC, 15 Dec)
- `%APPDATA%\Rugs Email\Mail\<person>\attachment` held ~87,000 files, ~70 GB.
- Every mail kept its OWN full copy of every attachment, as base64 text inside JSON (+33 %). A PDF in a 40-mail reply chain = 40 copies. In a sample of 2,000 files one file was there 48 times.
- PST exports and Outlook files were NOT the cause (Documents\Rugs Email empty, Outlook Files 0.5 MB).

## What 1.8.7 does (desktop repo Rugs-Zone/rugs-email-app: blobs.js new, offline.js, main.js, pst.js)
1. **Kept once**: the file's bytes are saved once per person as `_blobs/<sha256>` (locked, compressed when that saves 10 %+; PDFs/photos/zips are left as they are). Each mail keeps a ~200-byte pointer. The page gets exactly the same answer as before.
2. **No re-download**: a file the PC already has (same name and size, >20 KB) is linked, not downloaded again.
3. **One-time tidy** (starts 1.5 min after the app opens, every start until done): turns every old full copy into a pointer, removes .tmp / .corrupt leftovers older than a day. Status bar: `Making saved mail smaller: x of y · N GB freed`. Slower while someone works; safe to quit any time.
4. **Disk limit**: saved attachments per person stop at **15 GB**, and nothing more is saved ahead when the drive has < 10 GB free; over the limit the least-opened files go first (they open again from the server). New mail (last 2 days) is always saved.
5. list.json (68 MB) is written at most every 30 s (was 5 s).

## Tested
- 15 new checks (`server/desk-tests/test-blobs-187.js`, run with DESK_SRC=<desktop repo>): 6 mails same PDF -> 1 copy, same answer to the page, text compressed, locked on disk, damaged copy refetched, tidy 8 old copies -> 1, .corrupt removed, pointers open for PST export, second tidy frees nothing.
- 15 older engine checks still pass; real Electron 45.6.1 starts cleanly; gate passes.
- NOT measured on the real 70 GB folder yet: expected result = unique files only (estimate 20-35 GB) then capped at 15 GB.

## To publish
Releases page -> draft v1.8.7 -> Publish. PCs update when idle; the tidy runs by itself afterwards.

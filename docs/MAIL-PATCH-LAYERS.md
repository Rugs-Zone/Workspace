# Rugs Email - patch layers (4 Dec 2026)

mail-app.html redefines these functions after their first definition. The LAST definition wins. Before editing one, search for ALL definitions (`function NAME` and `NAME=`) and change the last one, or merge them. Count = extra layers.

| Function | Extra layers |
|---|---|
| renderRead | 20 |
| render | 19 |
| renderList | 17 |
| inView | 14 |
| renderFolders | 11 |
| listRows | 10 |
| rowHTML | 10 |
| compose | 9 |
| title | 5 |
| renderTop | 5 |
| pageAdmin | 5 |
| open | 5 |
| meMenu | 4 |
| loadList | 4 |
| pageDash | 4 |
| isInboxMail | 4 |
| seeMine | 4 |
| mapRow | 3 |
| cmOpen | 3 |
| ownerSelect | 2 |
| trailBlock | 2 |
| loadCidPics | 2 |
| outgoingHTML | 2 |
| liveSend | 2 |
| dayReport | 2 |
| picHTML | 2 |
| sentSeen | 2 |
| renderRail | 2 |
| inboxUnreadN | 2 |
| listKey | 2 |
| qBody | 1 |
| attHTML | 1 |
| filesList | 1 |
| pageFiles | 1 |
| applyBoot | 1 |
| playDing | 1 |
| sessionEnd | 1 |
| calItems | 1 |
| pageCal | 1 |
| mergeList | 1 |
| flushNow | 1 |
| picsOk | 1 |
| profileDlg | 1 |
| originalHTML | 1 |
| weekSummary | 1 |
| poll | 1 |
| enterApp | 1 |
| _renderRead | 1 |
| renderListKeep | 1 |
| trailEditHTML | 1 |
| openLight | 1 |
| attPrefetch | 1 |
| srvHTML | 1 |
| othTab | 1 |
| memSweep | 1 |
| isWsNotif | 1 |
| vmLabel | 1 |
| serverFind | 1 |
| capRows | 1 |
| newInOpenBanner | 1 |
| assign | 1 |
| explode | 1 |
| readKey | 1 |
| trailOf | 1 |
| allCc | 1 |
| origAtts | 1 |
| fwdAsAtt | 1 |
| mobilePicker | 1 |
| rowPre | 1 |
| sibShow | 1 |
| stbarPaint | 1 |
| stripLoaded | 1 |
| trailHTML | 1 |
| goodName | 1 |
| normRcpt | 1 |

Plan: merge render, renderRead, renderList, inView, renderFolders, listRows, rowHTML, compose first (one at a time, with a live click-through after each).
Test before pushing: `node server/test-mail-smoke.mjs` and `node server/test-mail-safety.mjs`.

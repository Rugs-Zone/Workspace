# API contract – 21 functions

Request `{"fn":name,"args":[...]}` · Response `{"ok":true,"result":...}` or `{"ok":false,"error":"text"}`.
Dates are `yyyy-MM-dd` (Asia/Kolkata). "Open row" = MasterData row for the Jacquard concern merchant with a planned finish date and no actual finish date.

## Startup / dashboard
| fn | args | returns |
|---|---|---|
| `getBootstrapData` | – | `{looms[], ioList[], operators[], dashboard, jobsOverview[]}` |
| `getDashboardData` | – | `{today, looms[{loomNumber,width,capacity12hr,status RUNNING/DOWN/NO PLAN,downReason,producedTodayPcs,activeJob{jobId,ioNo,skuNo,startDate,targetQty,pendingQty}}], weekly(capacity summary), scorecard{totalIOs,totalSKUs,totalPcs,totalSqm,categories[{category,pcs,sqm,ioCount,skuCount}]}, shiftStatus}` |
| `getJobsOverview` | – | every job with `jobId,loomNumber,ioNo,skuNo,status,targetQty,producedQty,pendingQty,pendingSqm,estimatedShiftsRemaining,estimatedDaysRemaining` |
| `getSqmDetailRows` | `startDate\|null, endDate\|null, groupBy\|null ('category','buyer','merchant','io'), groupKey\|null` | rows `{ioNo,skuNo,buyer,merchant,category,color,size,plannedFinish,plannedPcs,plannedSqm,donePcs,doneSqm,pendingPcs,pendingSqm}` |

## Shift checkpoint
| fn | args | notes |
|---|---|---|
| `submitShiftCheckpoint` | `payload{date,shift,checkpointType DayStart/DayEnd/NightStart/NightEnd,supervisor,headcountBreakdown[{designation,count}],yellowLineClear,workingCount,downLooms[{loomNumber,reason}],floorPhotos[base64 data-URLs]}` | Rejects if fewer than 3 photos. Stores photos, saves URLs comma-joined. Returns `{success,checkpointId}` |

## Plan loom / jobs
| fn | args | notes |
|---|---|---|
| `getSKUsForIO` | `ioNo` | SKU numbers of open rows for that IO |
| `getSKUDetails` | `ioNo, skuNo` | `{color,size,category,sqmPerPiece,qty,pendingQty}`; pending = qty − sum of production pcs |
| `getPlanLinesForShift` | `date, shift, loomNumber` | `[{lineId,ioNo,skuNo,color,size,category,merchant,plannedQty,plannedSqm,jobId}]` |
| `addPlanLine` | `payload{date,shift,loomNumber,ioNo,skuNo,color,size,category,plannedQty,sqmPerPiece,operator}` | **Gate:** error unless the DayStart (Day) / NightStart (Night) checkpoint exists for that date. Creates or continues the loom's Active job. |
| `holdJob` | `jobId, reason, setBy` | status → Held |
| `resumeJob` | `jobId, setBy` | error if the loom has another Active job |
| `transferJob` | `jobId, newLoomNumber, remarks, setBy` | old job → Transferred; new Active job for the pending qty on target loom; errors if no pending qty or target busy |

## Production (meter-reading based)
| fn | args | notes |
|---|---|---|
| `getActiveJobForProductionEntry` | `loomNumber` | active job + `targetQty,producedQty,pendingQty,nextStartReading` (= loom's last End Reading) or `null` |
| `addProductionLine` | `payload{date,shift,loomNumber,ioNo,skuNo,color,size,category,actualQty,operator,startReading,endReading,reason,planLineId,jobId}` | error if end < start; totalReading = end − start; **auto-completes the job when pending reaches 0** |

## Forecast / history / costing
| fn | args | returns |
|---|---|---|
| `getWeeklyLoadForecast` | `numWeeks (4–26), startDate\|null` | per week: `weekStart,weekEnd,weekNumber,isCurrentWeek,netCapacitySqm,demandSqm,demandPcs,status OVER/UNDER,...` |
| `getForecastWeekDetail` | `startDate, endDate` | same row shape as `getSqmDetailRows`, plus `outsourced, rescheduled` |
| `getHistory` | `startDate, endDate` | `{checkpoints,planLines,prodLines,samplingPlans,samplingProduction,efficiency[{date,shift,loomNumber,expectedSqm,producedSqm,efficiencyPct,status OK/NOT OK/DOWN}]}` |
| `getCostingReport` | `startDate, endDate` | `{dates[],looms[],production{loom:{date:{dayPcs,daySqm,nightPcs,nightSqm}}},manpower{date:{Day:{designation:n},Night:{…}}},rates{designation:rate}}` |

## Sampling
| fn | args | notes |
|---|---|---|
| `getSamplingPlansForShift` | `date, shift, loomNumber` | plans with `samplingId,pdNo,clientName,itemDetails,size,samplingQty,color,remarks,samplingSqm` |
| `addSamplingPlan` | `payload{date,shift,loomNumber,pdNo (blank=auto PD-0001…),clientName,itemDetails,size,samplingQty,color,remarks}` | returns `{success,pdNo,samplingId,sqm}` |
| `addSamplingProduction` | `payload{date,shift,loomNumber,pdNo,samplingId,actualQty,remarks}` | returns `{success,sqm}` |

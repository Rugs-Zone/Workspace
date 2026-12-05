const CONCERN_MERCHANT_FILTER = 'JACQUARD';
const MASTER_TAB_NAME = 'MasterData';

const LOOM_SHEET_ID = "1rXSNxFC9bBFsnR3EyjOHvhI823jbxhSqnQ02_hE-CZc"; // must match Setup.gs
const MASTER_SHEET_ID = "1Ps9jkCZuBczRnhWsd0uMvbZs6fCrHNVgr0JIycpfuQE"; // same MasterData as Circular Knitting

let _loomSS_ = null;
function getLoomSS_() {
  if (!_loomSS_) _loomSS_ = SpreadsheetApp.openById(LOOM_SHEET_ID);
  return _loomSS_;
}
const _sheetDataCache_ = {};
function getSheetData_(sheetName) {
  if (_sheetDataCache_[sheetName]) return _sheetDataCache_[sheetName];
  const sheet = getLoomSS_().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) {
    const empty = { sheet: sheet, map: sheet ? getHeaderMap_(sheet) : {}, rows: [] };
    _sheetDataCache_[sheetName] = empty;
    return empty;
  }
  const map = getHeaderMap_(sheet);
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  const result = { sheet: sheet, map: map, rows: rows };
  _sheetDataCache_[sheetName] = result;
  return result;
}
function invalidateSheetCache_(sheetName) {
  delete _sheetDataCache_[sheetName];
  if (sheetName === 'JQ_Production_Lines') _doneByIOSKUCache_ = null;
}

function doGet(e) {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('Jacquard Dashboard')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
function include(filename) { return HtmlService.createHtmlOutputFromFile(filename).getContent(); }

function getHeaderMap_(sheet) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const map = {};
  headers.forEach((h, i) => { map[String(h).trim()] = i; });
  return map;
}
function normalize_(v) { return String(v == null ? '' : v).trim().toUpperCase(); }
function parseDate_(val) {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  const s = String(val).trim();
  if (!s) return null;
  if (/^\d{4}-\d{1,2}-\d{1,2}/.test(s)) {
    const p = s.split('T')[0].split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}/.test(s)) {
    const p = s.split(/[\/\-]/);
    return new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}
function formatDate_(d) {
  const dt = parseDate_(d);
  if (!dt) return '';
  return Utilities.formatDate(dt, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}
function toSheetDate_(dateStr) { return parseDate_(dateStr) || dateStr; }
function getWeekBounds_(date) {
  const d = parseDate_(date) || new Date();
  const day = d.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const start = new Date(d); start.setDate(d.getDate() + diffToMonday); start.setHours(0,0,0,0);
  const end = new Date(start); end.setDate(start.getDate() + 6); end.setHours(23,59,59,999);
  return { start: start, end: end };
}
function normalizeCategory_(raw) {
  const c = normalize_(raw);
  if (c.indexOf('POUF') !== -1) return 'Pouf';
  if (c.indexOf('CUSHION') !== -1) return 'Cushion';
  if (c.indexOf('CARPET') !== -1 || c.indexOf('BACKING') !== -1) return 'Carpet';
  if (c.indexOf('THROW') !== -1) return 'Throw';
  return raw || 'Uncategorized';
}
function cachePutSafe_(cache, key, data, ttlSeconds) {
  try {
    const json = JSON.stringify(data);
    if (json.length > 95000) return;
    cache.put(key, json, ttlSeconds);
  } catch (e) {}
}

// ------------------------------------------------------------
// MASTER DATA — JACQUARD rows only
// ------------------------------------------------------------
function getJQRows_() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('jq_rows_v1');
  if (cached) return JSON.parse(cached);

  const sheet = SpreadsheetApp.openById(MASTER_SHEET_ID).getSheetByName(MASTER_TAB_NAME);
  if (!sheet) throw new Error('"' + MASTER_TAB_NAME + '" tab not found.');
  const map = getHeaderMap_(sheet);
  const required = ['IO No', 'SKU No', 'Color', 'Size', 'Category', 'QTY',
    'SQM per Piece', 'Total SQM Needed', 'Total SQM Completed',
    'Weaving/Tufting/Knitting Finish Planned', 'Weaving/Tufting/Knitting Finish Actual',
    'Concern Production Merchant', 'Merchant', 'Buyer'];
  required.forEach(col => { if (!(col in map)) throw new Error('Expected column "' + col + '" not found in MasterData.'); });

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) { cachePutSafe_(cache, 'jq_rows_v1', [], 60); return []; }
  const data = sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).getValues();

  const merchantCol = map['Concern Production Merchant'];
  const rows = [];
  data.forEach(r => {
    if (normalize_(r[merchantCol]).indexOf(CONCERN_MERCHANT_FILTER) === -1) return;
    const plannedDate = parseDate_(r[map['Weaving/Tufting/Knitting Finish Planned']]);
    const actualRaw = r[map['Weaving/Tufting/Knitting Finish Actual']];
    const actualDate = parseDate_(actualRaw);
    const isActualBlank = !actualRaw || String(actualRaw).trim() === '' || !actualDate;
    rows.push({
      ioNo: String(r[map['IO No']] || '').trim(), skuNo: String(r[map['SKU No']] || '').trim(),
      color: String(r[map['Color']] || '').trim(), size: String(r[map['Size']] || '').trim(),
      category: normalizeCategory_(String(r[map['Category']] || '').trim()),
      buyer: String(r[map['Buyer']] || '').trim(), merchant: String(r[map['Merchant']] || '').trim(),
      qty: Number(r[map['QTY']]) || 0, sqmPerPiece: Number(r[map['SQM per Piece']]) || 0,
      totalSqmNeeded: Number(r[map['Total SQM Needed']]) || 0, totalSqmCompleted: Number(r[map['Total SQM Completed']]) || 0,
      plannedFinish: plannedDate ? formatDate_(plannedDate) : '',
      actualFinish: isActualBlank ? '' : formatDate_(actualDate)
    });
  });
  cachePutSafe_(cache, 'jq_rows_v1', rows, 180);
  return rows;
}
function getActiveJQRows_() { return getJQRows_().filter(r => !r.actualFinish && r.plannedFinish); }

function getOperatorList() {
  const { map, rows } = getSheetData_('JQ_Operators');
  return rows.map(r => String(r[map['Name']] || '').trim()).filter(n => n);
}
function getIOList() {
  const rows = getActiveJQRows_();
  const seen = {}; const list = [];
  rows.forEach(r => { if (r.ioNo && !seen[r.ioNo]) { seen[r.ioNo] = true; list.push(r.ioNo); } });
  return list.sort();
}
function getSKUsForIO(ioNo) {
  return getActiveJQRows_().filter(r => r.ioNo === String(ioNo).trim()).map(r => r.skuNo);
}
function getSKUDetails(ioNo, skuNo) {
  const match = getActiveJQRows_().find(r => r.ioNo === String(ioNo).trim() && r.skuNo === String(skuNo).trim());
  if (!match) return null;
  const { map: prodMap, rows: prodRows } = getSheetData_('JQ_Production_Lines');
  let completedPcs = 0;
  prodRows.forEach(r => {
    if (String(r[prodMap['IO No']]).trim() === match.ioNo && String(r[prodMap['SKU No']]).trim() === match.skuNo) {
      completedPcs += Number(r[prodMap['Actual Qty (Pcs)']]) || 0;
    }
  });
  const pendingQty = Math.max(0, match.qty - completedPcs);
return { color: match.color, size: match.size, category: match.category, sqmPerPiece: match.sqmPerPiece,
  qty: match.qty, pendingQty: pendingQty };
}

function getScorecardData() {
  const openRows = getActiveJQRows_();
  const ioSet = {}, skuSet = {}; let totalPcs = 0, totalSqm = 0; const byCat = {};
  openRows.forEach(r => {
    if (r.ioNo) ioSet[r.ioNo] = true;
    if (r.skuNo) skuSet[r.ioNo + '|' + r.skuNo] = true;
    totalPcs += r.qty; totalSqm += r.totalSqmNeeded;
    const cat = r.category || 'Uncategorized';
    if (!byCat[cat]) byCat[cat] = { category: cat, pcs: 0, sqm: 0, ioCount: {}, skuCount: 0 };
    byCat[cat].pcs += r.qty; byCat[cat].sqm += r.totalSqmNeeded;
    byCat[cat].ioCount[r.ioNo] = true; byCat[cat].skuCount += 1;
  });
  const categories = Object.keys(byCat).map(k => ({ category: k, pcs: byCat[k].pcs, sqm: byCat[k].sqm,
    ioCount: Object.keys(byCat[k].ioCount).length, skuCount: byCat[k].skuCount })).sort((a,b) => b.pcs - a.pcs);
  return { totalIOs: Object.keys(ioSet).length, totalSKUs: Object.keys(skuSet).length, totalPcs: totalPcs, totalSqm: totalSqm, categories: categories };
}

// ------------------------------------------------------------
// LOOM MASTER
// ------------------------------------------------------------
function getLoomMaster() {
  const sheet = getLoomSS_().getSheetByName('Loom_Master');
  if (!sheet) throw new Error('Loom_Master sheet not found. Run runSetup() first.');
  if (sheet.getLastRow() < 2) return [];
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 4).getValues();
  return data.map(r => ({ loomNumber: Number(r[0]), width: r[1], capacity12hr: Number(r[2]), maxColors: r[3] }));
}

// ------------------------------------------------------------
// SHIFT CHECKPOINT
// ------------------------------------------------------------
function getShiftCheckpointStatus(dateStr, shift) {
  const { map, rows } = getSheetData_('JQ_Shift_Checkpoint');
  const result = { DayStart: false, DayEnd: false, NightStart: false, NightEnd: false, downLoomsToday: [] };
  rows.forEach(r => {
    if (formatDate_(r[map['Date']]) === dateStr) {
      const type = r[map['Checkpoint Type']];
      if (result.hasOwnProperty(type)) result[type] = true;
      const downDetails = r[map['Down Looms Details']];
      if (downDetails) { try { const p = JSON.parse(downDetails); if (Array.isArray(p)) result.downLoomsToday = p; } catch (e) {} }
    }
  });
  return result;
}

function submitShiftCheckpoint(payload) {
  const folder = getPhotoFolder_();
  const floorPhotos = (payload.floorPhotos || []).filter(p => p);
  if (floorPhotos.length < 3) throw new Error('At least 3 floor photos are required for cleanliness / floor audit.');
  const floorUrls = floorPhotos.map((b64, i) =>
    savePhoto_(folder, b64, 'Floor_' + payload.shift + '_' + payload.checkpointType + '_' + payload.date + '_' + (i + 1)));

  const breakdown = payload.headcountBreakdown || [];
  const totalPresent = breakdown.reduce((s, b) => s + (Number(b.count) || 0), 0);
  const checkpointId = Utilities.getUuid();
  const sheet = getLoomSS_().getSheetByName('JQ_Shift_Checkpoint');
  const map = getHeaderMap_(sheet);
  const row = [
    new Date(), toSheetDate_(payload.date), payload.shift, payload.checkpointType, payload.supervisor || '',
    totalPresent, payload.yellowLineClear ? 'YES' : 'NO', Number(payload.workingCount) || 7,
    JSON.stringify(payload.downLooms || []), floorUrls.join(','), checkpointId
  ];
  if ('Headcount Breakdown' in map) row.push(JSON.stringify(breakdown));
  sheet.appendRow(row);
  invalidateSheetCache_('JQ_Shift_Checkpoint');
  return { success: true, checkpointId: checkpointId };
}

function getPhotoFolder_() {
  let folderId = PropertiesService.getScriptProperties().getProperty('JQ_PHOTO_FOLDER_ID');
  if (!folderId) {
    const folder = DriveApp.createFolder('JQ_Compliance_Photos_' + new Date().getTime());
    folderId = folder.getId();
    PropertiesService.getScriptProperties().setProperty('JQ_PHOTO_FOLDER_ID', folderId);
  }
  return DriveApp.getFolderById(folderId);
}
function savePhoto_(folder, base64Data, fileName) {
  if (!base64Data) return '';
  const parts = base64Data.split(',');
  const contentType = parts[0].match(/data:(.*);base64/)[1];
  const bytes = Utilities.base64Decode(parts[1]);
  const blob = Utilities.newBlob(bytes, contentType, fileName);
  return folder.createFile(blob).getUrl();
}

// ------------------------------------------------------------
// LOOM JOBS — identical concept to Circular Knitting's Machine Jobs
// ------------------------------------------------------------
function getActiveJobForLoom_(loomNumber) {
  const { map, rows } = getSheetData_('JQ_Loom_Jobs');
  let found = null;
  rows.forEach(r => { if (String(r[map['Loom Number']]) === String(loomNumber) && r[map['Status']] === 'Active') found = rowToJob_(map, r); });
  return found;
}
function rowToJob_(map, r) {
  return {
    jobId: r[map['Job ID']], loomNumber: r[map['Loom Number']], ioNo: r[map['IO No']], skuNo: r[map['SKU No']],
    color: r[map['Color']], size: r[map['Size']], category: r[map['Category']],
    targetQty: Number(r[map['Target Qty (Pcs)']]) || 0, targetSqm: Number(r[map['Target Sqm']]) || 0,
    startDate: formatDate_(r[map['Start Date']]), status: r[map['Status']],
    transferredTo: r[map['Transferred To Loom']], notes: r[map['Notes']]
  };
}
function getJobProducedQty_(jobId) {
  const { map, rows } = getSheetData_('JQ_Production_Lines');
  if (!('Job ID' in map)) return 0;
  let total = 0;
  rows.forEach(r => { if (r[map['Job ID']] === jobId) total += Number(r[map['Actual Qty (Pcs)']]) || 0; });
  return total;
}
function getJobPending(jobId) {
  const { map, rows } = getSheetData_('JQ_Loom_Jobs');
  const row = rows.find(r => r[map['Job ID']] === jobId);
  if (!row) return null;
  const job = rowToJob_(map, row);
  const produced = getJobProducedQty_(jobId);
  return {
    targetQty: job.targetQty, producedQty: produced, pendingQty: Math.max(0, job.targetQty - produced),
    pendingSqm: job.targetQty > 0 ? Math.max(0, job.targetQty - produced) * (job.targetSqm / job.targetQty) : 0
  };
}
function startOrContinueJob(payload) {
  const active = getActiveJobForLoom_(payload.loomNumber);
  if (active) {
    if (active.ioNo === payload.ioNo && active.skuNo === payload.skuNo) return { success: true, jobId: active.jobId, isNew: false };
    throw new Error('Loom ' + payload.loomNumber + ' already has an active job: ' + active.ioNo + ' / ' + active.skuNo +
      '. Hold or Transfer it before starting a different job on this loom.');
  }
  const jobId = Utilities.getUuid();
  const targetSqm = (Number(payload.targetQty) || 0) * (Number(payload.sqmPerPiece) || 0);
  const sheet = getLoomSS_().getSheetByName('JQ_Loom_Jobs');
  sheet.appendRow([jobId, payload.loomNumber, payload.ioNo, payload.skuNo, payload.color, payload.size, payload.category,
    payload.targetQty, targetSqm, payload.startDate, 'Active', '', payload.createdBy || '', '', new Date()]);
  invalidateSheetCache_('JQ_Loom_Jobs');
  return { success: true, jobId: jobId, isNew: true };
}
function holdJob(jobId, reason, setBy) { updateJobStatus_(jobId, 'Held', '', reason, setBy); return { success: true }; }
function resumeJob(jobId, setBy) {
  const job = getJobById_(jobId);
  if (!job) throw new Error('Job not found.');
  const active = getActiveJobForLoom_(job.loomNumber);
  if (active && active.jobId !== jobId) throw new Error('Loom ' + job.loomNumber + ' currently has a different active job (' + active.ioNo + '). Hold or Transfer that one first.');
  updateJobStatus_(jobId, 'Active', '', '', setBy);
  return { success: true };
}
function transferJob(jobId, newLoomNumber, remarks, setBy) {
  const job = getJobById_(jobId);
  if (!job) throw new Error('Job not found.');
  const pending = getJobPending(jobId);
  if (!pending || pending.pendingQty <= 0) throw new Error('This job has no pending quantity left to transfer.');
  const activeOnTarget = getActiveJobForLoom_(newLoomNumber);
  if (activeOnTarget) throw new Error('Loom ' + newLoomNumber + ' already has an active job (' + activeOnTarget.ioNo + '). Hold or Transfer that one first.');
  updateJobStatus_(jobId, 'Transferred', newLoomNumber, remarks, setBy);
  const sqmPerPiece = job.targetQty > 0 ? job.targetSqm / job.targetQty : 0;
  const newJobId = Utilities.getUuid();
  const sheet = getLoomSS_().getSheetByName('JQ_Loom_Jobs');
  sheet.appendRow([newJobId, newLoomNumber, job.ioNo, job.skuNo, job.color, job.size, job.category,
    pending.pendingQty, pending.pendingQty * sqmPerPiece, formatDate_(new Date()), 'Active', '',
    setBy || '', 'Transferred from Loom ' + job.loomNumber + ' (job ' + jobId + ')', new Date()]);
  return { success: true, newJobId: newJobId };
}
function getJobById_(jobId) {
  const { map, rows } = getSheetData_('JQ_Loom_Jobs');
  const row = rows.find(r => r[map['Job ID']] === jobId);
  return row ? rowToJob_(map, row) : null;
}
function updateJobStatus_(jobId, newStatus, transferredTo, notes, setBy) {
  const sheet = getLoomSS_().getSheetByName('JQ_Loom_Jobs');
  const map = getHeaderMap_(sheet);
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  for (let i = 0; i < data.length; i++) {
    if (data[i][map['Job ID']] === jobId) {
      const rowNum = i + 2;
      sheet.getRange(rowNum, map['Status'] + 1).setValue(newStatus);
      if (transferredTo) sheet.getRange(rowNum, map['Transferred To Loom'] + 1).setValue(transferredTo);
      if (notes) sheet.getRange(rowNum, map['Notes'] + 1).setValue(notes);
      invalidateSheetCache_('JQ_Loom_Jobs');
      return;
    }
  }
  throw new Error('Job ' + jobId + ' not found when updating status.');
}
function estimateShiftsRemaining_(pendingSqm, loomCap12hr) {
  if (!loomCap12hr || pendingSqm <= 0) return 0;
  return Math.ceil(pendingSqm / loomCap12hr);
}
function getJobsOverview() {
  const { map, rows } = getSheetData_('JQ_Loom_Jobs');
  const looms = getLoomMaster();
  const capByLoom = {};
  looms.forEach(m => { capByLoom[String(m.loomNumber)] = Number(m.capacity12hr); });
  return rows.map(r => rowToJob_(map, r)).map(job => {
    const pending = getJobPending(job.jobId) || {};
    const cap = capByLoom[String(job.loomNumber)] || 0;
    const shiftsLeft = estimateShiftsRemaining_(pending.pendingSqm || 0, cap);
    return Object.assign({}, job, pending, { estimatedShiftsRemaining: shiftsLeft, estimatedDaysRemaining: Math.ceil(shiftsLeft / 2) });
  });
}

// ------------------------------------------------------------
// PLAN LINES
// ------------------------------------------------------------
function addPlanLine(payload) {
  const requiredCheckpoint = payload.shift === 'Day' ? 'DayStart' : 'NightStart';
  const chk = getShiftCheckpointStatus(payload.date, payload.shift);
  if (!chk[requiredCheckpoint]) throw new Error('Please submit the ' + requiredCheckpoint + ' shift checkpoint before planning looms for this shift.');

  const jobResult = startOrContinueJob({
    loomNumber: payload.loomNumber, ioNo: payload.ioNo, skuNo: payload.skuNo, color: payload.color, size: payload.size,
    category: payload.category, targetQty: payload.plannedQty, sqmPerPiece: payload.sqmPerPiece,
    startDate: payload.date, createdBy: payload.operator || ''
  });

  const lineId = Utilities.getUuid();
  const sheet = getLoomSS_().getSheetByName('JQ_Plan_Lines');
  const plannedSqm = (Number(payload.plannedQty) || 0) * (Number(payload.sqmPerPiece) || 0);
  const map = getHeaderMap_(sheet);
  const row = [new Date(), toSheetDate_(payload.date), payload.loomNumber, payload.shift, payload.ioNo, payload.skuNo,
    payload.color, payload.size, payload.category, payload.plannedQty, plannedSqm, lineId];
  if ('Job ID' in map) row.push(jobResult.jobId);
  if ('Merchant' in map) { const jqRow = getJQRows_().find(r => r.ioNo === payload.ioNo && r.skuNo === payload.skuNo); row.push(jqRow ? jqRow.merchant : ''); }
  sheet.appendRow(row);
  invalidateSheetCache_('JQ_Plan_Lines');
  return { success: true, lineId: lineId, jobId: jobResult.jobId };
}
function getPlanLinesForShift(dateStr, shift, loomNumber) {
  const { map, rows } = getSheetData_('JQ_Plan_Lines');
  if (!rows.length) return [];
  return rows.filter(r => formatDate_(r[map['Date']]) === dateStr && r[map['Shift']] === shift && String(r[map['Loom Number']]) === String(loomNumber))
    .map(r => ({ lineId: r[map['Line ID']], ioNo: r[map['IO No']], skuNo: r[map['SKU No']], color: r[map['Color']], size: r[map['Size']],
      category: r[map['Category']], merchant: 'Merchant' in map ? r[map['Merchant']] : '',
      plannedQty: r[map['Planned Qty (Pcs)']], plannedSqm: r[map['Planned Sqm']], jobId: 'Job ID' in map ? r[map['Job ID']] : '' }));
}

// ------------------------------------------------------------
// PRODUCTION LINES — reading-based, no fault counts.
// Continuity: next entry's Start Reading = this loom's most recent
// End Reading (across ALL entries for that loom, any job/date).
// "Restart from 0" is purely a client-side override of that fetched
// value — nothing special stored, the chain just continues from
// whatever End Reading was actually submitted.
// ------------------------------------------------------------
function getLastEndReading_(loomNumber) {
  const { map, rows } = getSheetData_('JQ_Production_Lines');
  if (!rows.length || !('End Reading' in map)) return 0;
  // rows are in sheet order (oldest first) — find the LAST matching one
  let last = null;
  rows.forEach(r => { if (String(r[map['Loom Number']]) === String(loomNumber)) last = r; });
  return last ? (Number(last[map['End Reading']]) || 0) : 0;
}
// A job never had a way to finish on its own — pending hitting 0 didn't
// change its status, so it stayed "Active" forever and permanently blocked
// the loom from taking a new IO. This closes that gap: called right after
// every production entry, using the same pending calc everything else uses.
function checkAndCompleteJob_(jobId) {
  if (!jobId) return;
  const pending = getJobPending(jobId);
  if (!pending || pending.pendingQty > 0) return;
  const job = getJobById_(jobId);
  if (job && job.status === 'Active') {
    updateJobStatus_(jobId, 'Completed', '', 'Auto-completed — pending reached 0', '');
  }
}
function addProductionLine(payload) {
  const startReading = Number(payload.startReading) || 0;
  const endReading = Number(payload.endReading) || 0;
  if (endReading < startReading) throw new Error('End Reading cannot be less than Start Reading.');
  const totalReading = endReading - startReading;

  const sheet = getLoomSS_().getSheetByName('JQ_Production_Lines');
  const map = getHeaderMap_(sheet);
  let resolvedJobId = payload.jobId || '';
  if (!resolvedJobId) {
    const active = getActiveJobForLoom_(payload.loomNumber);
    if (active && active.ioNo === payload.ioNo && active.skuNo === payload.skuNo) resolvedJobId = active.jobId;
  }
  const row = [
    new Date(), toSheetDate_(payload.date), payload.loomNumber, payload.shift, payload.ioNo, payload.skuNo,
    payload.color, payload.size, payload.category, payload.actualQty,
    startReading, endReading, totalReading, payload.reason || '', payload.planLineId || ''
  ];
  if ('Job ID' in map) row.push(resolvedJobId);
  if ('Merchant' in map) { const jqRow = getJQRows_().find(r => r.ioNo === payload.ioNo && r.skuNo === payload.skuNo); row.push(jqRow ? jqRow.merchant : ''); }
  if ('Operator' in map) row.push(payload.operator || '');
  sheet.appendRow(row);
  invalidateSheetCache_('JQ_Production_Lines');
  checkAndCompleteJob_(resolvedJobId);
  return { success: true, totalReading: totalReading };
}

function getProductionLinesForShift(dateStr, shift, loomNumber) {
  const { map, rows } = getSheetData_('JQ_Production_Lines');
  if (!rows.length) return [];
  return rows.filter(r => formatDate_(r[map['Date']]) === dateStr && r[map['Shift']] === shift && String(r[map['Loom Number']]) === String(loomNumber))
    .map(r => ({ ioNo: r[map['IO No']], skuNo: r[map['SKU No']], actualQty: r[map['Actual Qty (Pcs)']],
      startReading: r[map['Start Reading']], endReading: r[map['End Reading']], totalReading: r[map['Total Reading']],
      merchant: 'Merchant' in map ? r[map['Merchant']] : '', planLineId: r[map['Plan Line ID']] }));
}

// Used by Production Entry — the active job on a loom, however many days
// it's been running, plus the auto-continuity Start Reading.
function getActiveJobForProductionEntry(loomNumber) {
  const job = getActiveJobForLoom_(loomNumber);
  if (!job) return null;
  const pending = getJobPending(job.jobId) || {};
  return Object.assign({}, job, pending, { nextStartReading: getLastEndReading_(loomNumber) });
}

// ------------------------------------------------------------
// SCHEDULE OVERRIDES & LOAD
// ------------------------------------------------------------
function setScheduleOverride(ioNo, skuNo, action, targetWeekStart, remarks, setBy) {
  const sheet = getLoomSS_().getSheetByName('JQ_Plan_Schedule');
  sheet.appendRow([new Date(), ioNo, skuNo, action, targetWeekStart ? toSheetDate_(targetWeekStart) : '', remarks || '', setBy || '']);
  return { success: true };
}
function getScheduleOverrides_() {
  const { map: hmap, rows } = getSheetData_('JQ_Plan_Schedule');
  const map = {};
  rows.forEach(r => { map[r[hmap['IO No']] + '|' + r[hmap['SKU No']]] = { action: r[hmap['Action']], targetWeekStart: r[hmap['Target Week Start (Reschedule only)']] }; });
  return map;
}
function bump_(map, key, sqm, pcs) {
  const k = key || 'Unspecified';
  if (!map[k]) map[k] = { sqm: 0, pcs: 0 };
  map[k].sqm += sqm; map[k].pcs += pcs;
}
let _doneByIOSKUCache_ = null;
function getDoneByIOSKU_() {
  if (_doneByIOSKUCache_) return _doneByIOSKUCache_;
  const { map, rows } = getSheetData_('JQ_Production_Lines');
  const sqmLookup = {};
  getJQRows_().forEach(r => { sqmLookup[r.ioNo + '|' + r.skuNo] = r.sqmPerPiece; });
  const done = {};
  rows.forEach(r => {
    const key = r[map['IO No']] + '|' + r[map['SKU No']];
    const qty = Number(r[map['Actual Qty (Pcs)']]) || 0;
    if (!done[key]) done[key] = { donePcs: 0, doneSqm: 0 };
    done[key].donePcs += qty; done[key].doneSqm += qty * (sqmLookup[key] || 0);
  });
  _doneByIOSKUCache_ = done;
  return done;
}
function getLoadForRange_(startDateStr, endDateStr) {
  const rows = getActiveJQRows_();
  const overrides = getScheduleOverrides_();
  const start = parseDate_(startDateStr), end = parseDate_(endDateStr);
  let totalSqm = 0, totalPcs = 0;
  const doneMap = getDoneByIOSKU_();
  const byCategory = {}, byBuyer = {}, byMerchant = {};
  rows.forEach(r => {
    const key = r.ioNo + '|' + r.skuNo;
    const override = overrides[key];
    if (override && override.action === 'Outsource') return;
    let bucketDate = r.plannedFinish ? parseDate_(r.plannedFinish) : null;
    if (override && override.action === 'Reschedule' && override.targetWeekStart) bucketDate = parseDate_(override.targetWeekStart);
    if (!bucketDate || bucketDate < start || bucketDate > end) return;
    totalSqm += r.totalSqmNeeded; totalPcs += r.qty;
    bump_(byCategory, r.category, r.totalSqmNeeded, r.qty);
    bump_(byBuyer, r.buyer, r.totalSqmNeeded, r.qty);
    bump_(byMerchant, r.merchant, r.totalSqmNeeded, r.qty);
  });
  let doneSqm = 0, donePcs = 0;
  rows.forEach(r => { const d = doneMap[r.ioNo + '|' + r.skuNo]; if (d) { doneSqm += d.doneSqm; donePcs += d.donePcs; } });
  return { totalSqm, totalPcs, doneSqm, donePcs, pendingSqm: Math.max(0, totalSqm - doneSqm), pendingPcs: Math.max(0, totalPcs - donePcs), byCategory, byBuyer, byMerchant };
}

// ------------------------------------------------------------
// CAPACITY — same holiday/Sunday-half-day rule as Circular Knitting
// ------------------------------------------------------------
function getHolidaySet_() {
  const { map, rows } = getSheetData_('JQ_Holidays');
  const set = {};
  rows.forEach(r => { set[formatDate_(r[map['Date']])] = true; });
  return set;
}
function getDownSet_() {
  const { map, rows } = getSheetData_('JQ_Shift_Checkpoint');
  const set = {};
  rows.forEach(r => {
    const type = r[map['Checkpoint Type']];
    if (type !== 'DayStart' && type !== 'NightStart') return;
    const dateStr = formatDate_(r[map['Date']]);
    const shift = type === 'DayStart' ? 'Day' : 'Night';
    try { JSON.parse(r[map['Down Looms Details']] || '[]').forEach(x => { set[dateStr + '|' + shift + '|' + String(x.loomNumber)] = true; }); } catch (e) {}
  });
  return set;
}
function getExpectedShiftCapacity_(dateStr, shift, loomCap12hr, holidaySet) {
  if (holidaySet[dateStr]) return 0;
  const d = parseDate_(dateStr);
  if (d && d.getDay() === 0 && shift === 'Day') return loomCap12hr * (5 / 12);
  return loomCap12hr;
}
function isLoomDownForShift_(dateStr, shift, loomNumber, downSet) { return !!downSet[dateStr + '|' + shift + '|' + String(loomNumber)]; }
function getRangeCapacity_(startDateStr, endDateStr, looms) {
  let gross = 0, downLoss = 0;
  const downSet = getDownSet_(), holidaySet = getHolidaySet_();
  let cursor = parseDate_(startDateStr);
  const end = parseDate_(endDateStr);
  while (cursor <= end) {
    const dStr = formatDate_(cursor);
    looms.forEach(m => {
      ['Day', 'Night'].forEach(shift => {
        const expected = getExpectedShiftCapacity_(dStr, shift, Number(m.capacity12hr), holidaySet);
        gross += expected;
        if (expected > 0 && isLoomDownForShift_(dStr, shift, m.loomNumber, downSet)) downLoss += expected;
      });
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return { gross, downLoss };
}
function getCapacitySummary(startDateStr, endDateStr) {
  const looms = getLoomMaster();
  const cap = getRangeCapacity_(startDateStr, endDateStr, looms);
  const netCapacity = cap.gross - cap.downLoss;
  const load = getLoadForRange_(startDateStr, endDateStr);
  const start = parseDate_(startDateStr), end = parseDate_(endDateStr);
  const days = Math.max(1, Math.round((end - start) / 86400000) + 1);
  return { days, grossCapacitySqm: cap.gross, downCapacityLossSqm: cap.downLoss, netCapacitySqm: netCapacity,
    demandSqm: load.totalSqm, demandPcs: load.totalPcs, doneSqm: load.doneSqm, donePcs: load.donePcs,
    pendingSqm: load.pendingSqm, pendingPcs: load.pendingPcs, byCategory: load.byCategory, byBuyer: load.byBuyer, byMerchant: load.byMerchant,
    status: load.totalSqm > netCapacity ? 'OVER' : 'UNDER', overUnderSqm: load.totalSqm - netCapacity };
}
function getISOWeekNumber_(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}
function getWeeklyLoadForecast(numWeeks, startDateStr) {
  const count = Math.min(26, Math.max(4, Number(numWeeks) || 12));
  const weeks = [];
  let cursor = startDateStr ? parseDate_(startDateStr) : getWeekBounds_(new Date()).start;
  for (let i = 0; i < count; i++) {
    const weekStart = new Date(cursor); const weekEnd = new Date(cursor); weekEnd.setDate(weekEnd.getDate() + 6);
    const startStr = formatDate_(weekStart), endStr = formatDate_(weekEnd);
    const summary = getCapacitySummary(startStr, endStr);
    weeks.push(Object.assign({ weekStart: startStr, weekEnd: endStr, weekNumber: getISOWeekNumber_(weekStart), isCurrentWeek: i === 0 }, summary));
    cursor.setDate(cursor.getDate() + 7);
  }
  return weeks;
}
function getForecastWeekDetail(startDateStr, endDateStr) {
  const rows = getActiveJQRows_();
  const overrides = getScheduleOverrides_();
  const doneMap = getDoneByIOSKU_();
  const start = parseDate_(startDateStr), end = parseDate_(endDateStr);
  const result = [];
  rows.forEach(r => {
    const key = r.ioNo + '|' + r.skuNo;
    const override = overrides[key];
    const isOutsourced = override && override.action === 'Outsource';
    let bucketDate = r.plannedFinish ? parseDate_(r.plannedFinish) : null;
    if (override && override.action === 'Reschedule' && override.targetWeekStart) bucketDate = parseDate_(override.targetWeekStart);
    if (!bucketDate || bucketDate < start || bucketDate > end) return;
    const done = doneMap[key] || { donePcs: 0, doneSqm: 0 };
    result.push({ ioNo: r.ioNo, skuNo: r.skuNo, buyer: r.buyer, merchant: r.merchant, category: r.category, color: r.color, size: r.size,
      plannedFinish: formatDate_(bucketDate), plannedPcs: r.qty, plannedSqm: r.totalSqmNeeded, donePcs: done.donePcs, doneSqm: done.doneSqm,
      pendingPcs: Math.max(0, r.qty - done.donePcs), pendingSqm: Math.max(0, r.totalSqmNeeded - done.doneSqm),
      outsourced: isOutsourced, rescheduled: !!(override && override.action === 'Reschedule') });
  });
  return result;
}
function getSqmDetailRows(startDateStr, endDateStr, groupBy, groupKey) {
  const rows = getActiveJQRows_();
  const doneMap = getDoneByIOSKU_();
  const start = startDateStr ? parseDate_(startDateStr) : null;
  const end = endDateStr ? parseDate_(endDateStr) : null;
  return rows.filter(r => {
    if (start || end) { const d = r.plannedFinish ? parseDate_(r.plannedFinish) : null; if (!d) return false; if (start && d < start) return false; if (end && d > end) return false; }
    if (groupBy && groupKey) {
      if (groupBy === 'category' && r.category !== groupKey) return false;
      if (groupBy === 'buyer' && r.buyer !== groupKey) return false;
      if (groupBy === 'merchant' && r.merchant !== groupKey) return false;
      if (groupBy === 'io' && r.ioNo !== groupKey) return false;
    }
    return true;
  }).map(r => {
    const done = doneMap[r.ioNo + '|' + r.skuNo] || { donePcs: 0, doneSqm: 0 };
    return { ioNo: r.ioNo, skuNo: r.skuNo, buyer: r.buyer, merchant: r.merchant, category: r.category, color: r.color, size: r.size,
      plannedFinish: r.plannedFinish, plannedPcs: r.qty, plannedSqm: r.totalSqmNeeded, donePcs: done.donePcs, doneSqm: done.doneSqm,
      pendingPcs: Math.max(0, r.qty - done.donePcs), pendingSqm: Math.max(0, r.totalSqmNeeded - done.doneSqm) };
  });
}

// ------------------------------------------------------------
// DASHBOARD & BOOTSTRAP
// ------------------------------------------------------------
function getDashboardData() {
  const today = formatDate_(new Date());
  const looms = getLoomMaster();
  const shiftStatus = getShiftCheckpointStatus(today, 'Day');
  const downSet = {};
  (shiftStatus.downLoomsToday || []).forEach(d => { downSet[Number(d.loomNumber)] = d.reason || 'Reported Down'; });

  const loomStatus = looms.map(m => {
    const isDown = !!downSet[m.loomNumber];
    const dayProd = getProductionLinesForShift(today, 'Day', m.loomNumber);
    const nightProd = getProductionLinesForShift(today, 'Night', m.loomNumber);
    const producedQty = dayProd.concat(nightProd).reduce((s, r) => s + (Number(r.actualQty) || 0), 0);
    const activeJob = getActiveJobForLoom_(m.loomNumber);
    const jobPending = activeJob ? getJobPending(activeJob.jobId) : null;
    const displayIO = activeJob ? (activeJob.ioNo + ' / ' + activeJob.skuNo) : null;
    return {
      loomNumber: m.loomNumber, width: m.width, capacity12hr: m.capacity12hr,
      status: isDown ? 'DOWN' : (activeJob ? 'RUNNING' : 'NO PLAN'),
      downReason: downSet[m.loomNumber] || '', dayPlan: displayIO, nightPlan: displayIO, producedTodayPcs: producedQty,
      activeJob: activeJob ? { jobId: activeJob.jobId, ioNo: activeJob.ioNo, skuNo: activeJob.skuNo, startDate: activeJob.startDate,
        targetQty: activeJob.targetQty, pendingQty: jobPending ? jobPending.pendingQty : activeJob.targetQty } : null
    };
  });

  const weekBounds = getWeekBounds_(new Date());
  const weekly = getCapacitySummary(formatDate_(weekBounds.start), formatDate_(weekBounds.end));
  const scorecard = getScorecardData();
  return { looms: loomStatus, today: today, weekly: weekly, scorecard: scorecard, shiftStatus: shiftStatus };
}

function getBootstrapData() {
  return { looms: getLoomMaster(), ioList: getIOList(), operators: getOperatorList(), dashboard: getDashboardData(), jobsOverview: getJobsOverview() };
}

// ------------------------------------------------------------
// COSTING REPORT — Production + Manpower + Summary only.
// No Tools/Faults table — jacquard has no fault-count data to cost.
// ------------------------------------------------------------
function getCostingReport(startDateStr, endDateStr) {
  const looms = getLoomMaster();
  const dates = [];
  let cursor = parseDate_(startDateStr);
  const end = parseDate_(endDateStr);
  while (cursor <= end) { dates.push(formatDate_(cursor)); cursor.setDate(cursor.getDate() + 1); }

  const sqmLookup = {};
  getJQRows_().forEach(r => { sqmLookup[r.ioNo + '|' + r.skuNo] = r.sqmPerPiece; });

  const { map: prodMap, rows: prodRows } = getSheetData_('JQ_Production_Lines');
  const prodByLoomDate = {};
  looms.forEach(m => { prodByLoomDate[m.loomNumber] = {}; dates.forEach(d => prodByLoomDate[m.loomNumber][d] = { dayPcs:0, daySqm:0, nightPcs:0, nightSqm:0 }); });

  prodRows.forEach(r => {
    const dStr = formatDate_(r[prodMap['Date']]);
    if (dates.indexOf(dStr) === -1) return;
    const shift = r[prodMap['Shift']]; const mNum = r[prodMap['Loom Number']];
    const qty = Number(r[prodMap['Actual Qty (Pcs)']]) || 0;
    const key = r[prodMap['IO No']] + '|' + r[prodMap['SKU No']];
    const sqm = qty * (sqmLookup[key] || 0);
    if (prodByLoomDate[mNum] && prodByLoomDate[mNum][dStr]) {
      const b = prodByLoomDate[mNum][dStr];
      if (shift === 'Day') { b.dayPcs += qty; b.daySqm += sqm; } else { b.nightPcs += qty; b.nightSqm += sqm; }
    }
  });

  const { map: chkMap, rows: chkRows } = getSheetData_('JQ_Shift_Checkpoint');
  const manpowerByDate = {};
  dates.forEach(d => { manpowerByDate[d] = { Day: {}, Night: {} }; });
  chkRows.forEach(r => {
    const dStr = formatDate_(r[chkMap['Date']]);
    if (dates.indexOf(dStr) === -1) return;
    const type = r[chkMap['Checkpoint Type']];
    if (type !== 'DayStart' && type !== 'NightStart') return;
    const shift = type === 'DayStart' ? 'Day' : 'Night';
    let breakdown = [];
    if ('Headcount Breakdown' in chkMap) { try { breakdown = JSON.parse(r[chkMap['Headcount Breakdown']] || '[]'); } catch (e) {} }
    breakdown.forEach(b => { const d = b.designation || 'Unspecified'; manpowerByDate[dStr][shift][d] = (manpowerByDate[dStr][shift][d] || 0) + (Number(b.count) || 0); });
  });

  const { map: rateMap, rows: rateRows } = getSheetData_('JQ_Cost_Rates');
  const rates = {};
  rateRows.forEach(r => { rates[String(r[rateMap['Name']]).trim()] = Number(r[rateMap['Rate']]) || 0; });

  return { dates: dates, looms: looms, production: prodByLoomDate, manpower: manpowerByDate, rates: rates };
}

// ------------------------------------------------------------
// EFFICIENCY & HISTORY
// ------------------------------------------------------------
const EFFICIENCY_OK_THRESHOLD = 0.90;
function getShiftEfficiencyRows(startDateStr, endDateStr) {
  const looms = getLoomMaster();
  const { map, rows } = getSheetData_('JQ_Production_Lines');
  const sqmLookup = {};
  getJQRows_().forEach(r => { sqmLookup[r.ioNo + '|' + r.skuNo] = r.sqmPerPiece; });
  const producedMap = {};
  rows.forEach(r => {
    const dateStr = formatDate_(r[map['Date']]);
    if (dateStr < startDateStr || dateStr > endDateStr) return;
    const key = dateStr + '|' + r[map['Shift']] + '|' + r[map['Loom Number']];
    const sqmPerPiece = sqmLookup[r[map['IO No']] + '|' + r[map['SKU No']]] || 0;
    producedMap[key] = (producedMap[key] || 0) + (Number(r[map['Actual Qty (Pcs)']]) || 0) * sqmPerPiece;
  });
  const out = [];
  const downSet = getDownSet_(), holidaySet = getHolidaySet_();
  let cursor = parseDate_(startDateStr);
  const end = parseDate_(endDateStr);
  while (cursor <= end) {
    const dStr = formatDate_(cursor);
    looms.forEach(m => {
      ['Day', 'Night'].forEach(shift => {
        const expected = getExpectedShiftCapacity_(dStr, shift, Number(m.capacity12hr), holidaySet);
        if (expected === 0) return;
        const down = isLoomDownForShift_(dStr, shift, m.loomNumber, downSet);
        const key = dStr + '|' + shift + '|' + m.loomNumber;
        const produced = producedMap[key] || 0;
        let status, pct;
        if (down) { status = 'DOWN'; pct = null; } else { pct = (produced / expected) * 100; status = pct >= EFFICIENCY_OK_THRESHOLD * 100 ? 'OK' : 'NOT OK'; }
        out.push({ date: dStr, shift: shift, loomNumber: m.loomNumber, expectedSqm: expected, producedSqm: produced, efficiencyPct: pct, status: status });
      });
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

function getHistory(startDateStr, endDateStr) {
  const ss = getLoomSS_();
  const chkSheet = ss.getSheetByName('JQ_Shift_Checkpoint');
  const planSheet = ss.getSheetByName('JQ_Plan_Lines');
  const prodSheet = ss.getSheetByName('JQ_Production_Lines');
  const samplePlanSheet = ss.getSheetByName('JQ_Sampling_Plan');
  const sampleProdSheet = ss.getSheetByName('JQ_Sampling_Production');

  const checkpoints = readRangeRows_(chkSheet, startDateStr, endDateStr, r => ({
    date: r.Date, shift: r.Shift, type: r['Checkpoint Type'], supervisor: r['Supervisor / Incharge'],
    operatorsPresent: r['Operators Present'], yellowLineClear: r['Yellow Line Clear'], workingCount: r['Working Looms Count'],
    floorPhotos: (r['Floor Photos (URLs)'] || '').split(',').filter(x => x)
  }));
  const planLines = readRangeRows_(planSheet, startDateStr, endDateStr, r => ({
    date: r.Date, loomNumber: r['Loom Number'], shift: r.Shift, ioNo: r['IO No'], skuNo: r['SKU No'],
    plannedQty: r['Planned Qty (Pcs)'], plannedSqm: r['Planned Sqm']
  }));
  const prodLines = readRangeRows_(prodSheet, startDateStr, endDateStr, r => ({
    date: r.Date, loomNumber: r['Loom Number'], shift: r.Shift, ioNo: r['IO No'], skuNo: r['SKU No'],
    actualQty: r['Actual Qty (Pcs)'], startReading: r['Start Reading'], endReading: r['End Reading'],
    totalReading: r['Total Reading'], operator: r['Operator'] || ''
  }));
  const samplingPlans = readRangeRows_(samplePlanSheet, startDateStr, endDateStr, r => ({
    date: r.Date, loomNumber: r['Loom Number'], shift: r.Shift, pdNo: r['PD No'], clientName: r['Client Name'],
    itemDetails: r['Item Details'], size: r.Size, samplingQty: r['Sampling Qty'], color: r.Color, samplingSqm: r['Sampling Sqm'] || 0
  }));
  const samplingProduction = readRangeRows_(sampleProdSheet, startDateStr, endDateStr, r => ({
    date: r.Date, loomNumber: r['Loom Number'], shift: r.Shift, pdNo: r['PD No'], actualQty: r['Actual Qty'], samplingSqm: r['Sampling Sqm'] || 0
  }));

  return { checkpoints, planLines, prodLines, samplingPlans, samplingProduction, efficiency: getShiftEfficiencyRows(startDateStr, endDateStr) };
}
function readRangeRows_(sheet, startDateStr, endDateStr, mapper) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  const map = getHeaderMap_(sheet);
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  const out = [];
  data.forEach(r => {
    const dateStr = formatDate_(r[map['Date']]);
    if (dateStr < startDateStr || dateStr > endDateStr) return;
    const obj = {}; Object.keys(map).forEach(h => { obj[h] = r[map[h]]; }); obj.Date = dateStr;
    out.push(mapper(obj));
  });
  return out;
}

// ------------------------------------------------------------
// SAMPLING — identical to Circular Knitting
// ------------------------------------------------------------
function calcSamplingSqm_(sizeStr, qty) {
  if (!sizeStr) return 0;
  const parts = String(sizeStr).split(/x/i).map(p => parseFloat(p.trim())).filter(p => !isNaN(p));
  const q = Number(qty) || 0;
  if (parts.length === 2) { const l = parts[0]/100, w = parts[1]/100; return l * w * q; }
  if (parts.length === 3) { const l = parts[0]/100, w = parts[1]/100, h = parts[2]/100; return (l*w + 2*h*(l+w)) * q; }
  return 0;
}
function generatePDNo_() {
  const { map, rows } = getSheetData_('JQ_Sampling_Plan');
  let maxNum = 0;
  rows.forEach(r => { const m = String(r[map['PD No']] || '').match(/(\d+)$/); if (m) maxNum = Math.max(maxNum, Number(m[1])); });
  return 'PD-' + String(maxNum + 1).padStart(4, '0');
}
function addSamplingPlan(payload) {
  const sheet = getLoomSS_().getSheetByName('JQ_Sampling_Plan');
  const pdNo = (payload.pdNo && payload.pdNo.trim()) ? payload.pdNo.trim() : generatePDNo_();
  const samplingId = Utilities.getUuid();
  const sqm = calcSamplingSqm_(payload.size, payload.samplingQty);
  const map = getHeaderMap_(sheet);
  const row = [new Date(), pdNo, toSheetDate_(payload.date), payload.shift, payload.loomNumber,
    payload.clientName || '', payload.itemDetails || '', payload.size || '', payload.samplingQty || 0, payload.color || '', payload.remarks || '', samplingId];
  if ('Sampling Sqm' in map) row.push(sqm);
  sheet.appendRow(row);
  invalidateSheetCache_('JQ_Sampling_Plan');
  return { success: true, pdNo: pdNo, samplingId: samplingId, sqm: sqm };
}
function getSamplingPlansForShift(dateStr, shift, loomNumber) {
  const { map, rows } = getSheetData_('JQ_Sampling_Plan');
  return rows.filter(r => formatDate_(r[map['Date']]) === dateStr && r[map['Shift']] === shift && String(r[map['Loom Number']]) === String(loomNumber))
    .map(r => ({ samplingId: r[map['Sampling ID']], pdNo: r[map['PD No']], clientName: r[map['Client Name']], itemDetails: r[map['Item Details']],
      size: r[map['Size']], samplingQty: r[map['Sampling Qty']], color: r[map['Color']], remarks: r[map['Remarks']],
      samplingSqm: 'Sampling Sqm' in map ? r[map['Sampling Sqm']] : 0 }));
}
function addSamplingProduction(payload) {
  const { map: planMap, rows: planRows } = getSheetData_('JQ_Sampling_Plan');
  const planRow = planRows.find(r => r[planMap['Sampling ID']] === payload.samplingId);
  const size = planRow ? planRow[planMap['Size']] : '';
  const sqm = calcSamplingSqm_(size, payload.actualQty);
  const sheet = getLoomSS_().getSheetByName('JQ_Sampling_Production');
  const map = getHeaderMap_(sheet);
  const row = [new Date(), toSheetDate_(payload.date), payload.shift, payload.loomNumber, payload.pdNo, payload.samplingId || '', payload.actualQty || 0, payload.remarks || ''];
  if ('Sampling Sqm' in map) row.push(sqm);
  sheet.appendRow(row);
  invalidateSheetCache_('JQ_Sampling_Production');
  return { success: true, sqm: sqm };
}
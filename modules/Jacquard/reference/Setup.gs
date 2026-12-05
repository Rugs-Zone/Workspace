/**
 * ============================================================
 * JACQUARD DASHBOARD — ONE-TIME SETUP
 * ============================================================
 * Same architecture as Circular Knitting, adapted for 7 looms and
 * meter-reading production instead of fault-count tracking.
 *
 * BEFORE RUNNING: set LOOM_SPREADSHEET_ID below to a NEW blank
 * spreadsheet's ID.
 * ============================================================
 */

const LOOM_SPREADSHEET_ID = "1rXSNxFC9bBFsnR3EyjOHvhI823jbxhSqnQ02_hE-CZc";

function runSetup() {
  const ss = SpreadsheetApp.openById(LOOM_SPREADSHEET_ID);

  // 1. Loom_Master — 7 looms. Capacity left at 0; fill in later.
  let lm = ss.getSheetByName('Loom_Master');
  if (!lm) lm = ss.insertSheet('Loom_Master');
  lm.clear();
  lm.appendRow(['Loom Number', 'Width', 'Capacity Sq Mtr (12 Hr)', 'Max Colors']);
  for (let i = 1; i <= 7; i++) lm.appendRow([i, 0, 0, 0]);
  lm.setFrozenRows(1);

  // 2. JQ_Shift_Checkpoint
  let chk = ss.getSheetByName('JQ_Shift_Checkpoint');
  if (!chk) chk = ss.insertSheet('JQ_Shift_Checkpoint');
  if (chk.getLastRow() === 0) {
    chk.appendRow([
      'Timestamp', 'Date', 'Shift', 'Checkpoint Type', 'Supervisor / Incharge',
      'Operators Present', 'Yellow Line Clear', 'Working Looms Count',
      'Down Looms Details', 'Floor Photos (URLs)', 'Checkpoint ID', 'Headcount Breakdown'
    ]);
    chk.setFrozenRows(1);
  }

  // 3. JQ_Plan_Lines
  let planLines = ss.getSheetByName('JQ_Plan_Lines');
  if (!planLines) planLines = ss.insertSheet('JQ_Plan_Lines');
  if (planLines.getLastRow() === 0) {
    planLines.appendRow([
      'Timestamp', 'Date', 'Loom Number', 'Shift', 'IO No', 'SKU No', 'Color', 'Size',
      'Category', 'Planned Qty (Pcs)', 'Planned Sqm', 'Line ID', 'Job ID', 'Merchant'
    ]);
    planLines.setFrozenRows(1);
  }

  // 4. JQ_Production_Lines — reading-based, NO fault-count columns
  let prodLines = ss.getSheetByName('JQ_Production_Lines');
  if (!prodLines) prodLines = ss.insertSheet('JQ_Production_Lines');
  if (prodLines.getLastRow() === 0) {
    prodLines.appendRow([
      'Timestamp', 'Date', 'Loom Number', 'Shift', 'IO No', 'SKU No', 'Color', 'Size', 'Category',
      'Actual Qty (Pcs)', 'Start Reading', 'End Reading', 'Total Reading',
      'Reason', 'Plan Line ID', 'Job ID', 'Merchant', 'Operator'
    ]);
    prodLines.setFrozenRows(1);
  }

  // 5. JQ_Plan_Schedule
  let sched = ss.getSheetByName('JQ_Plan_Schedule');
  if (!sched) sched = ss.insertSheet('JQ_Plan_Schedule');
  if (sched.getLastRow() === 0) {
    sched.appendRow(['Timestamp', 'IO No', 'SKU No', 'Action', 'Target Week Start (Reschedule only)', 'Remarks', 'Set By']);
    sched.setFrozenRows(1);
  }

  // 6. JQ_Loom_Jobs
  let jobs = ss.getSheetByName('JQ_Loom_Jobs');
  if (!jobs) jobs = ss.insertSheet('JQ_Loom_Jobs');
  if (jobs.getLastRow() === 0) {
    jobs.appendRow([
      'Job ID', 'Loom Number', 'IO No', 'SKU No', 'Color', 'Size', 'Category',
      'Target Qty (Pcs)', 'Target Sqm', 'Start Date', 'Status', 'Transferred To Loom',
      'Created By', 'Notes', 'Last Updated'
    ]);
    jobs.setFrozenRows(1);
  }

  // 7. JQ_Holidays — same dates as Circular Knitting
  let hol = ss.getSheetByName('JQ_Holidays');
  if (!hol) hol = ss.insertSheet('JQ_Holidays');
  if (hol.getLastRow() === 0) {
    hol.appendRow(['Date', 'Name']);
    [['2026-01-26','Republic Day'],['2026-08-15','Independence Day'],['2026-10-02','Gandhi Jayanti'],
     ['2026-10-20','Holiday'],['2026-11-09','Holiday'],['2026-11-10','Holiday'],['2026-11-11','Holiday']]
      .forEach(r => hol.appendRow(r));
    hol.setFrozenRows(1);
  }

  // 8. JQ_Operators
  let ops = ss.getSheetByName('JQ_Operators');
  if (!ops) ops = ss.insertSheet('JQ_Operators');
  if (ops.getLastRow() === 0) { ops.appendRow(['Name']); ops.setFrozenRows(1); }

  // 9. JQ_Sampling_Plan / JQ_Sampling_Production
  let samplePlan = ss.getSheetByName('JQ_Sampling_Plan');
  if (!samplePlan) samplePlan = ss.insertSheet('JQ_Sampling_Plan');
  if (samplePlan.getLastRow() === 0) {
    samplePlan.appendRow([
      'Timestamp', 'PD No', 'Date', 'Shift', 'Loom Number', 'Client Name',
      'Item Details', 'Size', 'Sampling Qty', 'Color', 'Remarks', 'Sampling ID', 'Sampling Sqm'
    ]);
    samplePlan.setFrozenRows(1);
  }
  let sampleProd = ss.getSheetByName('JQ_Sampling_Production');
  if (!sampleProd) sampleProd = ss.insertSheet('JQ_Sampling_Production');
  if (sampleProd.getLastRow() === 0) {
    sampleProd.appendRow(['Timestamp', 'Date', 'Shift', 'Loom Number', 'PD No', 'Sampling ID', 'Actual Qty', 'Remarks', 'Sampling Sqm']);
    sampleProd.setFrozenRows(1);
  }

  // 10. JQ_Cost_Rates — designations only; no tool rates (no fault tracking here)
  let rates = ss.getSheetByName('JQ_Cost_Rates');
  if (!rates) rates = ss.insertSheet('JQ_Cost_Rates');
  if (rates.getLastRow() === 0) {
    rates.appendRow(['Type', 'Name', 'Rate', 'Notes']);
    [['Designation','Incharge',0,'Daily rate'],['Designation','Assistant',0,'Daily rate'],
     ['Designation','Operator',0,'Daily rate'],['Designation','Mendor',0,'Daily rate']]
      .forEach(r => rates.appendRow(r));
    rates.setFrozenRows(1);
  }

  // 11. Drive folder for photos
  const props = PropertiesService.getScriptProperties();
  let folderId = props.getProperty('JQ_PHOTO_FOLDER_ID');
  if (!folderId) {
    const folder = DriveApp.createFolder('JQ_Compliance_Photos_' + new Date().getTime());
    folderId = folder.getId();
    props.setProperty('JQ_PHOTO_FOLDER_ID', folderId);
  }

  Logger.log('Jacquard setup complete. Loom_Master rows: ' + (lm.getLastRow() - 1) + ' (should be 7).');
}
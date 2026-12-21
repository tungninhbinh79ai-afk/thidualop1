/**
 * GOOGLE APPS SCRIPT BACKEND - HỆ THỐNG THEO DÕI & ĐÁNH GIÁ THI ĐUA
 * TRƯỜNG THPT NGUYỄN DU - TỈNH NINH BÌNH
 * Kiến trúc lưu trữ theo dòng (Row-based) trên Google Sheets
 * Tránh ghi đè đồng thời và vượt giới hạn 50.000 ký tự/ô.
 *
 * HƯỚNG DẪN TRIỂN KHAI:
 * 1. Tạo 1 Google Sheet mới, đặt tên: KHO_DU_LIEU_THI_DUA_THPT_NGUYEN_DU
 * 2. Vào Tiện ích mở rộng -> Apps Script, dán toàn bộ mã này vào Code.gs và Lưu.
 * 3. Chọn Triển khai -> Tùy chọn triển khai mới -> Ứng dụng web:
 *    - Thực thi với tư cách: Tôi (Me)
 *    - Người có quyền truy cập: Bất kỳ ai (Anyone)
 * 4. Sao chép URL kết thúc bằng /exec dán vào mục "Cấu hình Cloud Sync" trong ứng dụng (tài khoản Admin Nguyễn Thị Hồng Hạnh).
 */

const SHEET_NAMES = {
  META: 'APP_META',
  USERS: 'USERS_AUTH',
  WEEKS: 'WEEK_CONFIG',
  VIOLATIONS: 'VIOLATIONS',
  ACADEMICS: 'ACADEMICS',
  DOAN: 'DOAN_SCORES'
};

function getOrCreateSheet(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#e0ecff');
    sh.setFrozenRows(1);
  }
  return sh;
}

function initDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  getOrCreateSheet(ss, SHEET_NAMES.META, ['key', 'value', 'updatedAt', 'updatedBy']);
  getOrCreateSheet(ss, SHEET_NAMES.USERS, ['email', 'password', 'changedAt']);
  getOrCreateSheet(ss, SHEET_NAMES.WEEKS, ['schoolYear', 'weekId', 'semester', 'startDate', 'endDate', 'dutyClass', 'extraEmailsJson', 'locked', 'updatedAt', 'updatedBy']);
  getOrCreateSheet(ss, SHEET_NAMES.VIOLATIONS, ['id', 'schoolYear', 'weekId', 'date', 'session', 'cls', 'studentName', 'catKey', 'violationName', 'points', 'note', 'createdBy', 'createdAt']);
  getOrCreateSheet(ss, SHEET_NAMES.ACADEMICS, ['key', 'schoolYear', 'weekId', 'cls', 'tot', 'kha', 'tb', 'yeu', 'totalPeriods', 'noBook', 'updatedBy', 'updatedAt']);
  getOrCreateSheet(ss, SHEET_NAMES.DOAN, ['key', 'schoolYear', 'semester', 'cls', 'base', 'plus', 'minus', 'note', 'updatedBy', 'updatedAt']);
  return ss;
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function readSheetObjects(sh) {
  const data = sh.getDataRange().getValues();
  if (data.length < 2) return [];
  const headers = data[0];
  const out = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (row.every(c => c === '' || c === null)) continue;
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = row[idx]; });
    out.push(obj);
  }
  return out;
}

function doGet(e) {
  try {
    const ss = initDatabase();
    const action = (e && e.parameter && e.parameter.action) || 'pull';
    if (action === 'ping') {
      return jsonOut({ ok: true, service: 'THPT_NGUYEN_DU_THI_DUA', time: new Date().toISOString() });
    }
    const metaRows = readSheetObjects(ss.getSheetByName(SHEET_NAMES.META));
    const meta = {};
    metaRows.forEach(r => { meta[r.key] = r.value; });

    const users = readSheetObjects(ss.getSheetByName(SHEET_NAMES.USERS));
    const weeks = readSheetObjects(ss.getSheetByName(SHEET_NAMES.WEEKS));
    const violations = readSheetObjects(ss.getSheetByName(SHEET_NAMES.VIOLATIONS));
    const academics = readSheetObjects(ss.getSheetByName(SHEET_NAMES.ACADEMICS));
    const doan = readSheetObjects(ss.getSheetByName(SHEET_NAMES.DOAN));

    return jsonOut({
      ok: true,
      serverTime: new Date().toISOString(),
      meta: meta,
      users: users,
      weeks: weeks,
      violations: violations,
      academics: academics,
      doan: doan
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = initDatabase();
    const body = JSON.parse(e.postData.contents || '{}');
    const action = body.action || 'sync_all';
    const now = new Date().toISOString();

    if (action === 'sync_all' && body.payload) {
      const p = body.payload;

      // 1. META
      const shMeta = ss.getSheetByName(SHEET_NAMES.META);
      if (shMeta.getLastRow() > 1) shMeta.getRange(2, 1, shMeta.getLastRow() - 1, 4).clearContent();
      const metaEntries = [
        ['schoolYear', p.schoolYear || '2026-2027', now, body.actor || ''],
        ['activeWeekId', p.activeWeekId || '', now, body.actor || ''],
        ['monthConfig', JSON.stringify(p.monthConfig || []), now, body.actor || '']
      ];
      shMeta.getRange(2, 1, metaEntries.length, 4).setValues(metaEntries);

      // 2. USERS_AUTH
      const shUsers = ss.getSheetByName(SHEET_NAMES.USERS);
      const pwdEntries = Object.keys(p.passwords || {}).map(em => [em, p.passwords[em], now]);
      if (shUsers.getLastRow() > 1) shUsers.getRange(2, 1, shUsers.getLastRow() - 1, 3).clearContent();
      if (pwdEntries.length > 0) shUsers.getRange(2, 1, pwdEntries.length, 3).setValues(pwdEntries);

      // 3. WEEK_CONFIG
      const shWeeks = ss.getSheetByName(SHEET_NAMES.WEEKS);
      const weekRows = Object.keys(p.weekConfigs || {}).map(wid => {
        const w = p.weekConfigs[wid];
        return [p.schoolYear || '2026-2027', wid, w.semester || 'HK1', w.startDate || '', w.endDate || '', w.dutyClass || '', JSON.stringify(w.extraEmails || []), w.locked ? 'TRUE' : 'FALSE', now, body.actor || ''];
      });
      if (shWeeks.getLastRow() > 1) shWeeks.getRange(2, 1, shWeeks.getLastRow() - 1, 10).clearContent();
      if (weekRows.length > 0) shWeeks.getRange(2, 1, weekRows.length, 10).setValues(weekRows);

      // 4. VIOLATIONS
      const shViol = ss.getSheetByName(SHEET_NAMES.VIOLATIONS);
      const vRows = (p.violations || []).map(v => [
        v.id, p.schoolYear || '2026-2027', v.weekId, v.date, v.session, v.cls, v.studentName, v.catKey, v.violationName, Number(v.points || 0), v.note || '', v.createdBy || '', v.createdAt || now
      ]);
      if (shViol.getLastRow() > 1) shViol.getRange(2, 1, shViol.getLastRow() - 1, 13).clearContent();
      if (vRows.length > 0) shViol.getRange(2, 1, vRows.length, 13).setValues(vRows);

      // 5. ACADEMICS
      const shAcad = ss.getSheetByName(SHEET_NAMES.ACADEMICS);
      const aRows = [];
      Object.keys(p.academics || {}).forEach(wid => {
        const byCls = p.academics[wid] || {};
        Object.keys(byCls).forEach(cls => {
          const a = byCls[cls];
          aRows.push([wid + '_' + cls, p.schoolYear || '2026-2027', wid, cls, Number(a.tot || 0), Number(a.kha || 0), Number(a.tb || 0), Number(a.yeu || 0), Number(a.totalPeriods || 29), a.noBook ? 'TRUE' : 'FALSE', a.updatedBy || '', a.updatedAt || now]);
        });
      });
      if (shAcad.getLastRow() > 1) shAcad.getRange(2, 1, shAcad.getLastRow() - 1, 12).clearContent();
      if (aRows.length > 0) shAcad.getRange(2, 1, aRows.length, 12).setValues(aRows);

      // 6. DOAN_SCORES
      const shDoan = ss.getSheetByName(SHEET_NAMES.DOAN);
      const dRows = [];
      ['HK1', 'HK2'].forEach(sem => {
        const byCls = (p.doanScores && p.doanScores[sem]) || {};
        Object.keys(byCls).forEach(cls => {
          const d = byCls[cls];
          dRows.push([sem + '_' + cls, p.schoolYear || '2026-2027', sem, cls, Number(d.base ?? 100), Number(d.plus || 0), Number(d.minus || 0), d.note || '', body.actor || '', now]);
        });
      });
      if (shDoan.getLastRow() > 1) shDoan.getRange(2, 1, shDoan.getLastRow() - 1, 10).clearContent();
      if (dRows.length > 0) shDoan.getRange(2, 1, dRows.length, 10).setValues(dRows);

      return jsonOut({ ok: true, syncedAt: now, counts: { violations: vRows.length, academics: aRows.length, weeks: weekRows.length } });
    }

    return jsonOut({ ok: false, error: 'Unsupported action: ' + action });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

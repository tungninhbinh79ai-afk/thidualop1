/**
 * GOOGLE APPS SCRIPT BACKEND (V3.1 — READ-MERGE-WRITE)
 * HỆ THỐNG THEO DÕI VÀ ĐÁNH GIÁ THI ĐUA CÁC LỚP — TRƯỜNG THPT NGUYỄN DU
 * - Đặt initDatabase() lên đầu để nhấn "Chạy" trong Apps Script không bao giờ bị lỗi.
 * - Hợp nhất dữ liệu thông minh (Read-Merge-Write) theo ID & thời gian cập nhật,
 *   tránh mất dữ liệu khi nhiều thiết bị cùng đăng nhập và ghi nhận đồng thời.
 */

const SHEET_NAMES = {
  META: 'APP_META',
  USERS: 'USERS_AUTH',
  WEEKS: 'WEEK_CONFIG',
  VIOLATIONS: 'VIOLATIONS',
  ACADEMICS: 'ACADEMICS',
  DOAN: 'DOAN_SCORES'
};

/**
 * Hàm khởi tạo CSDL (đặt đầu tiên để bấm "Chạy" trực tiếp kiểm tra tạo 6 sheet ngay)
 */
function initDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Không tìm thấy Google Sheets! Hãy mở Apps Script từ trong file Google Sheets (Tiện ích mở rộng -> Apps Script).');
  }
  getOrCreateSheet(ss, SHEET_NAMES.META, ['key', 'value', 'updatedAt', 'updatedBy']);
  getOrCreateSheet(ss, SHEET_NAMES.USERS, ['email', 'password', 'changedAt']);
  getOrCreateSheet(ss, SHEET_NAMES.WEEKS, ['schoolYear', 'weekId', 'semester', 'startDate', 'endDate', 'dutyClass', 'extraEmailsJson', 'locked', 'updatedAt', 'updatedBy']);
  getOrCreateSheet(ss, SHEET_NAMES.VIOLATIONS, ['id', 'schoolYear', 'weekId', 'date', 'session', 'cls', 'studentName', 'catKey', 'violationName', 'points', 'note', 'createdBy', 'createdAt']);
  getOrCreateSheet(ss, SHEET_NAMES.ACADEMICS, ['key', 'schoolYear', 'weekId', 'cls', 'tot', 'kha', 'tb', 'yeu', 'totalPeriods', 'noBook', 'bonus', 'note', 'updatedBy', 'updatedAt']);
  getOrCreateSheet(ss, SHEET_NAMES.DOAN, ['key', 'schoolYear', 'semester', 'cls', 'base', 'plus', 'minus', 'note', 'updatedBy', 'updatedAt']);
  Logger.log('Khởi tạo thành công 6 sheet CSDL cho Hệ thống Thi đua Trường THPT Nguyễn Du!');
  return ss;
}

function getOrCreateSheet(ss, name, headers) {
  const targetSs = ss || SpreadsheetApp.getActiveSpreadsheet();
  if (!targetSs) {
    throw new Error('Không tìm thấy Google Sheets đang mở.');
  }
  let sh = targetSs.getSheetByName(name);
  if (!sh) {
    sh = targetSs.insertSheet(name);
    if (headers && headers.length) {
      sh.appendRow(headers);
      sh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#e0ecff');
      sh.setFrozenRows(1);
    }
  }
  return sh;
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

function buildFullSnapshot(ss) {
  const metaRows = readSheetObjects(ss.getSheetByName(SHEET_NAMES.META));
  const meta = {};
  metaRows.forEach(r => { meta[r.key] = r.value; });
  return {
    ok: true,
    serverTime: new Date().toISOString(),
    meta: meta,
    users: readSheetObjects(ss.getSheetByName(SHEET_NAMES.USERS)),
    weeks: readSheetObjects(ss.getSheetByName(SHEET_NAMES.WEEKS)),
    violations: readSheetObjects(ss.getSheetByName(SHEET_NAMES.VIOLATIONS)),
    academics: readSheetObjects(ss.getSheetByName(SHEET_NAMES.ACADEMICS)),
    doan: readSheetObjects(ss.getSheetByName(SHEET_NAMES.DOAN))
  };
}

function doGet(e) {
  try {
    const ss = initDatabase();
    const action = (e && e.parameter && e.parameter.action) || 'pull';
    if (action === 'ping') {
      return jsonOut({ ok: true, service: 'THPT_NGUYEN_DU_THI_DUA_V3', time: new Date().toISOString() });
    }
    return jsonOut(buildFullSnapshot(ss));
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = initDatabase();
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action || 'sync_all';
    const now = new Date().toISOString();

    if (action === 'update_password' && body.email && body.password) {
      const shUsers = ss.getSheetByName(SHEET_NAMES.USERS);
      const em = String(body.email).trim().toLowerCase();
      const data = shUsers.getDataRange().getValues();
      let foundRow = -1;
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][0]).trim().toLowerCase() === em) {
          foundRow = i + 1;
          break;
        }
      }
      if (foundRow > 0) {
        shUsers.getRange(foundRow, 1, 1, 3).setValues([[em, String(body.password), now]]);
      } else {
        shUsers.appendRow([em, String(body.password), now]);
      }
      return jsonOut({ ok: true, email: em, updatedAt: now });
    }

    if (action === 'sync_all' && body.payload) {
      const p = body.payload;
      const forceReplace = Boolean(body.forceReplace);

      // 1. META
      const shMeta = ss.getSheetByName(SHEET_NAMES.META);
      const curMeta = {};
      readSheetObjects(shMeta).forEach(r => { curMeta[r.key] = r.value; });
      const newMeta = [
        ['schoolYear', p.schoolYear || curMeta.schoolYear || '2026-2027', now, body.actor || ''],
        ['activeWeekId', p.activeWeekId !== undefined ? (p.activeWeekId || '') : (curMeta.activeWeekId || ''), now, body.actor || ''],
        ['monthConfig', JSON.stringify(p.monthConfig || []), now, body.actor || '']
      ];
      if (shMeta.getLastRow() > 1) shMeta.getRange(2, 1, shMeta.getLastRow() - 1, 4).clearContent();
      shMeta.getRange(2, 1, newMeta.length, 4).setValues(newMeta);

      // 2. USERS_AUTH (Read-Merge-Write)
      const shUsers = ss.getSheetByName(SHEET_NAMES.USERS);
      const pwdMap = {};
      readSheetObjects(shUsers).forEach(u => {
        if (u.email && u.password) pwdMap[String(u.email).trim().toLowerCase()] = { pwd: String(u.password), at: String(u.changedAt || '') };
      });
      Object.keys(p.passwords || {}).forEach(em => {
        if (p.passwords[em]) pwdMap[em.toLowerCase()] = { pwd: String(p.passwords[em]), at: now };
      });
      (p.resetEmails || []).forEach(em => { delete pwdMap[String(em).toLowerCase()]; });
      const pwdEntries = Object.keys(pwdMap).map(em => [em, pwdMap[em].pwd, pwdMap[em].at || now]);
      if (shUsers.getLastRow() > 1) shUsers.getRange(2, 1, shUsers.getLastRow() - 1, 3).clearContent();
      if (pwdEntries.length > 0) shUsers.getRange(2, 1, pwdEntries.length, 3).setValues(pwdEntries);

      // 3. WEEK_CONFIG (Read-Merge-Write by weekId)
      const shWeeks = ss.getSheetByName(SHEET_NAMES.WEEKS);
      const weekMap = {};
      if (!forceReplace) {
        readSheetObjects(shWeeks).forEach(w => { if (w.weekId) weekMap[String(w.weekId)] = w; });
      }
      Object.keys(p.weekConfigs || {}).forEach(wid => {
        const w = p.weekConfigs[wid];
        weekMap[wid] = {
          schoolYear: p.schoolYear || '2026-2027', weekId: wid, semester: w.semester || 'HK1',
          startDate: w.startDate || '', endDate: w.endDate || '', dutyClass: w.dutyClass || '',
          extraEmailsJson: JSON.stringify(w.extraEmails || []), locked: w.locked ? 'TRUE' : 'FALSE',
          updatedAt: now, updatedBy: body.actor || ''
        };
      });
      const weekRows = Object.keys(weekMap).map(wid => {
        const w = weekMap[wid];
        return [w.schoolYear, w.weekId, w.semester, w.startDate, w.endDate, w.dutyClass, w.extraEmailsJson, w.locked, w.updatedAt, w.updatedBy];
      });
      if (shWeeks.getLastRow() > 1) shWeeks.getRange(2, 1, shWeeks.getLastRow() - 1, 10).clearContent();
      if (weekRows.length > 0) shWeeks.getRange(2, 1, weekRows.length, 10).setValues(weekRows);

      // 4. VIOLATIONS (Read-Merge-Write by id + explicit deletions)
      const shViol = ss.getSheetByName(SHEET_NAMES.VIOLATIONS);
      const vMap = {};
      if (!forceReplace) {
        readSheetObjects(shViol).forEach(v => { if (v.id) vMap[String(v.id)] = v; });
      }
      (p.deletedViolationIds || []).forEach(id => { delete vMap[String(id)]; });
      (p.violations || []).forEach(v => {
        vMap[String(v.id)] = {
          id: String(v.id), schoolYear: p.schoolYear || '2026-2027', weekId: v.weekId,
          date: v.date, session: v.session, cls: v.cls, studentName: v.studentName,
          catKey: v.catKey, violationName: v.violationName, points: Number(v.points || 0),
          note: v.note || '', createdBy: v.createdBy || '', createdAt: v.createdAt || now
        };
      });
      const vRows = Object.keys(vMap).map(id => {
        const v = vMap[id];
        return [v.id, v.schoolYear, v.weekId, v.date, v.session, v.cls, v.studentName, v.catKey, v.violationName, v.points, v.note, v.createdBy, v.createdAt];
      });
      if (shViol.getLastRow() > 1) shViol.getRange(2, 1, shViol.getLastRow() - 1, 13).clearContent();
      if (vRows.length > 0) shViol.getRange(2, 1, vRows.length, 13).setValues(vRows);

      // 5. ACADEMICS (Read-Merge-Write by weekId_cls, latest updatedAt wins)
      const shAcad = ss.getSheetByName(SHEET_NAMES.ACADEMICS);
      const aMap = {};
      if (!forceReplace) {
        readSheetObjects(shAcad).forEach(a => { if (a.key) aMap[String(a.key)] = a; });
      }
      Object.keys(p.academics || {}).forEach(wid => {
        const byCls = p.academics[wid] || {};
        Object.keys(byCls).forEach(cls => {
          const a = byCls[cls];
          const k = wid + '_' + cls;
          const prev = aMap[k];
          if (!prev || String(a.updatedAt || now) >= String(prev.updatedAt || '')) {
            aMap[k] = {
              key: k, schoolYear: p.schoolYear || '2026-2027', weekId: wid, cls: cls,
              tot: Number(a.tot || 0), kha: Number(a.kha || 0), tb: Number(a.tb || 0), yeu: Number(a.yeu || 0),
              totalPeriods: Number(a.totalPeriods || 29), noBook: a.noBook ? 'TRUE' : 'FALSE',
              bonus: Number(a.bonus || 0), note: String(a.note || ''),
              updatedBy: a.updatedBy || '', updatedAt: a.updatedAt || now
            };
          }
        });
      });
      const aRows = Object.keys(aMap).map(k => {
        const a = aMap[k];
        return [a.key, a.schoolYear, a.weekId, a.cls, a.tot, a.kha, a.tb, a.yeu, a.totalPeriods, a.noBook, a.bonus, a.note, a.updatedBy, a.updatedAt];
      });
      if (shAcad.getLastRow() > 1) shAcad.getRange(2, 1, shAcad.getLastRow() - 1, 14).clearContent();
      if (aRows.length > 0) shAcad.getRange(2, 1, aRows.length, 14).setValues(aRows);

      // 6. DOAN_SCORES (Read-Merge-Write by semester_cls)
      const shDoan = ss.getSheetByName(SHEET_NAMES.DOAN);
      const dMap = {};
      if (!forceReplace) {
        readSheetObjects(shDoan).forEach(d => { if (d.key) dMap[String(d.key)] = d; });
      }
      ['HK1', 'HK2'].forEach(sem => {
        const byCls = (p.doanScores && p.doanScores[sem]) || {};
        Object.keys(byCls).forEach(cls => {
          const d = byCls[cls];
          const k = sem + '_' + cls;
          dMap[k] = {
            key: k, schoolYear: p.schoolYear || '2026-2027', semester: sem, cls: cls,
            base: Number(d.base ?? 100), plus: Number(d.plus || 0), minus: Number(d.minus || 0),
            note: d.note || '', updatedBy: body.actor || '', updatedAt: now
          };
        });
      });
      const dRows = Object.keys(dMap).map(k => {
        const d = dMap[k];
        return [d.key, d.schoolYear, d.semester, d.cls, d.base, d.plus, d.minus, d.note, d.updatedBy, d.updatedAt];
      });
      if (shDoan.getLastRow() > 1) shDoan.getRange(2, 1, shDoan.getLastRow() - 1, 10).clearContent();
      if (dRows.length > 0) shDoan.getRange(2, 1, dRows.length, 10).setValues(dRows);

      return jsonOut(buildFullSnapshot(ss));
    }

    return jsonOut({ ok: false, error: 'Unsupported action: ' + action });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

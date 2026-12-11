/* Paste into the bound Apps Script editor of your spreadsheet.
 * Run setup() once, then deploy as a web app executing as you.
 * Only anonymous daily aggregate records are accepted. No lead payloads.
 */
const HEADERS = ['Дата заявок (Москва)', 'Получено Google', 'Источник', 'Услуга', 'Количество', 'Статус', 'Версия'];
const SERVICES = ['Регистрация медицинских изделий под ключ', 'Получение регистрационного удостоверения',
 'Внесение изменений в регистрационное удостоверение', 'Разработка регистрационного досье',
 'Разработка технической и эксплуатационной документации', 'Сопровождение технических испытаний',
 'Сопровождение токсикологических исследований', 'Сопровождение клинических испытаний',
 'Регистрация программного обеспечения как медицинского изделия', 'Регистрация медицинских изделий иностранного производства',
 'Консультация по регистрации медицинских изделий'];

function setup() {
  const props = PropertiesService.getScriptProperties();
  props.setProperty('SPREADSHEET_ID', SpreadsheetApp.getActiveSpreadsheet().getId());
  if (!props.getProperty('TOKEN_SHA256')) {
    const ui = SpreadsheetApp.getUi();
    const answer = ui.prompt('Секрет интеграции', 'Вставьте тот же случайный токен (не менее 32 символов), что в серверном .env. В Google сохранится только SHA-256.', ui.ButtonSet.OK_CANCEL);
    if (answer.getSelectedButton() !== ui.Button.OK) return;
    if (answer.getResponseText().length < 32) throw new Error('Token too short');
    props.setProperty('TOKEN_SHA256', hash_(answer.getResponseText()));
  }
  const ss = SpreadsheetApp.openById(props.getProperty('SPREADSHEET_ID'));
  const sheet = ss.getSheetByName('Заявки — обезличено') || ss.insertSheet('Заявки — обезличено');
  ensureHeaders_(sheet);
}
function hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(x => ('0' + ((x + 256) % 256).toString(16)).slice(-2)).join('');
}
function same_(a,b) { let n = a.length ^ b.length; for (let i=0;i<Math.max(a.length,b.length);i++) n |= (a.charCodeAt(i)||0) ^ (b.charCodeAt(i)||0); return n===0; }
function safe_(v) { const s=String(v); return /^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'"+s : s; }
function ensureHeaders_(sheet) {
  if (sheet.getLastRow()===0) { sheet.appendRow(HEADERS); sheet.setFrozenRows(1); }
  else if (JSON.stringify(sheet.getRange(1,1,1,HEADERS.length).getValues()[0])!==JSON.stringify(HEADERS)) throw new Error('Header mismatch');
}
function output_(v) { return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON); }
function doPost(e) {
  let lock;
  try {
    if (!e || !e.postData || e.postData.contents.length>4096) return output_({accepted:false});
    const p=JSON.parse(e.postData.contents), props=PropertiesService.getScriptProperties();
    const allowed=['token','day','service','source','count','version'];
    if (Object.keys(p).some(k=>!allowed.includes(k))) return output_({accepted:false});
    if (typeof p.token!=='string' || p.token.length>256 || !props.getProperty('TOKEN_SHA256') || !same_(hash_(p.token),props.getProperty('TOKEN_SHA256'))) return output_({accepted:false});
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.day) || !SERVICES.includes(p.service) || !['FAQ','Форма','Калькулятор'].includes(p.source) || !Number.isSafeInteger(p.count) || p.count<1 || p.count>100000 || !Number.isSafeInteger(p.version) || p.version<1) return output_({accepted:false});
    lock=LockService.getScriptLock(); if(!lock.tryLock(10000)) return output_({accepted:false,retry:true});
    const ss=SpreadsheetApp.openById(props.getProperty('SPREADSHEET_ID'));
    const sheet=ss.getSheetByName('Заявки — обезличено') || ss.insertSheet('Заявки — обезличено');
    ensureHeaders_(sheet);
    const rows=sheet.getLastRow()>1?sheet.getRange(2,1,sheet.getLastRow()-1,7).getValues():[];
    const i=rows.findIndex(r=>String(r[0])===p.day && r[2]===p.source && r[3]===p.service);
    if(i>=0 && Number(rows[i][6])>=p.version) return output_({accepted:true,version:p.version,duplicate:true});
    // Text formatting and formula escaping; arbitrary fields are rejected above.
    const target=i>=0?i+2:sheet.getLastRow()+1;
    const row=[safe_(p.day),Utilities.formatDate(new Date(),'Europe/Moscow','yyyy-MM-dd HH:mm:ss'),safe_(p.source),safe_(p.service),p.count,'Новая',p.version];
    sheet.getRange(target,1,1,4).setNumberFormat('@');
    sheet.getRange(target,1,1,7).setValues([row]);
    SpreadsheetApp.flush();
    return output_({accepted:true,version:p.version});
  } catch (_) { return output_({accepted:false,retry:true}); }
  finally { if(lock && lock.hasLock()) lock.releaseLock(); }
}

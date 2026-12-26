/**
 * Krisala x Hiranandani Township — Google Apps Script Lead Receiver
 *
 * Logs every enquiry into Google Sheets AND emails propsmartrealty@gmail.com
 * via MailApp (no FormSubmit dependency).
 *
 * Setup:
 * 1. Open https://sheets.new (signed in as propsmartrealty@gmail.com)
 * 2. Extensions -> Apps Script -> paste this entire file -> Save
 * 3. Deploy -> New deployment -> Type: Web app
 *    - Execute as: Me (propsmartrealty@gmail.com)
 *    - Who has access: Anyone
 * 4. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *    and set it as EMAIL_WEBHOOK_URL and GOOGLE_SHEETS_WEBHOOK_URL in Cloudflare Pages
 *    (and optionally window.KXH_APPS_SCRIPT_URL in app.js).
 */

const LEAD_RECIPIENT = 'propsmartrealty@gmail.com';
const SHEET_ID = '1kNP3RxSj75xJIZRXKWYpxkGHOsPz8SgyOigoudQcIk0';
const SHEET_NAME = 'Leads';

function getTargetSpreadsheet() {
  if (SHEET_ID && SHEET_ID.trim()) {
    return SpreadsheetApp.openById(SHEET_ID.trim());
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function doGet() {
  let sheetBound = false;
  try {
    sheetBound = Boolean(getTargetSpreadsheet());
  } catch (e) {}
  return ContentService
    .createTextOutput(JSON.stringify({ status: 'ok', service: 'krisala-hiranandani-leads-gas', sheetBound: sheetBound }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const data = JSON.parse(raw);

    const nowIst = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm:ss');
    const name = String(data.name || 'Valued Buyer').slice(0, 120);
    const phone = String(data.phone || '').slice(0, 30);
    const email = String(data.email || 'N/A').slice(0, 120);
    const interest = String(data.interest || data.configuration || 'General Enquiry').slice(0, 180);
    const callbackWindow = String(data.callbackWindow || data.callback_window || 'Immediate / Flexible').slice(0, 100);
    const timezone = String(data.timezone || 'IST (Asia/Kolkata)').slice(0, 60);
    const sourceUrl = String(data.sourceUrl || data._source || '').slice(0, 250);
    const location = String(data.location || '').slice(0, 100);
    const ip = String(data.ip || '').slice(0, 60);

    // 1. Append to Google Sheet (if bound to a Sheet or SHEET_ID is set)
    let sheetLogged = false;
    let sheetError = '';
    const lock = LockService.getScriptLock();
    try {
      lock.waitLock(10000);
      const ss = getTargetSpreadsheet();
      if (ss) {
        let sheet = ss.getSheetByName(SHEET_NAME);
        if (!sheet) {
          sheet = ss.insertSheet(SHEET_NAME);
          sheet.appendRow([
            'Time (IST)', 'Name', 'Phone', 'Email', 'Interest',
            'Callback Window', 'Timezone', 'Source URL', 'Location', 'IP'
          ]);
          sheet.setFrozenRows(1);
        }
        sheet.appendRow([
          data.timeIST || nowIst, name, phone, email, interest,
          callbackWindow, timezone, sourceUrl, location, ip
        ]);
        sheetLogged = true;
      } else {
        sheetError = 'No bound sheet and SHEET_ID is empty';
      }
    } catch (e) {
      sheetError = String(e);
    } finally {
      try { lock.releaseLock(); } catch (_) {}
    }

    // 2. Instant Email to propsmartrealty@gmail.com
    const subject = 'New Lead: ' + name + ' (' + phone + ') - ' + interest;
    const body = [
      'New Township Enquiry Received',
      '=============================',
      'Name: ' + name,
      'Phone: ' + phone,
      'Email: ' + email,
      'Interest: ' + interest,
      'Callback Window: ' + callbackWindow,
      'Timezone: ' + timezone,
      'Time (IST): ' + (data.timeIST || nowIst),
      'Source URL: ' + sourceUrl,
      'Location: ' + location,
      'IP: ' + ip
    ].join('\n');

    let emailSent = false;
    let emailError = '';
    try {
      MailApp.sendEmail({
        to: LEAD_RECIPIENT,
        subject: subject,
        body: body,
        replyTo: (email && email !== 'N/A' && email.indexOf('@') > -1) ? email : LEAD_RECIPIENT
      });
      emailSent = true;
    } catch (mailErr) {
      emailError = String(mailErr);
    }

    return ContentService
      .createTextOutput(JSON.stringify({
        success: sheetLogged || emailSent,
        sheetLogged: sheetLogged,
        emailSent: emailSent,
        sheetError: sheetError || undefined,
        emailError: emailError || undefined
      }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ success: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

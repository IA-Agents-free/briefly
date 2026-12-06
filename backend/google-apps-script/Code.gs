const SPREADSHEET_ID = "REMPLACER_PAR_ID_DU_GOOGLE_SHEET";
const ACCOUNT_SHEET = "Comptes";
const CODE_TTL_SECONDS = 600;
const RESEND_DELAY_SECONDS = 60;
const MAX_CODE_ATTEMPTS = 5;

function doPost(event) {
  try {
    const body = JSON.parse(event.postData.contents);
    if (body.action === "request-code") return requestCode(body);
    if (body.action === "verify-code") return verifyCode(body);
    return jsonResponse({ ok: false, error: "Action inconnue." });
  } catch (error) {
    return jsonResponse({ ok: false, error: error.message || "Erreur du service de compte." });
  }
}

function requestCode(body) {
  const email = normalizeEmail(body.email);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!isValidEmail(email) || name.length < 2) {
    return jsonResponse({ ok: false, error: "Nom ou adresse e-mail invalide." });
  }

  const cache = CacheService.getScriptCache();
  const key = emailKey(email);
  if (cache.get(`cooldown:${key}`)) {
    return jsonResponse({ ok: false, error: "Attendez une minute avant de demander un autre code." });
  }

  const uuid = Utilities.getUuid().replace(/-/g, "").slice(0, 12);
  const code = String(parseInt(uuid, 16) % 1000000).padStart(6, "0");
  cache.put(`code:${key}`, digest(code), CODE_TTL_SECONDS);
  cache.put(`name:${key}`, name, CODE_TTL_SECONDS);
  cache.put(`attempts:${key}`, "0", CODE_TTL_SECONDS);
  cache.put(`cooldown:${key}`, "1", RESEND_DELAY_SECONDS);

  try {
    MailApp.sendEmail({
      to: email,
      subject: "Votre code Briefly",
      body: `Votre code de vérification Briefly est ${code}. Il expire dans 10 minutes.`,
      htmlBody: `<p>Votre code de vérification Briefly :</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${code}</p><p>Il expire dans 10 minutes. Si vous n’avez pas demandé ce code, ignorez cet e-mail.</p>`,
    });
  } catch (_error) {
    cache.removeAll([`code:${key}`, `name:${key}`, `attempts:${key}`]);
    throw new Error("L’envoi du code a échoué. Vérifiez les autorisations e-mail du script.");
  }

  return jsonResponse({ ok: true });
}

function verifyCode(body) {
  const email = normalizeEmail(body.email);
  const code = typeof body.code === "string" ? body.code.trim() : "";
  if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
    return jsonResponse({ ok: false, error: "Adresse e-mail ou code invalide." });
  }

  const cache = CacheService.getScriptCache();
  const key = emailKey(email);
  const codeKey = `code:${key}`;
  const expected = cache.get(codeKey);
  if (!expected) {
    return jsonResponse({ ok: false, error: "Ce code a expiré. Demandez-en un nouveau." });
  }

  const attempts = Number(cache.get(`attempts:${key}`) || 0) + 1;
  if (attempts > MAX_CODE_ATTEMPTS) {
    cache.removeAll([codeKey, `name:${key}`, `attempts:${key}`]);
    return jsonResponse({ ok: false, error: "Trop de tentatives. Demandez un nouveau code." });
  }
  cache.put(`attempts:${key}`, String(attempts), CODE_TTL_SECONDS);
  if (digest(code) !== expected) {
    return jsonResponse({ ok: false, error: "Code incorrect." });
  }

  const name = cache.get(`name:${key}`);
  const sheet = getAccountSheet();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  let account;
  try {
    const rows = sheet.getDataRange().getValues();
    const existing = rows.slice(1).find((row) => normalizeEmail(row[2]) === email);
    if (existing) {
      account = { id: String(existing[0]), name: String(existing[1]), email };
    } else {
      const id = Utilities.getUuid();
      const createdAt = new Date();
      sheet.getRange(sheet.getLastRow() + 1, 1, 1, 3).setNumberFormat("@");
      sheet.appendRow([id, name || email.split("@")[0], email, createdAt]);
      account = { id, name: name || email.split("@")[0], email };
    }
  } finally {
    lock.releaseLock();
  }

  cache.removeAll([codeKey, `name:${key}`, `attempts:${key}`]);
  return jsonResponse({ ok: true, account });
}

function getAccountSheet() {
  if (SPREADSHEET_ID.indexOf("REMPLACER_") === 0) {
    throw new Error("L’administrateur doit configurer l’identifiant du Google Sheet.");
  }
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = spreadsheet.getSheetByName(ACCOUNT_SHEET);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(ACCOUNT_SHEET);
    sheet.appendRow(["id", "nom", "e-mail vérifié", "créé le"]);
  }
  return sheet;
}

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function emailKey(email) {
  return digest(email);
}

function digest(value) {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value),
  ).replace(/=+$/g, "");
}

function jsonResponse(body) {
  return ContentService.createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
}

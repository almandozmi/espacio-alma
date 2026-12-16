import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const script = readFileSync(new URL("../apps-script/transfer-requests.gs", import.meta.url), "utf8");

// Runs doPost with Google's services faked: rows and emails are recorded instead of saved and sent
function post(changes, { mailFails = false } = {}) {
  const rows = [];
  const mails = [];
  const sheet = { getLastRow: () => rows.length, appendRow: (row) => rows.push(row), setFrozenRows() {}, getRange: () => ({ setFontWeight() {} }) };
  const google = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheets: () => [sheet], getUrl: () => "https://sheet.example" }) },
    MailApp: {
      sendEmail(mail) {
        if (mailFails) throw new Error("Quota exceeded");
        mails.push(mail);
      },
    },
    Session: { getEffectiveUser: () => ({ getEmail: () => "owner@example.com" }) },
    ContentService: { createTextOutput: (text) => ({ setMimeType: () => JSON.parse(text) }), MimeType: { JSON: "json" } },
    event: { parameter: { plan: "4 clases al mes ($54.000)", name: "Ana Pérez", email: "ana@example.com", phone: "+56 9 1234 5678", ...changes } },
  };
  vm.runInNewContext(`${script}\nresult = doPost(event);`, google);
  return { ok: google.result.ok, request: rows[1], mails };
}

test("saves and announces a valid request", () => {
  const { ok, request, mails } = post({});
  assert.equal(ok, true);
  assert.equal(request[5], "Pendiente");
  assert.equal(mails[0].subject, "Nueva solicitud de transferencia: 4 clases al mes ($54.000)");
});

test("keeps the request and marks it when the email fails", () => {
  const { ok, request } = post({}, { mailFails: true });
  assert.equal(ok, true);
  assert.equal(request[5], "Pendiente (sin aviso)");
});

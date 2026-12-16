import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const script = readFileSync(new URL("../apps-script/transfer-requests.gs", import.meta.url), "utf8");
const rule = (code, name) => code.split(`const ${name} = `)[1]?.split(";\n")[0];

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

test("the site and the Apps Script use the same rules", () => {
  const site = readFileSync(new URL("../site/js/format.js", import.meta.url), "utf8");
  for (const name of ["VALID_EMAIL", "VALID_PHONE", "NAME_TEXT", "AGREEMENT_TEXT", "LINK"]) {
    assert.ok(rule(script, name), name);
    assert.equal(rule(site, name), rule(script, name), name);
  }
});

test("saves and announces a valid request", () => {
  const transfer = post({ plan: "12 clases al mes ($108.750) · Descuento Black Friday" });
  assert.equal(transfer.ok, true);
  assert.equal(transfer.request[5], "Pendiente");
  assert.equal(transfer.mails[0].subject, "Nueva solicitud de transferencia: 12 clases al mes ($108.750) · Descuento Black Friday");

  // The plan sent with an agreement is replaced by one built from the agreement's name
  const agreement = post({ plan: "Convenio", agreement: "Caja Los Andes S.A.", name: "María José O’Higgins-Šarić", phone: "(+56) 9 1234-5678" });
  assert.equal(agreement.ok, true);
  assert.equal(agreement.request[1], "'Convenio: Caja Los Andes S.A.");
  assert.equal(agreement.mails[0].subject, "Nueva consulta de convenio: Caja Los Andes S.A.");
  assert.equal(post({ plan: "Inventado", agreement: "ACHS/Mutual" }).request[1], "'Convenio: ACHS/Mutual");
  for (const name of ["Club Salud+", "Convenio N°5 #Sur", "¿Isapre? ¡Sí!", "Club 21"]) assert.equal(post({ agreement: name }).ok, true, name);

  assert.equal(post({ plan: "¡4 clases con 20% de descuento!" }).ok, true);
});

test("accepts every plan the page can send", () => {
  const page = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
  const plans = [...page.matchAll(/<button[^>]*commandfor="transfer"[^>]*value="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(plans.length > 0);
  for (const plan of plans) {
    // The agreements button gets the longest name the form allows, and the plan built from it must fit
    const changes = plan === "Convenio" ? { plan, agreement: "a".repeat(50) } : { plan };
    assert.equal(post(changes).ok, true, plan);
  }
});

test("turns line breaks into spaces", () => {
  const { ok, request, mails } = post({ name: "Ana\nPérez\r\n\r\nAVISO" });
  assert.equal(ok, true);
  assert.equal(request[2], "'Ana Pérez AVISO");
  assert.match(mails[0].body, /^Nombre: Ana Pérez AVISO$/m);
});

test("rejects what the form can't send", () => {
  for (const changes of [
    { plan: "" },
    { plan: "https://falso.example" },
    { name: "Ana www.falso" },
    { name: "Ana sitio-falso.com" },
    { agreement: "falso.com" },
    { agreement: "http://203.0.113.7" }, // a web address made only of numbers
    { agreement: "www.falso" },
    { agreement: "203.0.113.7" },
    { agreement: "203.0.113.7:8080/pago" },
    { agreement: "Club\u200bSalud" }, // invisible characters stay refused in the agreement
    { name: "a".repeat(51) },
    { plan: "a".repeat(76) },
    { name: "Ana!" }, // promotion signs are allowed only in the plan
    { email: `${"a".repeat(39)}@example.com` },
    { phone: "+56 9 1234 5678 casa" },
    { phone: "1234" },
    { email: "ana@example" },
    { name: "\u0410na Pérez" }, // Cyrillic "А", looks like a Latin "A"
    { email: "ana@gm\u0430il.com" }, // Cyrillic "а" in the domain
    { name: "Ana sitio-falso\u3002com" }, // Japanese dot
    { name: "Ana sitio-falso.\u200bcom" }, // zero-width space after the dot
    { name: "Ana\u0085AVISO" }, // "next line", which \s doesn't turn into a space
    { name: "Ana 😀" },
  ]) {
    const { ok, request, mails } = post(changes);
    assert.equal(ok, false, JSON.stringify(changes));
    assert.equal(request, undefined);
    assert.equal(mails.length, 0);
  }
});

test("keeps the request and marks it when the email fails", () => {
  const { ok, request } = post({}, { mailFails: true });
  assert.equal(ok, true);
  assert.equal(request[5], "Pendiente (sin aviso)");
});

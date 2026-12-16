// Bound to the owner's sheet and deployed as a web app; site/js/transfer.js posts the transfer form here.

const HEADERS = ["Fecha", "Plan", "Nombre", "Correo", "Teléfono", "Estado"];
// Same as the form's maxlength (the plan is set by the page): anything longer didn't come from the form
const LIMITS = { plan: 75, name: 50, email: 50, phone: 20, agreement: 50 };
// These rules are the same in site/js/format.js; tests/transfer-requests.test.js checks they match.
// Only typical characters: lookalike letters, invisible characters, odd line breaks and foreign dots are refused
const VALID_EMAIL = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;
const VALID_PHONE = /^[\d\s()+-]+$/;
const NAME_TEXT = /^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u017F '’.-]+$/;
// The agreement also takes every keyboard sign, as in "ACHS/Mutual" or "Club Salud+"
const AGREEMENT_TEXT = /^[\x20-\x7E\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u017F¡¿°º’·]+$/;
// A web address in the notice email could pass as a link from the site itself, also one made of numbers (203.0.113.7); "S.A." still passes
const LINK = /:\/\/|www\.|\.[a-z]{2,}|\d+\.\d+\.\d+\.\d+/i;
// A plan comes from a button on the page; tests/transfer-requests.test.js checks every button passes
const PLAN_TEXT = /^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u017F0-9 '’.,&()°º$:·%¡!-]+$/;

function doPost(e) {
  const data = e.parameter;
  // One form for accented letters; line breaks become spaces, so a field can't add fake lines to the notice email
  const field = (name) => String(data[name] || "").normalize("NFC").replace(/\s+/g, " ").trim();
  const request = {};
  for (const name in LIMITS) request[name] = field(name);
  // An agreement's plan is built here from the checked name, so the page can't send a different one
  if (request.agreement) request.plan = "Convenio: " + request.agreement;
  const digits = request.phone.replace(/\D/g, "").length;
  const valid =
    Object.keys(LIMITS).every((name) => request[name].length <= LIMITS[name]) &&
    (request.agreement ? AGREEMENT_TEXT.test(request.agreement) : PLAN_TEXT.test(request.plan)) &&
    NAME_TEXT.test(request.name) &&
    VALID_EMAIL.test(request.email) &&
    VALID_PHONE.test(request.phone) &&
    digits >= 8 &&
    digits <= 12 &&
    ![request.plan, request.name, request.agreement].some((text) => LINK.test(text));
  if (!valid) return reply({ ok: false });

  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = spreadsheet.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
  }

  // A failed notice still saves the row, marked so the owner sees it, and the visitor isn't asked to send again
  let status = "Pendiente";
  try {
    MailApp.sendEmail({
      to: Session.getEffectiveUser().getEmail(),
      replyTo: request.email,
      name: "Sitio Espacio Alma",
      subject: request.agreement
        ? "Nueva consulta de convenio: " + request.agreement
        : "Nueva solicitud de transferencia: " + request.plan,
      body: [
        request.agreement
          ? "Alguien quiere información de un convenio desde el sitio."
          : "Alguien quiere pagar por transferencia desde el sitio.",
        "",
        request.agreement ? "Convenio: " + request.agreement : "Plan: " + request.plan,
        "Nombre: " + request.name,
        "Correo: " + request.email,
        "Teléfono: " + request.phone,
        "",
        (request.agreement ? "Para enviarle la información del convenio" : "Para enviarle los datos de transferencia") +
          ', aprieta "Responder": el correo ya va dirigido a esta persona.',
        "Todas las solicitudes quedan en la planilla: " + spreadsheet.getUrl(),
      ].join("\n"),
    });
  } catch {
    status = "Pendiente (sin aviso)";
  }

  // The leading apostrophe stores text as is: "+56 9…" stays a phone and nothing becomes a formula
  const text = (value) => "'" + value;
  sheet.appendRow([
    new Date(),
    text(request.plan),
    text(request.name),
    text(request.email),
    text(request.phone),
    status,
  ]);

  return reply({ ok: true });
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

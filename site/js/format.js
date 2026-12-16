// Particles stay lowercase except at the start: "maría josé DE LA fuente" → "María José de la Fuente"
const PARTICLES = new Set(["de", "del", "la", "las", "los", "y"]);
const capitalize = (word) => word.charAt(0).toLocaleUpperCase("es-CL") + word.slice(1);

export function formatName(name) {
  return name
    .trim()
    .split(/\s+/)
    .map((word, i) => {
      const lower = word.toLocaleLowerCase("es-CL");
      if (i > 0 && PARTICLES.has(lower)) return lower;
      // Hyphen and apostrophe start a new capital: "ana-maría" → "Ana-María", "o'higgins" → "O'Higgins"
      return lower.split(/(?<=[-'’])/).map(capitalize).join("");
    })
    .join(" ");
}

// Same rule as apps-script/transfer-requests.gs; tests/transfer-requests.test.js checks they match
const VALID_EMAIL = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;
const DOMAIN_TYPOS = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.cl": "gmail.com",
  "gmail.con": "gmail.com",
  "hotmial.com": "hotmail.com",
  "hotmal.com": "hotmail.com",
  "hotmail.co": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "outlok.com": "outlook.com",
  "outlook.co": "outlook.com",
  "yaho.com": "yahoo.com",
  "icloud.co": "icloud.com",
};

// Without sending a mail we can't know the address exists, only its shape and a likely domain typo
export function checkEmail(email) {
  const clean = email.trim().toLowerCase();
  if (!VALID_EMAIL.test(clean)) return { message: "Correo no válido. Ejemplo: nombre@gmail.com" };
  const [user, domain] = clean.split("@");
  if (!DOMAIN_TYPOS[domain]) return { message: "" };
  const fix = `${user}@${DOMAIN_TYPOS[domain]}`;
  return { message: `¿Quisiste decir ${fix}?`, fix };
}

// Same rules as apps-script/transfer-requests.gs, which rejects a request that breaks them; "S.A." still passes LINK
const VALID_PHONE = /^[\d\s()+-]+$/;
const NAME_TEXT = /^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u017F '’.-]+$/;
const AGREEMENT_TEXT = /^[\x20-\x7E\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u017F¡¿°º’·]+$/;
const LINK = /:\/\/|www\.|\.[a-z]{2,}|\d+\.\d+\.\d+\.\d+/i;

export const phoneOnly = (value) => [...value].filter((char) => VALID_PHONE.test(char)).join("");

export function checkField(field, value) {
  // Cleaned like the Apps Script cleans it, so both judge the same text
  const clean = value.normalize("NFC").replace(/\s+/g, " ").trim();
  if (field === "name") {
    if (!clean) return { message: "Escribe tu nombre y apellido." };
    if (!NAME_TEXT.test(clean)) return { message: "Escribe tu nombre solo con letras." };
    return { message: LINK.test(clean) ? "Escribe solo tu nombre y apellido, sin enlaces." : "" };
  }
  if (field === "email") return clean ? checkEmail(clean) : { message: "Escribe tu correo." };
  if (field === "agreement") {
    if (!clean) return { message: "Escribe el nombre del convenio." };
    if (!AGREEMENT_TEXT.test(clean)) return { message: "Escribe el nombre del convenio con letras, números y signos comunes." };
    return { message: LINK.test(clean) ? "Escribe solo el nombre del convenio, sin enlaces." : "" };
  }
  if (!clean) return { message: "Escribe tu teléfono." };
  // A Chilean number has 8 or 9 digits, plus 56 when written with the country code
  const digits = clean.replace(/\D/g, "").length;
  const valid = VALID_PHONE.test(clean) && digits >= 8 && digits <= 12;
  return { message: valid ? "" : "Revisa el teléfono. Ejemplo: +56 9 1234 5678" };
}

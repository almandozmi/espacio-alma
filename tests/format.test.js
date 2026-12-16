import { test } from "node:test";
import assert from "node:assert/strict";
import { checkEmail, checkField, formatName, phoneOnly } from "../site/js/format.js";

test("formatName", () => {
  assert.equal(formatName("  maría   josé DE LA fuente "), "María José de la Fuente");
  assert.equal(formatName("ANA-MARÍA o'higgins"), "Ana-María O'Higgins");
  assert.equal(formatName("de la cruz"), "De la Cruz");
  assert.equal(formatName("ñuñoa álvarez"), "Ñuñoa Álvarez");
  assert.equal(formatName(""), "");
});

test("checkEmail", () => {
  assert.deepEqual(checkEmail(" Ana@Gmail.com "), { message: "" });
  assert.deepEqual(checkEmail("ana.perez@empresa.cl"), { message: "" });
  assert.deepEqual(checkEmail("ana@gmial.com"), { message: "¿Quisiste decir ana@gmail.com?", fix: "ana@gmail.com" });
  assert.equal(checkEmail("ana@hotmail.con").fix, "ana@hotmail.com");
  for (const bad of ["ana@gmail", "ana gmail.com", "ana@@gmail.com", ""]) {
    assert.equal(checkEmail(bad).message, "Correo no válido. Ejemplo: nombre@gmail.com");
  }
});

test("checkField", () => {
  assert.equal(checkField("name", "  ").message, "Escribe tu nombre y apellido.");
  assert.equal(checkField("name", "Ana").message, "");
  assert.equal(checkField("name", "Ana www.falso").message, "Escribe solo tu nombre y apellido, sin enlaces.");
  assert.equal(checkField("name", "María José O'Higgins").message, "");
  assert.equal(checkField("name", "Ana 2").message, "Escribe tu nombre solo con letras.");
  assert.equal(checkField("name", "\u0410na").message, "Escribe tu nombre solo con letras.");
  assert.equal(checkField("email", "").message, "Escribe tu correo.");
  assert.equal(checkField("email", "ana@gmial.com").fix, "ana@gmail.com");
  assert.equal(checkField("phone", "").message, "Escribe tu teléfono.");
  assert.equal(checkField("phone", "+56 9 1234 5678").message, "");
  assert.equal(checkField("phone", "912345678").message, "");
  assert.equal(checkField("phone", "(+56) 9 1234-5678").message, "");
  assert.equal(checkField("phone", "1234").message, "Revisa el teléfono. Ejemplo: +56 9 1234 5678");
  assert.equal(checkField("phone", "+56 9 1234 5678 casa").message, "Revisa el teléfono. Ejemplo: +56 9 1234 5678");
  assert.equal(checkField("agreement", "  ").message, "Escribe el nombre del convenio.");
  assert.equal(checkField("agreement", "Convenio de prueba").message, "");
  assert.equal(checkField("agreement", "Caja Los Andes S.A.").message, "");
  assert.equal(checkField("agreement", "falso.com").message, "Escribe solo el nombre del convenio, sin enlaces.");
  assert.equal(checkField("agreement", "Club 21").message, "");
  assert.equal(checkField("agreement", "falso\u3002com").message, "Escribe el nombre del convenio con letras, números y signos comunes.");
  assert.equal(checkField("agreement", "ACHS/Mutual").message, "");
  assert.equal(checkField("agreement", "Club Salud+").message, "");
  assert.equal(checkField("agreement", "http://203.0.113.7").message, "Escribe solo el nombre del convenio, sin enlaces.");
  assert.equal(checkField("agreement", "203.0.113.7:8080/pago").message, "Escribe solo el nombre del convenio, sin enlaces.");
});

test("phoneOnly", () => {
  assert.equal(phoneOnly("+56 9 abc1234 5678"), "+56 9 1234 5678");
  assert.equal(phoneOnly("(+56) 9 1234-5678"), "(+56) 9 1234-5678");
  assert.equal(phoneOnly("llámame"), "");
});

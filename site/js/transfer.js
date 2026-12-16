import { checkField, formatName, phoneOnly } from "./format.js";

const doneTemplate = document.querySelector("#transfer-done");
// Invoker commands are Baseline only since December 2025: older browsers get the same buttons through clicks
const hasInvokers = "commandForElement" in HTMLButtonElement.prototype;

const dialog = document.querySelector("#transfer");
const form = dialog.querySelector("form");
const { plan, name, email, phone, agreement } = form.elements;
const fields = [name, email, phone, agreement];
const submit = form.querySelector('[type="submit"]');
const error = document.createElement("p");
error.className = "transfer__error";
error.setAttribute("role", "alert");
error.textContent = "No pudimos enviar tus datos. Revisa tu conexión e inténtalo de nuevo.";
let sending = false;
// Each send remembers this count: a reply from before a close belongs to a dialog the visitor already left
let closes = 0;

// Our own messages replace the browser bubbles; novalidate also tells the CSS to show the form
form.noValidate = true;
dialog.querySelector(".transfer__done").remove();
// "false", not unset: Firefox and Safari announce an empty required field as invalid before any typing
const clearInvalid = () => fields.forEach((input) => input.setAttribute("aria-invalid", "false"));
clearInvalid();

// The button that opened the dialog picks the plan; shown as "4 clases al mes · $54.000"
function choose(button) {
  // The agreements link sends "Convenio": transfer.css swaps the texts and a disabled field is neither checked nor sent
  const isAgreement = button.value === "Convenio";
  dialog.toggleAttribute("data-agreement", isAgreement);
  agreement.disabled = !isAgreement;
  plan.value = button.value;
  dialog.querySelector(".transfer__plan").textContent = button.value.replace(" (", " · ").replace(")", "");
}

if (!hasInvokers) {
  for (const button of document.querySelectorAll('[commandfor="transfer"][command="show-modal"]')) {
    button.addEventListener("click", () => {
      choose(button);
      dialog.showModal();
    });
  }
}

// Waits for the exit animation of the box and its ::backdrop (effect.target is the dialog for both), not the fields inside
function close() {
  if (!dialog.open || dialog.dataset.closing) return;
  dialog.dataset.closing = "true";
  Promise.allSettled(dialog.getAnimations({ subtree: true }).filter((animation) => animation.effect.target === dialog).map((animation) => animation.finished)).then(() => {
    delete dialog.dataset.closing;
    dialog.close();
  });
}

function idle() {
  sending = false;
  submit.removeAttribute("aria-disabled");
  submit.textContent = "Enviar";
}

function validate(input) {
  const { message, fix } = checkField(input.name, input.value);
  const output = document.getElementById(input.getAttribute("aria-describedby"));
  // Rebuilding the same message would remove the "Corregir" button between its mousedown and click
  if (output.firstChild?.data !== message) {
    output.textContent = message;
    if (fix) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "field__fix";
      button.textContent = "Corregir";
      button.addEventListener("click", () => {
        email.value = fix;
        validate(email);
        email.focus();
      });
      output.append(button);
    }
  }
  input.setAttribute("aria-invalid", message ? "true" : "false");
  return !message;
}

dialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  close();
});
dialog.addEventListener("command", (event) => {
  if (event.command === "show-modal") return choose(event.source);
  if (event.command !== "close") return;
  event.preventDefault();
  close();
});
if (!hasInvokers) dialog.querySelector(".transfer__close").addEventListener("click", close);
// Pressed and released outside the box: a text selection dragged out of a field must not close it and lose what was typed
const outside = (event) => {
  const box = dialog.getBoundingClientRect();
  return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
};
let pressedOutside = false;
dialog.addEventListener("pointerdown", (event) => (pressedOutside = outside(event)));
dialog.addEventListener("pointerup", (event) => pressedOutside && outside(event) && close());

dialog.addEventListener("close", () => {
  closes++;
  idle();
  form.reset();
  clearInvalid();
  for (const output of form.querySelectorAll(".field__message")) output.textContent = "";
  error.remove();
  dialog.querySelector(".transfer__done")?.replaceWith(form);
});

name.addEventListener("blur", () => (name.value = formatName(name.value)));
// Only what a phone number uses can be typed or pasted; the caret stays where the visitor was writing
phone.addEventListener("input", () => {
  const clean = phoneOnly(phone.value);
  if (clean === phone.value) return;
  const caret = phone.selectionStart - (phone.value.length - clean.length);
  phone.value = clean;
  phone.setSelectionRange(caret, caret);
});
// Typing only clears or updates a message already shown; a field is checked when leaving it, unless still empty
for (const input of fields) {
  input.addEventListener("input", () => input.getAttribute("aria-invalid") === "true" && validate(input));
  input.addEventListener("blur", () => input.value.trim() && validate(input));
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (sending) return;
  name.value = formatName(name.value);
  email.value = email.value.trim().toLowerCase();
  agreement.value = agreement.value.trim();
  // All fields are checked so every message shows at once; focus goes to the first problem
  const invalid = fields.filter((input) => !input.disabled && !validate(input));
  if (invalid.length) return invalid[0].focus();

  sending = true;
  const opened = closes;
  submit.setAttribute("aria-disabled", "true");
  submit.textContent = "Enviando…";
  error.remove();
  try {
    // A simple form POST needs no CORS preflight, which Apps Script can't answer
    const response = await fetch(form.action, { method: "POST", body: new URLSearchParams(new FormData(form)), signal: AbortSignal.timeout(15000) });
    if (!(await response.json()).ok) throw new Error("Rejected");
    if (closes !== opened) return;
    const done = doneTemplate.content.firstElementChild.cloneNode(true);
    done.querySelector("button").addEventListener("click", close);
    form.replaceWith(done);
    // The submit button just disappeared; focus on the thanks so screen readers read it
    done.focus();
  } catch {
    if (closes === opened) form.querySelector(".transfer__privacy").before(error);
  } finally {
    if (closes === opened) idle();
  }
});

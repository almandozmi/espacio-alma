// Christmas, Wednesday 16 to Thursday 24 December 2026 from 00:00 to 23:59 in Chile (UTC-3 in summer)
const start = Date.parse("2026-12-16T03:00:00Z");
const end = Date.parse("2026-12-25T03:00:00Z");
const promoPrices = {
  "4 clases al mes ($54.000)": "$52.800",
  "8 clases al mes ($94.500)": "$91.520",
  "12 clases al mes ($135.000)": "$127.600",
};

// The server's clock, not the visitor's: Cloudflare stamps every response with the current time; the visitor's is the fallback
const response = await fetch(location.pathname, { method: "HEAD", cache: "no-store" }).catch(() => null);
const now = Date.parse(response?.headers.get("Date")) || Date.now();

// A page left open reloads when the promotion starts or ends, so it never shows the wrong prices
if (now < end) setTimeout(() => location.reload(), (now < start ? start : end) - now);

if (now >= start && now < end) {
  const banner = document.querySelector(".promo");
  const items = banner.querySelector(".promo__items");
  for (let i = 0; i < 24; i++) {
    const item = document.createElement("span");
    item.textContent = "¡Promoción de Navidad hasta el 24 de diciembre!";
    items.append(item);
  }
  banner.hidden = false;

  const pricingLink = document.querySelector('.site-header__nav a[href$="#valores"]');
  const navTag = document.createElement("span");
  navTag.className = "nav-promo";
  navTag.textContent = "Promoción de Navidad";
  pricingLink?.append(navTag);

  document.querySelector("#valores .subtitle--strong").textContent = "Valores especiales de Navidad";

  for (const button of document.querySelectorAll('[command="show-modal"]')) {
    const promoPrice = promoPrices[button.value];
    if (!promoPrice) continue;
    const plan = button.closest(".plan");
    const price = plan.querySelector(".plan__price");
    const regularPrice = price.lastChild.textContent;
    price.lastChild.textContent = promoPrice;
    const badge = document.createElement("p");
    badge.className = "plan__badge";
    badge.append(document.createElement("span"));
    badge.firstChild.textContent = "Promoción de Navidad";
    badge.firstChild.dataset.label = badge.firstChild.textContent;
    plan.prepend(badge);
    button.value = button.value.replace(regularPrice, promoPrice) + " · Promoción de Navidad";
  }
}

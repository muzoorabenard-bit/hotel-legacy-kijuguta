/* Hotel Legacy Kijuguta: site settings and visitor tracking.
 * Edit CONFIG when the details are confirmed. */
const CONFIG = {
  whatsapp: "256770406819",          // international format, no + or spaces
  // TODO: replace with the hotel's real Facebook page URL
  facebook: "https://www.facebook.com/search/top?q=Hotel%20Legacy%20Kijuguta",
  // TODO: paste the Google Analytics 4 Measurement ID (looks like G-XXXXXXXXXX)
  ga4: "",
};

/* ---------- Where did this visitor come from? ----------
 * Kept for 30 days so a guest who first arrives from Booking.com and
 * comes back later is still credited to Booking.com. The source is added
 * to the WhatsApp message, so the hotel can see it on every enquiry. */
const SOURCE_KEY = "hlk_source";
function detectSource() {
  const p = new URLSearchParams(location.search);
  const utm = p.get("utm_source");
  if (utm) return { source: utm, medium: p.get("utm_medium") || "", campaign: p.get("utm_campaign") || "" };
  const ref = document.referrer;
  if (!ref) return null;
  let host;
  try { host = new URL(ref).hostname.replace(/^www\./, ""); } catch (_) { return null; }
  if (host === location.hostname || host.includes("claude")) return null;
  const known = [
    ["booking.com", "booking.com"], ["expedia", "expedia"], ["agoda", "agoda"],
    ["airbnb", "airbnb"], ["tripadvisor", "tripadvisor"], ["facebook", "facebook"],
    ["instagram", "instagram"], ["google", "google"],
  ];
  const hit = known.find(([k]) => host.includes(k));
  return { source: hit ? hit[1] : host, medium: "referral", campaign: "" };
}
function getSource() {
  const fresh = detectSource();
  if (fresh) {
    try { localStorage.setItem(SOURCE_KEY, JSON.stringify({ ...fresh, t: Date.now() })); } catch (_) {}
    return fresh;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(SOURCE_KEY));
    if (saved && Date.now() - saved.t < 30 * 864e5) return saved;
  } catch (_) {}
  return { source: "direct", medium: "", campaign: "" };
}
const visitor = getSource();

/* ---------- Google Analytics 4 (only loads once an ID is set) ---------- */
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
if (CONFIG.ga4) {
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + CONFIG.ga4;
  document.head.appendChild(s);
  gtag("js", new Date());
  gtag("config", CONFIG.ga4);
}
function track(event, params = {}) {
  gtag("event", event, { ...params, visitor_source: visitor.source });
}

/* ---------- WhatsApp, phone and Facebook links ---------- */
function waLink(message) {
  const tag = visitor.source !== "direct" ? `\n\n(Found you via: ${visitor.source})` : "";
  return `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(message + tag)}`;
}
document.querySelectorAll(".js-whatsapp").forEach((a) => {
  a.href = waLink(a.dataset.msg || "Hello Hotel Legacy Kijuguta");
  a.target = "_blank";
  a.rel = "noopener";
});
document.querySelectorAll(".js-facebook").forEach((a) => (a.href = CONFIG.facebook));

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-track]");
  if (el) track(el.dataset.track, { link_text: el.textContent.trim().slice(0, 60) });
});

/* ---------- Booking form → WhatsApp ---------- */
const form = document.getElementById("bookForm");
const errorBox = document.getElementById("formError");
const sendBox = document.getElementById("sendBox");
const sendLink = document.getElementById("sendLink");
const today = new Date().toISOString().slice(0, 10);
form.checkin.min = today;
form.checkout.min = today;
form.checkin.addEventListener("change", () => {
  form.checkout.min = form.checkin.value || today;
  if (form.checkout.value && form.checkout.value <= form.checkin.value) form.checkout.value = "";
});

function fmt(d) {
  return new Date(d + "T00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(form));
  let err = "";
  if (!f.name.trim()) err = "Please enter your name.";
  else if (!f.checkin || !f.checkout) err = "Please choose your check-in and check-out dates.";
  else if (f.checkout <= f.checkin) err = "Check-out must be after check-in.";
  errorBox.hidden = !err;
  errorBox.textContent = err;
  if (err) return;

  const nights = Math.round((new Date(f.checkout) - new Date(f.checkin)) / 864e5);
  const lines = [
    "Hello Hotel Legacy Kijuguta, I'd like to book:",
    `Name: ${f.name.trim()}`,
    `Check-in: ${fmt(f.checkin)}`,
    `Check-out: ${fmt(f.checkout)} (${nights} night${nights > 1 ? "s" : ""})`,
    `Guests: ${f.guests}`,
    `Room: ${f.room}`,
  ];
  if (f.note.trim()) lines.push(`Note: ${f.note.trim()}`);

  track("generate_lead", { nights, guests: f.guests, room: f.room });
  const url = waLink(lines.join("\n"));
  sendLink.href = url;
  sendBox.hidden = false;
  let opened = null;
  try { opened = window.open(url, "_blank", "noopener"); } catch (_) {}
  // Some browsers block pop-ups, so a visible link under the form always works.
  sendBox.querySelector("p").textContent = opened
    ? "WhatsApp should have opened. If not, use the button:"
    : "Your request is ready. Tap to send it on WhatsApp:";
});

/* ---------- Gallery lightbox ---------- */
const lb = document.getElementById("lightbox");
document.querySelectorAll(".g-item").forEach((b) =>
  b.addEventListener("click", () => {
    lb.querySelector("img").src = b.dataset.full;
    lb.querySelector("img").alt = b.querySelector("img").alt;
    lb.showModal();
  })
);
lb.addEventListener("click", () => lb.close());

document.getElementById("year").textContent = new Date().getFullYear();

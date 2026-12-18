const form = document.getElementById("rsvpForm");
const success = document.getElementById("successMessage1");
success.style.display="none";
const formError = document.getElementById("formError");
const copyIban = document.getElementById("copyIban");
const copyFeedback = document.getElementById("copyFeedback");
const progressBar = document.getElementById("progressBar");
const heroPhoto = document.querySelector(".hero-photo");
const nav = document.querySelector(".site-nav");

const rsvpStyles = document.createElement("link");
rsvpStyles.rel = "stylesheet";
rsvpStyles.href = "rsvp.css";
document.head.appendChild(rsvpStyles);

function updateCountdown() {
  const target = new Date("2027-05-22T11:45:00+02:00").getTime();
  const diff = Math.max(0, target - Date.now());
  const days = document.getElementById("days");
  const hours = document.getElementById("hours");
  const minutes = document.getElementById("minutes");
  const seconds = document.getElementById("seconds");
  if (!days) return;
  days.textContent = Math.floor(diff / 86400000);
  hours.textContent = String(Math.floor((diff % 86400000) / 3600000)).padStart(2, "0");
  minutes.textContent = String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0");
  seconds.textContent = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");
}
updateCountdown();
setInterval(updateCountdown, 1000);

function loadPhotoSlots() {
  document.querySelectorAll("[data-photo]").forEach((element) => {
    const path = element.dataset.photo;
    const image = new Image();
    image.onload = () => {
      if (element.classList.contains("hero-photo")) element.style.backgroundImage = `url("${path}")`;
      else {
        element.style.setProperty("--bg-image", `url("${path}")`);
        if (element.classList.contains("story-photo")) element.style.backgroundImage = `url("${path}")`;
      }
      element.classList.add("has-photo");
    };
    image.src = path;
  });
}
loadPhotoSlots();

let ticking = false;
function updateScrollEffects() {
  const scrollTop = window.scrollY;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const progress = maxScroll > 0 ? (scrollTop / maxScroll) * 100 : 0;
  if (progressBar) progressBar.style.width = `${progress}%`;
  if (nav) nav.style.background = scrollTop > 60 ? "rgba(30,42,33,.62)" : "rgba(30,42,33,.2)";
  if (heroPhoto && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) heroPhoto.style.transform = `translateY(${scrollTop * 0.12}px) scale(1.04)`;
  ticking = false;
}
window.addEventListener("scroll", () => {
  if (!ticking) {
    window.requestAnimationFrame(updateScrollEffects);
    ticking = true;
  }
}, { passive: true });
updateScrollEffects();

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) entry.target.classList.add("visible");
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach((element) => observer.observe(element));
}

const guestCount = document.getElementById("guestCount");
const namesList = document.getElementById("namesList");
const addName = document.getElementById("addName");
const attendanceFields = form ? [...form.querySelectorAll('input[name="attendance"]')] : [];
const detailGroups = form ? [...form.querySelectorAll("[data-rsvp-detail]")] : [];

function isAttending() {
  return form?.querySelector('input[name="attendance"]:checked')?.value === "si";
}

function renderNameFields() {
  if (!guestCount || !namesList) return;
  const count = Number(guestCount.value || 1);
  const current = [...namesList.querySelectorAll("input[name='participant_names[]']")].map((input) => input.value);
  namesList.innerHTML = "";
  for (let i = 0; i < count; i += 1) {
    const row = document.createElement("div");
    row.className = "names-row";
    const input = document.createElement("input");
    input.type = "text";
    input.name = "participant_names[]";
    input.placeholder = "Nome e cognome";
    input.required = true;
    input.disabled = !isAttending();
    input.value = current[i] || "";
    row.appendChild(input);
    if (count > 1) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.setAttribute("aria-label", `Rimuovi partecipante ${i + 1}`);
      remove.textContent = "×";
      remove.disabled = !isAttending();
      remove.addEventListener("click", () => {
        guestCount.value = String(Math.max(1, Number(guestCount.value) - 1));
        renderNameFields();
      });
      row.appendChild(remove);
    }
    namesList.appendChild(row);
  }
}

function syncRsvpMode() {
  if (!form || !attendanceFields.length) return;
  const attending = isAttending();
  detailGroups.forEach((group) => {
    group.hidden = !attending;
    group.querySelectorAll("input, select, textarea, button").forEach((field) => field.disabled = !attending);
  });
  if (guestCount && !attending) guestCount.value = "1";
  renderNameFields();
}

renderNameFields();
guestCount?.addEventListener("change", renderNameFields);
addName?.addEventListener("click", () => {
  if (!guestCount || !isAttending()) return;
  guestCount.value = String(Math.min(7, Number(guestCount.value || 1) + 1));
  renderNameFields();
});
attendanceFields.forEach((field) => field.addEventListener("change", syncRsvpMode));
syncRsvpMode();

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const endpoint = form.dataset.formEndpoint?.trim();
  const accessKey = form.querySelector('input[name="access_key"]')?.value?.trim();
  if (!endpoint || !accessKey || accessKey === "INSERISCI_QUI_LA_TUA_ACCESS_KEY") {
    alert("Il modulo RSVP non è ancora configurato: manca l'Access Key Web3Forms.");
    return;
  }
  if (formError) formError.hidden = true;
  const button = form.querySelector('button[type="submit"]');
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = "Inviato";
  try {
    const formData = new FormData(form);

    // Web3Forms usa il valore dell'attributo name come etichetta del campo nell'email.
    // Manteniamo i nomi tecnici nel codice e traduciamo i campi solo nei dati inviati.
    const fieldLabels = {
      attendance: "Partecipazione",
      guests: "Numero di partecipanti",
      "participant_names[]": "Nome e cognome del partecipante",
      children: "Bambini presenti",
      children_age: "Età dei bambini",
      highchair: "Seggioloni necessari",
      dietary: "Intolleranze o esigenze alimentari",
      notes: "Note aggiuntive"
    };

    Object.entries(fieldLabels).forEach(([technicalName, italianName]) => {
      const values = formData.getAll(technicalName);
      if (!values.length) return;
      formData.delete(technicalName);
      values.forEach((value) => formData.append(italianName, value));
    });

    const response = await fetch(endpoint, { method: "POST", body: formData, headers: { Accept: "application/json" } });
    if (!response.ok) {
      let message = "Non siamo riuscite a inviare la conferma. Riprova tra poco.";
      try {
        const data = await response.json();
        if (Array.isArray(data?.errors) && data.errors.length) message = data.errors.map((error) => error.message).join(" ");
      } catch {}
      throw new Error(message);
    }
    const attending = isAttending();
    form.reset();
    renderNameFields();
    form.querySelectorAll("input:not([type='hidden']), select, textarea").forEach((el) => el.disabled = true);
    button.hidden = true;
    detailGroups.forEach((group) => group.hidden = true);
    if (formError) formError.hidden = true;
    if (success) {
      success.style.display = "block";
      if (attending) {
        const giftSection = document.querySelector(".gift-section");
        giftSection?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        success.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  } catch (error) {
    if (formError) {
      formError.textContent = error?.message || "Non siamo riuscite a inviare la conferma. Riprova tra poco.";
      formError.hidden = false;
    } else alert(error?.message || "Non siamo riuscite a inviare la conferma. Riprova tra poco.");
    button.disabled = false;
    button.textContent = originalText;
  }
});

document.querySelectorAll(".faq-list details").forEach((detail) => {
  detail.addEventListener("toggle", () => {
    if (!detail.open) return;
    document.querySelectorAll(".faq-list details").forEach((other) => { if (other !== detail) other.open = false; });
  });
});

copyIban?.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(copyIban.dataset.iban);
    copyFeedback.textContent = "IBAN copiato.";
  } catch {
    copyFeedback.textContent = "Seleziona e copia l'IBAN manualmente.";
  }
  setTimeout(() => (copyFeedback.textContent = ""), 2500);
});

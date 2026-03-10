// ============================================================
// HEALTH MONITOR — script.js
// Three main sections:
//   1. Storage  – save/load medicines from localStorage
//   2. Medicine Page – add & delete medicines
//   3. Schedule Page – show status, mark taken, live clock
// ============================================================


// ─── 1. STORAGE HELPERS ─────────────────────────────────────

const KEY = "phm_medicines"; // key used in localStorage

// Get all medicines (returns an array)
function getMedicines() {
  const data = localStorage.getItem(KEY);
  return data ? JSON.parse(data) : [];
}

// Save the whole array back to localStorage
function saveMedicines(list) {
  localStorage.setItem(KEY, JSON.stringify(list));
}

// Add one medicine object to the list
function saveMedicine(med) {
  const list = getMedicines();
  list.push(med);
  saveMedicines(list);
}

// Remove a medicine by its id
function removeMedicine(id) {
  const list = getMedicines().filter(m => m.id !== id);
  saveMedicines(list);
}

// Set a medicine's status to "taken"
function markTaken(id) {
  const list = getMedicines();
  const med = list.find(m => m.id === id);
  if (med) med.status = "taken";
  saveMedicines(list);
}

// Simple unique ID generator
function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}


// ─── 2. MEDICINE PAGE ────────────────────────────────────────

function addMedicine() {
  try {

    const name = document.getElementById("med-name").value.trim();
    const dose = document.getElementById("med-dose").value.trim();
    const time = document.getElementById("med-time").value;

    if (!name || !dose || !time) {
      showToast("Please fill in all fields", "error");
      return;
    }

    const med = {
      id: makeId(),
      name: name,
      dose: dose,
      time: time,
      status: "upcoming"
    };

    saveMedicine(med);
    showToast("Medicine added!", "success");

    document.getElementById("med-name").value = "";
    document.getElementById("med-dose").value = "";
    document.getElementById("med-time").value = "";

    renderMedicineList();

  } catch (error) {
    console.error("Error adding medicine:", error);
    showToast("Something went wrong", "error");
  }
}

function deleteMedicine(id) {
  removeMedicine(id);
  showToast("Medicine removed", "info");
  renderMedicineList();
}

function renderMedicineList() {
  const tbody = document.getElementById("med-list");
  if (!tbody) return;

  const list = getMedicines().sort((a, b) => a.time.localeCompare(b.time));

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#94a3b8; padding:2rem;">No medicines added yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(med => `
    <tr>
      <td>${med.name}</td>
      <td>${med.dose}</td>
      <td>${med.time}</td>
      <td>
        <button class="btn btn-delete" onclick="deleteMedicine('${med.id}')">Remove</button>
      </td>
    </tr>
  `).join("");
}


// ─── 3. SCHEDULE PAGE ────────────────────────────────────────

// Work out if a medicine is upcoming / due / missed / taken
function getStatus(med) {
  if (med.status === "taken") return "taken";

  const now = new Date();
  const [h, m] = med.time.split(":").map(Number);

  const medTime = new Date();
  medTime.setHours(h, m, 0, 0);

  const diffMs = medTime - now; // positive = future, negative = past

  if (Math.abs(diffMs) <= 60000) return "due";      // within 1 minute
  if (diffMs < 0)                return "missed";   // in the past
  return "upcoming";
}

// Returns an HTML badge for a given status
function makeBadge(status) {
  const styles = {
    upcoming: { cls: "badge-upcoming", label: "Upcoming" },
    due:      { cls: "badge-due",      label: "Due Now"  },
    missed:   { cls: "badge-missed",   label: "Missed"   },
    taken:    { cls: "badge-taken",    label: "Taken"    }
  };
  const { cls, label } = styles[status];
  return `<span class="badge ${cls}"><span class="badge-dot"></span>${label}</span>`;
}

let lastAlerted = ""; // remember last alert so we don't repeat the sound

function renderSchedule() {
  const tbody = document.getElementById("schedule-body");
  if (!tbody) return;

  const list = getMedicines().sort((a, b) => a.time.localeCompare(b.time));

  // Update stat numbers
  document.getElementById("stat-total").textContent   = list.length;
  document.getElementById("stat-taken").textContent   = list.filter(m => m.status === "taken").length;
  document.getElementById("stat-pending").textContent = list.filter(m => getStatus(m) !== "taken").length;

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#94a3b8; padding:2rem;">No medicines scheduled.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(med => {
    const status = getStatus(med);

    // Play a beep sound when a dose is due (only once per medicine)
    if (status === "due" && lastAlerted !== med.id) {
      lastAlerted = med.id;
      const beep = new Audio("reminder.mp3");
      beep.play().catch(() => {}); // ignore error if no file
    }

    return `
      <tr>
        <td>
          ${med.name}
          <small>${med.dose}</small>
        </td>
        <td>${med.time}</td>
        <td>${makeBadge(status)}</td>
        <td>
          <button
            class="btn btn-taken"
            onclick="handleMarkTaken('${med.id}')"
            ${status === "taken" ? "disabled" : ""}
          >
            ${status === "taken" ? "✓ Taken" : "Mark Taken"}
          </button>
        </td>
      </tr>
    `;
  }).join("");
}

function handleMarkTaken(id) {
  markTaken(id);
  showToast("Medicine marked as taken!", "success");
  renderSchedule();
}

// Live clock on the schedule page
function startClock() {
  const timeEl = document.getElementById("live-time");
  const dateEl = document.getElementById("live-date");
  if (!timeEl) return;

  const DAYS   = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

  function tick() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    timeEl.textContent = `${hh}:${mm}:${ss}`;
    if (dateEl) {
      dateEl.textContent = `${DAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;
    }
  }

  tick();
  setInterval(tick, 1000);
}


// ─── PAGE SWITCHING ──────────────────────────────────────────

function showPage(name) {
  // Hide all pages
  document.getElementById("page-medicine").style.display = "none";
  document.getElementById("page-schedule").style.display  = "none";

  // Show selected page
  document.getElementById("page-" + name).style.display = "block";

  // Update active tab button
  document.getElementById("tab-medicine").classList.remove("active");
  document.getElementById("tab-schedule").classList.remove("active");
  document.getElementById("tab-" + name).classList.add("active");

  // Refresh content for the page we switched to
  if (name === "medicine") renderMedicineList();
  if (name === "schedule")  renderSchedule();
}


// ─── TOAST NOTIFICATION ──────────────────────────────────────

function showToast(msg, type = "info") {
  const icons = { success: "✓", error: "✕", info: "ℹ" };
  const toast = document.getElementById("toast");
  if (!toast) return;

  toast.className = `show ${type}`;
  toast.innerHTML = `<span>${icons[type]}</span> ${msg}`;

  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { toast.className = ""; }, 3000);
}


function checkMedicineReminder() {
  const list = getMedicines();

  list.forEach(med => {
    const status = getStatus(med);

    if (status === "due" && lastAlerted !== med.id) {
      lastAlerted = med.id;

      const beep = new Audio("reminder.mp3");
      beep.play().catch(() => {});

      showToast(`Time to take ${med.name}!`, "info");
    }
  });
}

// ─── BOOT ────────────────────────────────────────────────────

document.addEventListener("DOMContentLoaded", () => {

  renderMedicineList();
  startClock();

  // refresh schedule page
  setInterval(renderSchedule, 30000);

  // check reminders even on dashboard
  setInterval(checkMedicineReminder, 30000);

});

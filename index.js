

/* =========================================
   OUR LITTLE UNIVERSE
   Main JavaScript (Cloud Synced with Supabase)
========================================= */

const SUPABASE_URL = "https://unolmdcyrtiyvvnqhrtw.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_QoDFUSvXFy2EL-p_1yErvA_40InB-eA";

const memoryCache = {};

const DB = {
  get(key, fallback = []) {
    if (key in memoryCache) return memoryCache[key];
    try {
      const local = JSON.parse(localStorage.getItem("olu_" + key));
      return local ?? fallback;
    } catch {
      return fallback;
    }
  },

  set(key, value) {
    memoryCache[key] = value;
    try {
      localStorage.setItem("olu_" + key, JSON.stringify(value));
    } catch (err) {
      console.warn("LocalStorage quota/write warning:", err);
    }
    this.pushCloud(key, value);
  },

  async pushCloud(key, value) {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/universe_store?on_conflict=key`, {
        method: "POST",
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
          "Prefer": "resolution=merge-duplicates,return=representation"
        },
        body: JSON.stringify({
          key,
          value,
          updated_at: new Date().toISOString()
        })
      });
      if (!res.ok) {
        console.error("Supabase save failed:", await res.text());
      }
    } catch (err) {
      console.error("Cloud sync error:", err);
    }
  },

  async syncAllFromCloud() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/universe_store?select=key,value`, {
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`
        },
        cache: "no-store"
      });
      if (!res.ok) return;
      const rows = await res.json();
      if (!Array.isArray(rows)) return;
      rows.forEach(row => {
        if (!row || typeof row.key !== "string") return;
        memoryCache[row.key] = row.value;
        try {
          localStorage.setItem("olu_" + row.key, JSON.stringify(row.value));
        } catch (_) {}
      });
      if (typeof renderAll === "function") renderAll();
      if (typeof updateRelationshipCounter === "function") updateRelationshipCounter();
    } catch (err) {
      console.error("Initial load error:", err);
    }
  }
};

const $ = id => document.getElementById(id);

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function toast(message) {
  const el = $("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");

  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    el.classList.remove("show");
  }, 2400);
}

function emptyState(message) {
  return `<div class="panel" style="grid-column:1/-1;text-align:center;padding:35px;color:var(--cream-soft);font-size:12px">${escapeHTML(message)}</div>`;
}

/* =========================================
   LOGIN GATE & LOCK
========================================= */

const UNLOCK_STATE_KEY = "olu_unlocked_session";

function hideLoginGate() {
  const screen = $("loginScreen");
  if (!screen) return;
  screen.style.setProperty("display", "none", "important");
  screen.style.visibility = "hidden";
  screen.style.opacity = "0";
  screen.style.pointerEvents = "none";
}

function showLoginGate() {
  const screen = $("loginScreen");
  if (!screen) return;
  screen.style.setProperty("display", "flex", "important");
  screen.style.visibility = "visible";
  screen.style.opacity = "1";
  screen.style.pointerEvents = "auto";
}

function initLoginGate() {
  const screen = $("loginScreen");
  const form = $("loginForm");
  const input = $("loginPasswordInput");
  const errMsg = $("loginErrorMsg");
  const lockBtn = $("lockUniverseBtn");

  if (!screen) return;

  const isUnlocked =
    sessionStorage.getItem(UNLOCK_STATE_KEY) === "1" ||
    localStorage.getItem(UNLOCK_STATE_KEY) === "1";

  if (isUnlocked) {
    hideLoginGate();
  } else {
    showLoginGate();
  }

  const unlockHandler = event => {
    if (event) event.preventDefault();
    sessionStorage.setItem(UNLOCK_STATE_KEY, "1");
    localStorage.setItem(UNLOCK_STATE_KEY, "1");
    if (errMsg) errMsg.style.display = "none";
    hideLoginGate();
    if (input) input.value = "";
    if (typeof renderAll === "function") renderAll();
    DB.syncAllFromCloud();
  };

  form?.addEventListener("submit", unlockHandler);

  // Fallback if form isn't wrapped properly or submit button is clicked directly
  const submitBtn = form?.querySelector('button[type="submit"], button:not([type="button"])');
  submitBtn?.addEventListener("click", unlockHandler);

  lockBtn?.addEventListener("click", () => {
    sessionStorage.removeItem(UNLOCK_STATE_KEY);
    localStorage.removeItem(UNLOCK_STATE_KEY);
    showLoginGate();
    if (input) input.value = "";
    toast("Locked ♡");
  });
}

/* =========================================
   NAVIGATION
========================================= */

const pageNames = {
  home: "Home",
  memories: "Our Memories",
  story: "Our Story",
  childhood: "Little Us",
  letters: "Letters to You",
  kisses: "Kiss Voice Notes",
  safe: "A Safe Place",
  health: "Our Health",
  achievements: "Our Little Wins",
  plans: "Our Plans & Future",
  promises: "Promises We Keep",
  food: "Made With Love",
  wishes: "A Jar Full of Us",
  wedding: "The Day We Dream Of",
  private: "My Private Space",
  about: "All About Us"
};

function showPage(name) {
  if (!pageNames[name]) return;

  document.querySelectorAll(".page").forEach(page => page.classList.remove("active"));
  $("page-" + name)?.classList.add("active");

  document.querySelectorAll(".nav-item").forEach(item => {
    item.classList.toggle("active", item.dataset.page === name);
  });

  if ($("currentPage")) $("currentPage").textContent = pageNames[name];
  $("sidebar")?.classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
  renderAll();
}

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.go));
});

$("menuToggle")?.addEventListener("click", () => {
  $("sidebar")?.classList.toggle("open");
});

document.addEventListener("click", event => {
  if (
    window.innerWidth <= 760 &&
    $("sidebar") &&
    $("menuToggle") &&
    !$("sidebar").contains(event.target) &&
    !$("menuToggle").contains(event.target)
  ) {
    $("sidebar").classList.remove("open");
  }
});

/* =========================================
   MODAL & FILE UTILS
========================================= */

function openModal(title, content) {
  if (!$("modalContent") || !$("modal")) return;
  $("modalContent").innerHTML = `<h2>${escapeHTML(title)}</h2>${content}`;
  $("modal").classList.add("show");
}

function closeModal() {
  $("modal")?.classList.remove("show");
}

$("modalClose")?.addEventListener("click", closeModal);
$("modal")?.addEventListener("click", event => {
  if (event.target === $("modal")) closeModal();
});

function readFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve("");
    if (file.size > 2 * 1024 * 1024) {
      return reject(new Error("Please choose a file smaller than 2 MB."));
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function deleteItem(key, id) {
  const items = DB.get(key).filter(item => item.id !== id);
  DB.set(key, items);
  renderAll();
  toast("Removed successfully");
}

/* =========================================
   AUTO RELATIONSHIP & ANNIVERSARY COUNTER
========================================= */

function initRelationshipCounter() {
  const toggleBtn = $("toggleCounterSettings");
  const settingsBox = $("counterSettingsBox");
  const saveBtn = $("saveCounterDatesBtn");
  const startInput = $("togetherStartDate");
  const annivInput = $("nextAnniversaryDate");

  const saved = DB.get("relationship_dates", { start: "", anniversary: "" });
  if (startInput) startInput.value = saved.start || "";
  if (annivInput) annivInput.value = saved.anniversary || "";

  if (toggleBtn && settingsBox) {
    toggleBtn.addEventListener("click", () => {
      const isHidden = settingsBox.style.display === "none";
      settingsBox.style.display = isHidden ? "block" : "none";
    });
  }

  if (saveBtn) {
    saveBtn.addEventListener("click", () => {
      DB.set("relationship_dates", {
        start: startInput?.value || "",
        anniversary: annivInput?.value || ""
      });
      if (settingsBox) settingsBox.style.display = "none";
      updateRelationshipCounter();
      toast("Dates saved ♡");
    });
  }

  updateRelationshipCounter();
  setInterval(updateRelationshipCounter, 1000);
}

function updateRelationshipCounter() {
  const daysEl = $("daysTogetherCount");
  const ymEl = $("yearsMonthsTogether");
  const annivEl = $("daysToAnniversaryCount");
  const clockEl = $("liveClockTimer");

  if (!daysEl || !ymEl || !annivEl || !clockEl) return;

  const now = new Date();
  clockEl.textContent = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });

  const saved = DB.get("relationship_dates", { start: "", anniversary: "" });

  if ($("togetherStartDate") && document.activeElement !== $("togetherStartDate")) {
    $("togetherStartDate").value = saved.start || "";
  }
  if ($("nextAnniversaryDate") && document.activeElement !== $("nextAnniversaryDate")) {
    $("nextAnniversaryDate").value = saved.anniversary || "";
  }

  if (saved.start) {
    const start = new Date(saved.start + "T00:00:00");
    if (!Number.isNaN(start.getTime())) {
      const diffMs = now.getTime() - start.getTime();
      const diffDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
      daysEl.textContent = String(diffDays);

      let years = now.getFullYear() - start.getFullYear();
      let months = now.getMonth() - start.getMonth();
      if (now.getDate() < start.getDate()) {
        months -= 1;
      }
      if (months < 0) {
        years -= 1;
        months += 12;
      }
      years = Math.max(0, years);
      months = Math.max(0, months);
      ymEl.textContent = `${years}y ${months}m`;
    }
  } else {
    daysEl.textContent = "0";
    ymEl.textContent = "Set date";
  }

  if (saved.anniversary) {
    const anniv = new Date(saved.anniversary + "T00:00:00");
    if (!Number.isNaN(anniv.getTime())) {
      const diffAnniv = Math.ceil((anniv.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      annivEl.textContent = diffAnniv > 0 ? `${diffAnniv}d` : diffAnniv === 0 ? "Today! 🎉" : "Passed";
    }
  } else {
    annivEl.textContent = "--";
  }
}

/* =========================================
   MEMORIES
========================================= */

let memoryFilter = "all";

$("addMemoryBtn")?.addEventListener("click", () => {
  openModal("Add a new memory", `
    <form id="memoryForm">
      <label>Memory title
        <input name="title" placeholder="A beautiful day..." required>
      </label>
      <label>Description
        <textarea name="description" placeholder="Tell us about this moment..."></textarea>
      </label>
      <label>Photo or video
        <input name="media" type="file" accept="image/*,video/*">
      </label>
      <button class="primary-btn">Save memory ♡</button>
    </form>
  `);

  $("memoryForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.target;
    const file = form.media.files[0];

    try {
      const media = await readFile(file);
      const item = {
        id: uid(),
        title: form.title.value.trim(),
        description: form.description.value.trim(),
        media,
        type: file?.type.startsWith("video") ? "video" : "photo",
        date: new Date().toLocaleDateString()
      };

      const memories = DB.get("memories");
      memories.unshift(item);
      DB.set("memories", memories);

      closeModal();
      renderAll();
      toast("A new memory was saved ♡");
    } catch (error) {
      toast(error.message || "Could not read the file");
    }
  });
});

document.querySelectorAll("[data-filter]").forEach(button => {
  button.addEventListener("click", () => {
    memoryFilter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(btn => {
      btn.classList.toggle("active", btn === button);
    });
    renderMemories();
  });
});

function renderMemories() {
  if (!$("memoryGrid")) return;
  const memories = DB.get("memories").filter(item =>
    memoryFilter === "all" || item.type === memoryFilter
  );

  $("memoryGrid").innerHTML = memories.length
    ? memories.map(item => `
      <article class="memory-card">
        ${
          item.media
            ? item.type === "video"
              ? `<video src="${item.media}" controls></video>`
              : `<img src="${item.media}" alt="${escapeHTML(item.title)}">`
            : `<div class="empty-art" style="height:150px;display:grid;place-items:center">✧</div>`
        }
        <div class="memory-content">
          <h3>${escapeHTML(item.title)}</h3>
          <p>${escapeHTML(item.description)}</p>
          <div class="card-actions">
            <small class="muted">${escapeHTML(item.date)}</small>
            <button class="delete-btn" data-delete-memory="${item.id}">Delete</button>
          </div>
        </div>
      </article>
    `).join("")
    : emptyState("Our next beautiful memory belongs here ♡");
}

/* =========================================
   CHILDHOOD PHOTOS
========================================= */

async function saveChildPhoto(inputId, storageKey) {
  const input = $(inputId);
  if (!input) return;
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (!file) return;

    try {
      const image = await readFile(file);
      DB.set(storageKey, image);
      renderChildhood();
      toast("Childhood photo saved ♡");
    } catch (error) {
      toast(error.message);
    }
    input.value = "";
  });
}

function renderChildhood() {
  if (!$("childImageN") || !$("childImageA")) return;
  const n = DB.get("child_n", "");
  const a = DB.get("child_a", "");

  $("childImageN").innerHTML = n
    ? `<img src="${n}" alt="Niyayesh childhood photo">`
    : "<span>✧</span>";

  $("childImageA").innerHTML = a
    ? `<img src="${a}" alt="Artin childhood photo">`
    : "<span>✧</span>";
}

saveChildPhoto("childUploadN", "child_n");
saveChildPhoto("childUploadA", "child_a");

/* =========================================
   OUR STORY
========================================= */

$("addTimelineBtn")?.addEventListener("click", () => {
  openModal("Add a chapter", `
    <form id="timelineForm">
      <label>Chapter title
        <input name="title" required placeholder="Our first meeting...">
      </label>
      <label>Date
        <input name="date" type="date">
      </label>
      <label>Story
        <textarea name="description" required placeholder="What happened?"></textarea>
      </label>
      <button class="primary-btn">Save chapter</button>
    </form>
  `);

  $("timelineForm")?.addEventListener("submit", event => {
    event.preventDefault();
    const form = event.target;
    const items = DB.get("timeline");
    items.push({
      id: uid(),
      title: form.title.value.trim(),
      date: form.date.value,
      description: form.description.value.trim()
    });
    DB.set("timeline", items);
    closeModal();
    renderAll();
    toast("New chapter added ✦");
  });
});

function renderTimeline() {
  if (!$("timeline")) return;
  const items = DB.get("timeline");
  $("timeline").innerHTML = items.length
    ? items.map(item => `
      <article class="timeline-item">
        <time>${escapeHTML(item.date || "A special day")}</time>
        <h3>${escapeHTML(item.title)}</h3>
        <p>${escapeHTML(item.description)}</p>
        <button class="delete-btn" data-delete-timeline="${item.id}">Delete</button>
      </article>
    `).join("")
    : emptyState("Our story is waiting for its first chapter...");
}

/* =========================================
   LETTERS & REPLIES UNDER LETTERS
========================================= */

$("saveLetterBtn")?.addEventListener("click", () => {
  const from = $("letterFrom")?.value || "Niyayesh";
  const title = $("letterTitle")?.value.trim();
  const body = $("letterBody")?.value.trim();
  if (!title || !body) return toast("Write a title and a letter first.");

  const letters = DB.get("letters");
  letters.unshift({
    id: uid(),
    from,
    title,
    body,
    date: new Date().toLocaleDateString(),
    replies: []
  });
  DB.set("letters", letters);
  if ($("letterTitle")) $("letterTitle").value = "";
  if ($("letterBody")) $("letterBody").value = "";
  renderAll();
  toast("Your letter has been saved ♡");
});

function renderLetters() {
  if (!$("letterGrid")) return;
  const letters = DB.get("letters");
  $("letterGrid").innerHTML = letters.length
    ? letters.map(item => {
      const replies = Array.isArray(item.replies) ? item.replies : [];
      return `
      <article class="letter-card">
        <span class="promise-badge">From ${escapeHTML(item.from || "Love")}</span>
        <h3>${escapeHTML(item.title)}</h3>
        <p>${escapeHTML(item.body)}</p>
        <small>${escapeHTML(item.date)}</small>

        <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border)">
          <span class="eyebrow" style="margin-bottom:8px">REPLIES (${replies.length})</span>

          ${replies.map(r => `
            <div style="background:var(--burgundy-input);border:1px solid var(--border);border-radius:10px;padding:9px 11px;margin-bottom:8px;font-size:11px">
              <strong style="color:var(--sky-accent)">${escapeHTML(r.sender)}:</strong>
              <span>${escapeHTML(r.text)}</span>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px">
                <small style="margin:0;font-size:9px">${escapeHTML(r.date)}</small>
                <button type="button" class="delete-btn" data-delete-reply="${item.id}:${r.id}">×</button>
              </div>
            </div>
          `).join("")}

          <div style="display:flex;gap:6px;margin-top:8px">
            <select id="replySender-${item.id}" style="width:105px;padding:8px;font-size:11px;min-height:38px">
              <option value="Artin">Artin</option>
              <option value="Niyayesh">Niyayesh</option>
            </select>
            <input id="replyInput-${item.id}" placeholder="Write a reply..." style="padding:8px 10px;font-size:11px;min-height:38px">
            <button type="button" class="small-btn" data-add-reply="${item.id}" style="min-height:38px">Reply</button>
          </div>
        </div>

        <div style="margin-top:10px;text-align:right">
          <button class="delete-btn" data-delete-letter="${item.id}">Delete letter</button>
        </div>
      </article>
    `;
    }).join("")
    : emptyState("No letters yet. Maybe write the first one?");
}

/* =========================================
   KISS VOICE NOTES (AUDIO RECORDER)
========================================= */

let mediaRecorder = null;
let recordedChunks = [];

if ($("recordKissBtn")) {
  $("recordKissBtn").addEventListener("click", async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordedChunks = [];
      mediaRecorder = new MediaRecorder(stream);

      mediaRecorder.ondataavailable = event => {
        if (event.data.size > 0) recordedChunks.push(event.data);
      };

      mediaRecorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        const blob = new Blob(recordedChunks, { type: "audio/webm" });
        const reader = new FileReader();

        reader.onloadend = () => {
          const sender = $("kissSender")?.value || "Love";
          const title = $("kissTitle")?.value.trim() || "Sweet Kiss 💋";
          const kisses = DB.get("kisses");

          kisses.unshift({
            id: uid(),
            sender,
            title,
            audio: reader.result,
            date: new Date().toLocaleString()
          });

          DB.set("kisses", kisses);
          if ($("kissTitle")) $("kissTitle").value = "";
          if ($("kissRecordStatus")) $("kissRecordStatus").textContent = "Kiss voice note sent & saved 💋";
          renderAll();
          toast("Kiss voice note saved 💋");
        };

        reader.readAsDataURL(blob);
      };

      mediaRecorder.start();
      $("recordKissBtn").style.display = "none";
      if ($("stopKissBtn")) $("stopKissBtn").style.display = "inline-flex";
      if ($("kissRecordStatus")) $("kissRecordStatus").textContent = "Recording... send a sweet kiss now 💋";
    } catch {
      toast("Please allow microphone access to record a kiss voice note.");
    }
  });
}

if ($("stopKissBtn")) {
  $("stopKissBtn").addEventListener("click", () => {
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    }
    $("stopKissBtn").style.display = "none";
    if ($("recordKissBtn")) $("recordKissBtn").style.display = "inline-flex";
  });
}

function renderKisses() {
  if (!$("kissGrid")) return;
  const kisses = DB.get("kisses");

  $("kissGrid").innerHTML = kisses.length
    ? kisses.map(item => `
      <article class="letter-card">
        <span class="promise-badge">${escapeHTML(item.sender)}</span>
        <h3>${escapeHTML(item.title)}</h3>
        <audio controls src="${item.audio}" style="width:100%;margin-top:8px;border-radius:10px"></audio>
        <small>${escapeHTML(item.date)}</small>
        <button class="delete-btn" data-delete-kiss="${item.id}">Delete</button>
      </article>
    `).join("")
    : emptyState("No kiss voice notes yet. Tap record to send the first mwah 💋");
}

/* =========================================
   SAFE PLACE
========================================= */

$("saveSafeBtn")?.addEventListener("click", () => {
  const body = $("safeBody")?.value.trim();
  if (!body) return toast("Write something first.");

  const notes = DB.get("safe");
  notes.unshift({ id: uid(), body, date: new Date().toLocaleDateString() });
  DB.set("safe", notes);
  if ($("safeBody")) $("safeBody").value = "";
  renderSafe();
  toast("Your note has been saved.");
});

function renderSafe() {
  if (!$("safeNotes")) return;
  const notes = DB.get("safe");
  $("safeNotes").innerHTML = notes.length
    ? notes.map(item => `
      <div class="note-card">
        <p>${escapeHTML(item.body)}</p>
        <small class="muted">${escapeHTML(item.date)}</small>
        <button class="delete-btn" data-delete-safe="${item.id}">Delete</button>
      </div>
    `).join("")
    : "";
}

/* =========================================
   HEALTH (PERIOD, FIBER, CRY, VITAMINS, SHOWER)
========================================= */

$("savePeriod")?.addEventListener("click", () => {
  const person = $("periodPerson")?.value || "Niyayesh";
  const cycleLength = Number($("cycleLength")?.value || 28);
  const pmsDays = Number($("pmsDays")?.value || 5);
  const start = $("periodStart")?.value || "";
  const end = $("periodEnd")?.value || "";

  if (!start) return toast("Please choose a period start date.");

  const records = DB.get("health_periods", []);
  records.unshift({
    id: uid(),
    person,
    cycleLength,
    pmsDays,
    start,
    end,
    savedAt: new Date().toLocaleDateString()
  });
  DB.set("health_periods", records);
  renderHealth();
  toast("Period & PMS saved ♡");
});

$("saveFiberBtn")?.addEventListener("click", () => {
  const person = $("fiberPerson")?.value || "Niyayesh";
  const grams = Number($("fiberGrams")?.value || 0);
  const notes = $("fiberNotes")?.value.trim() || "";

  if (!grams || grams <= 0) return toast("Enter fiber grams first.");

  const items = DB.get("health_fiber", []);
  items.unshift({
    id: uid(),
    person,
    grams,
    notes,
    date: new Date().toLocaleDateString()
  });
  DB.set("health_fiber", items);
  if ($("fiberGrams")) $("fiberGrams").value = "";
  if ($("fiberNotes")) $("fiberNotes").value = "";
  renderHealth();
  toast("Fiber intake saved 🌿");
});

$("saveCry")?.addEventListener("click", () => {
  const person = $("cryPerson")?.value || "Niyayesh";
  const date = $("cryDate")?.value || new Date().toISOString().slice(0, 10);
  const time = $("cryTime")?.value || "";
  const duration = $("cryDuration")?.value.trim() || "";
  const mood = $("cryMood")?.value || "Crying / Sad";
  const reason = $("cryReason")?.value.trim() || "";

  const items = DB.get("health_cry", []);
  items.unshift({
    id: uid(),
    person,
    date,
    time,
    duration,
    mood,
    reason
  });
  DB.set("health_cry", items);
  if ($("cryDuration")) $("cryDuration").value = "";
  if ($("cryReason")) $("cryReason").value = "";
  renderHealth();
  toast("Feelings recorded ♡");
});

$("saveVitamin")?.addEventListener("click", () => {
  const person = $("vitaminPerson")?.value || "Niyayesh";
  const name = $("vitaminName")?.value.trim() || "";
  const target = $("vitaminTarget")?.value.trim() || "";
  const taken = $("vitaminTaken")?.value.trim() || "";

  if (!name) return toast("Enter vitamin name first.");

  const items = DB.get("health_vitamins", []);
  items.unshift({
    id: uid(),
    person,
    name,
    target,
    taken,
    date: new Date().toLocaleDateString()
  });
  DB.set("health_vitamins", items);
  if ($("vitaminName")) $("vitaminName").value = "";
  if ($("vitaminTarget")) $("vitaminTarget").value = "";
  if ($("vitaminTaken")) $("vitaminTaken").value = "";
  renderHealth();
  toast("Vitamin saved");
});

$("saveShower")?.addEventListener("click", () => {
  const person = $("showerPerson")?.value || "Niyayesh";
  const date = $("showerDate")?.value || new Date().toISOString().slice(0, 10);
  const time = $("showerTime")?.value || "";

  const items = DB.get("health_shower", []);
  items.unshift({
    id: uid(),
    person,
    date,
    time
  });
  DB.set("health_shower", items);
  renderHealth();
  toast("Shower time saved");
});

function renderHealth() {
  if (!$("periodResult")) return;

  const periods = DB.get("health_periods", []);
  if (periods.length) {
    const latest = periods[0];
    const startDate = new Date(latest.start + "T00:00:00");
    let nextStartStr = "--";
    let pmsStartStr = "--";
    if (!Number.isNaN(startDate.getTime())) {
      const nextStart = new Date(startDate.getTime() + latest.cycleLength * 86400000);
      const pmsStart = new Date(nextStart.getTime() - latest.pmsDays * 86400000);
      nextStartStr = nextStart.toLocaleDateString();
      pmsStartStr = pmsStart.toLocaleDateString();
    }
    $("periodResult").innerHTML = `
      <strong>${escapeHTML(latest.person)}</strong> • Start: <strong>${escapeHTML(latest.start)}</strong>
      ${latest.end ? `→ End: <strong>${escapeHTML(latest.end)}</strong>` : ""}<br>
      PMS starts around: <strong>${escapeHTML(pmsStartStr)}</strong> • Next period: <strong>${escapeHTML(nextStartStr)}</strong>
    `;
  } else {
    $("periodResult").textContent = "No period data yet.";
  }

  if ($("periodHistory")) {
    $("periodHistory").innerHTML = periods.map(p => `
      <div class="plan-row" style="margin-top:8px">
        <span>${escapeHTML(p.person)}: ${escapeHTML(p.start)} (${p.cycleLength}d cycle)</span>
        <button type="button" class="delete-btn" data-delete-health="health_periods:${p.id}">×</button>
      </div>
    `).join("");
  }

  const fibers = DB.get("health_fiber", []);
  const todayStr = new Date().toLocaleDateString();
  const todayGrams = fibers
    .filter(f => f.date === todayStr)
    .reduce((sum, f) => sum + Number(f.grams || 0), 0);

  if ($("fiberTodayTotal")) {
    $("fiberTodayTotal").textContent = `Today's total: ${todayGrams}g`;
  }
  if ($("fiberList")) {
    $("fiberList").innerHTML = fibers.map(f => `
      <div class="plan-row" style="margin-top:8px">
        <span><strong>${escapeHTML(f.person)}</strong>: ${escapeHTML(f.grams)}g ${f.notes ? `— ${escapeHTML(f.notes)}` : ""}</span>
        <button type="button" class="delete-btn" data-delete-health="health_fiber:${f.id}">×</button>
      </div>
    `).join("");
  }

  const cries = DB.get("health_cry", []);
  if ($("cryList")) {
    $("cryList").innerHTML = cries.map(c => `
      <div class="plan-row" style="margin-top:8px">
        <span><strong>${escapeHTML(c.person)}</strong> (${escapeHTML(c.mood)}) • ${escapeHTML(c.date)} ${escapeHTML(c.time)} ${c.duration ? `(${escapeHTML(c.duration)})` : ""}</span>
        <button type="button" class="delete-btn" data-delete-health="health_cry:${c.id}">×</button>
      </div>
    `).join("");
  }

  const vitamins = DB.get("health_vitamins", []);
  if ($("vitaminList")) {
    $("vitaminList").innerHTML = vitamins.map(v => `
      <div class="plan-row" style="margin-top:8px">
        <span><strong>${escapeHTML(v.person)}</strong>: ${escapeHTML(v.name)} (${escapeHTML(v.taken || v.target || "logged")})</span>
        <button type="button" class="delete-btn" data-delete-health="health_vitamins:${v.id}">×</button>
      </div>
    `).join("");
  }

  const showers = DB.get("health_shower", []);
  if ($("showerList")) {
    $("showerList").innerHTML = showers.map(s => `
      <div class="plan-row" style="margin-top:8px">
        <span><strong>${escapeHTML(s.person)}</strong> • ${escapeHTML(s.date)} ${escapeHTML(s.time)}</span>
        <button type="button" class="delete-btn" data-delete-health="health_shower:${s.id}">×</button>
      </div>
    `).join("");
  }

  if ($("healthSummary")) {
    $("healthSummary").innerHTML = `
      <p class="muted">
        Periods logged: <strong>${periods.length}</strong> •
        Fiber logs: <strong>${fibers.length}</strong> •
        Emotion logs: <strong>${cries.length}</strong> •
        Vitamins logged: <strong>${vitamins.length}</strong> •
        Showers logged: <strong>${showers.length}</strong>
      </p>
    `;
  }
}

/* =========================================
   ACHIEVEMENTS (OUR LITTLE WINS)
========================================= */

let achievementFilter = "all";

$("saveAchievement")?.addEventListener("click", () => {
  const person = $("achievementPerson")?.value || "Both";
  const title = $("achievementTitle")?.value.trim() || "";
  const date = $("achievementDate")?.value || new Date().toISOString().slice(0, 10);
  const type = $("achievementType")?.value || "success";
  const description = $("achievementDescription")?.value.trim() || "";

  if (!title) return toast("Please write what happened.");

  const items = DB.get("achievements", []);
  items.unshift({
    id: uid(),
    person,
    title,
    date,
    type,
    description
  });
  DB.set("achievements", items);

  if ($("achievementTitle")) $("achievementTitle").value = "";
  if ($("achievementDescription")) $("achievementDescription").value = "";
  renderAchievements();
  toast("Achievement saved ♡");
});

document.querySelectorAll("[data-achievement-filter]").forEach(btn => {
  btn.addEventListener("click", () => {
    achievementFilter = btn.dataset.achievementFilter;
    document.querySelectorAll("[data-achievement-filter]").forEach(b => {
      b.classList.toggle("active", b === btn);
    });
    renderAchievements();
  });
});

function renderAchievements() {
  if (!$("achievementGrid")) return;
  const items = DB.get("achievements", []).filter(item =>
    achievementFilter === "all" || item.person === achievementFilter
  );

  $("achievementGrid").innerHTML = items.length
    ? items.map(item => `
      <article class="promise-card">
        <span class="promise-badge">${escapeHTML(item.person)} • ${escapeHTML(item.type)}</span>
        <h3>${escapeHTML(item.title)}</h3>
        ${item.description ? `<p>${escapeHTML(item.description)}</p>` : ""}
        <small>${escapeHTML(item.date)}</small>
        <button class="delete-btn" data-delete-achievement="${item.id}">Delete</button>
      </article>
    `).join("")
    : emptyState("No achievements yet. Celebrate your next little win ✦");
}

/* =========================================
   ANNIVERSARY CHECKLIST & FUTURE PLANS
========================================= */

let futurePlanFilter = "all";

$("addAnniversaryBtn")?.addEventListener("click", () => {
  const input = $("anniversaryInput");
  const title = input?.value.trim();
  if (!title) return;

  const items = DB.get("anniversary");
  items.push({ id: uid(), title, done: false });
  DB.set("anniversary", items);
  input.value = "";
  renderPlans();
});

function renderAnniversary() {
  if (!$("anniversaryProgress") || !$("anniversaryPercent") || !$("anniversaryList")) return;
  const items = DB.get("anniversary");
  const completed = items.filter(item => item.done).length;
  const percent = items.length ? Math.round((completed / items.length) * 100) : 0;

  $("anniversaryProgress").style.width = percent + "%";
  $("anniversaryPercent").textContent = percent + "% completed";

  $("anniversaryList").innerHTML = items.map(item => `
    <label class="check-row ${item.done ? "done" : ""}">
      <input type="checkbox" data-check-anniversary="${item.id}" ${item.done ? "checked" : ""}>
      <span style="flex:1">${escapeHTML(item.title)}</span>
      <button type="button" class="delete-btn" data-delete-anniversary="${item.id}">×</button>
    </label>
  `).join("");
}

$("addPlanBtn")?.addEventListener("click", () => {
  const input = $("planInput");
  const owner = $("planOwnerSelect")?.value || "Both";
  const title = input?.value.trim();
  if (!title) return toast("Write a plan for the future first.");

  const plans = DB.get("plans");
  plans.unshift({
    id: uid(),
    owner,
    title,
    done: false
  });
  DB.set("plans", plans);
  input.value = "";
  renderPlans();
  toast("Future plan saved ♡");
});

document.querySelectorAll("[data-plan-owner]").forEach(btn => {
  btn.addEventListener("click", () => {
    futurePlanFilter = btn.dataset.planOwner;
    document.querySelectorAll("[data-plan-owner]").forEach(b => {
      b.classList.toggle("active", b === btn);
    });
    renderPlans();
  });
});

function renderPlans() {
  renderAnniversary();
  if (!$("planList")) return;

  const plans = DB.get("plans").filter(item =>
    futurePlanFilter === "all" || (item.owner || "Both") === futurePlanFilter
  );

  $("planList").innerHTML = plans.length
    ? plans.map(item => `
      <label class="check-row ${item.done ? "done" : ""}">
        <input type="checkbox" data-check-plan="${item.id}" ${item.done ? "checked" : ""}>
        <span class="owner-tag">${escapeHTML(item.owner || "Both")}</span>
        <span style="flex:1">${escapeHTML(item.title)}</span>
        <button type="button" class="delete-btn" data-delete-plan="${item.id}">×</button>
      </label>
    `).join("")
    : `<p class="muted">No future plans in this view yet.</p>`;
}

/* =========================================
   PROMISES WE NEVER FORGET
========================================= */

$("savePromiseBtn")?.addEventListener("click", () => {
  const who = $("promiseWho")?.value || "Both of us";
  const date = $("promiseDate")?.value || new Date().toISOString().slice(0, 10);
  const title = $("promiseTitle")?.value.trim();
  const body = $("promiseBody")?.value.trim();

  if (!title) return toast("Please write a promise title.");

  const promises = DB.get("promises");
  promises.unshift({
    id: uid(),
    who,
    date,
    title,
    body
  });
  DB.set("promises", promises);

  if ($("promiseTitle")) $("promiseTitle").value = "";
  if ($("promiseBody")) $("promiseBody").value = "";
  if ($("promiseDate")) $("promiseDate").value = "";

  renderAll();
  toast("Promise saved to never forget ♡");
});

function renderPromises() {
  const promises = DB.get("promises");
  if (!$("promiseGrid")) return;

  $("promiseGrid").innerHTML = promises.length
    ? promises.map(item => `
      <article class="promise-card">
        <span class="promise-badge">${escapeHTML(item.who || "Both of us")}</span>
        <h3>${escapeHTML(item.title)}</h3>
        ${item.body ? `<p>${escapeHTML(item.body)}</p>` : ""}
        <small>Promise date: ${escapeHTML(item.date || "")}</small>
        <button class="delete-btn" data-delete-promise="${item.id}">Delete</button>
      </article>
    `).join("")
    : emptyState("Write the first promise you never want to forget ♡");
}

/* =========================================
   FOOD & WISHES & WEDDING
========================================= */

$("addFoodBtn")?.addEventListener("click", () => {
  openModal("Add a meal ♡", `
    <form id="foodForm">
      <label>Meal name<input name="title" required placeholder="Homemade pasta..."></label>
      <label>Little description<textarea name="description" placeholder="Why do I want to make this?"></textarea></label>
      <label>Recipe or ingredients<textarea name="recipe" placeholder="What will I need?"></textarea></label>
      <label>Meal photo<input name="photo" type="file" accept="image/*"></label>
      <label>Status
        <select name="status">
          <option value="planned">I want to make this</option>
          <option value="done">Already made it</option>
        </select>
      </label>
      <button class="primary-btn">Add to my recipe collection</button>
    </form>
  `);

  $("foodForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.target;
    try {
      const photo = await readFile(form.photo.files[0]);
      const foods = DB.get("foods");
      foods.unshift({
        id: uid(),
        title: form.title.value.trim(),
        description: form.description.value.trim(),
        recipe: form.recipe.value.trim(),
        photo,
        status: form.status.value
      });
      DB.set("foods", foods);
      closeModal();
      renderAll();
      toast("A delicious idea has been added ♡");
    } catch (error) {
      toast(error.message);
    }
  });
});

function renderFood() {
  if (!$("foodGrid")) return;
  const foods = DB.get("foods");
  $("foodGrid").innerHTML = foods.length
    ? foods.map(item => `
      <article class="food-card">
        ${item.photo ? `<img src="${item.photo}" alt="${escapeHTML(item.title)}">` : `<div class="empty-art" style="height:170px;display:grid;place-items:center">♡</div>`}
        <div class="food-content">
          <h3>${escapeHTML(item.title)}</h3>
          <p>${escapeHTML(item.description)}</p>
          <span class="food-status ${item.status === "done" ? "done" : ""}">
            ${item.status === "done" ? "Already made ♡" : "On my cooking list"}
          </span>
          <p>${escapeHTML(item.recipe)}</p>
          <div class="card-actions">
            <button class="delete-btn" data-toggle-food="${item.id}">
              ${item.status === "done" ? "Mark as planned" : "Mark as made"}
            </button>
            <button class="delete-btn" data-delete-food="${item.id}">Delete</button>
          </div>
        </div>
      </article>
    `).join("")
    : emptyState("No meals yet. Let's plan something delicious ♡");
}

$("addWishBtn")?.addEventListener("click", () => {
  const input = $("wishInput");
  const value = input?.value.trim();
  if (!value) return;

  const wishes = DB.get("wishes");
  wishes.unshift({ id: uid(), text: value });
  DB.set("wishes", wishes);
  input.value = "";
  renderWishes();
  renderDashboard();
  toast("A new wish is in our jar ✦");
});

function renderWishes() {
  if (!$("wishTotal") || !$("wishGrid")) return;
  const wishes = DB.get("wishes");
  $("wishTotal").textContent = wishes.length + " wishes collected";
  $("wishGrid").innerHTML = wishes.length
    ? wishes.map(item => `
      <article class="wish-card">
        ✧ ${escapeHTML(item.text)}
        <div style="text-align:right;margin-top:12px">
          <button class="delete-btn" data-delete-wish="${item.id}">Delete</button>
        </div>
      </article>
    `).join("")
    : emptyState("Our jar is waiting for its first wish...");
}

$("saveWeddingBtn")?.addEventListener("click", () => {
  DB.set("wedding", {
    date: $("weddingDate")?.value || "",
    message: $("weddingMessage")?.value || "",
    venue: $("weddingVenue")?.value || "",
    colors: $("weddingColors")?.value || "",
    budget: $("weddingBudget")?.value || "",
    details: $("weddingDetails")?.value || ""
  });
  toast("Our wedding dreams have been saved ♡");
});

function renderWedding() {
  const data = DB.get("wedding", {});
  if ($("weddingDate")) $("weddingDate").value = data.date || "";
  if ($("weddingMessage")) $("weddingMessage").value = data.message || "";
  if ($("weddingVenue")) $("weddingVenue").value = data.venue || "";
  if ($("weddingColors")) $("weddingColors").value = data.colors || "";
  if ($("weddingBudget")) $("weddingBudget").value = data.budget || "";
  if ($("weddingDetails")) $("weddingDetails").value = data.details || "";
}

/* =========================================
   PRIVATE SPACE & MUSIC & ABOUT
========================================= */

$("saveMoodBtn")?.addEventListener("click", () => {
  const mood = $("moodSelect")?.value;
  if (!mood) return toast("Choose your mood first.");
  DB.set("mood", { value: mood, date: new Date().toLocaleDateString() });
  toast("Mood saved ♡");
});

function renderMood() {
  if (!$("moodSelect")) return;
  const mood = DB.get("mood", {});
  $("moodSelect").value = mood.date === new Date().toLocaleDateString() ? mood.value || "" : "";
}

let water = { count: 0, date: "" };

function renderWater() {
  if (!$("waterCount")) return;
  water = DB.get("water", { count: 0, date: "" });
  if (water.date !== new Date().toLocaleDateString()) {
    water = { count: 0, date: new Date().toLocaleDateString() };
    DB.set("water", water);
  }
  $("waterCount").textContent = `${water.count} / 8`;
}

$("waterPlus")?.addEventListener("click", () => {
  water.count = Math.min(8, water.count + 1);
  DB.set("water", water);
  renderWater();
});

$("waterMinus")?.addEventListener("click", () => {
  water.count = Math.max(0, water.count - 1);
  DB.set("water", water);
  renderWater();
});

$("saveSleepBtn")?.addEventListener("click", () => {
  const value = Number($("sleepHours")?.value);
  if (!Number.isFinite(value) || value < 0 || value > 24) {
    return toast("Enter a valid number of hours.");
  }
  DB.set("sleep", { value, date: new Date().toLocaleDateString() });
  toast("Sleep record saved.");
});

function renderSleep() {
  if (!$("sleepHours")) return;
  const data = DB.get("sleep", {});
  $("sleepHours").value = data.date === new Date().toLocaleDateString() ? data.value ?? "" : "";
}

$("saveDailyBtn")?.addEventListener("click", () => {
  const value = $("dailyNote")?.value.trim();
  if (!value) return toast("Write a little reflection first.");
  DB.set("dailyNote", { value, date: new Date().toLocaleDateString() });
  toast("Your reflection has been saved ✦");
});

function renderDaily() {
  if (!$("dailyNote")) return;
  const data = DB.get("dailyNote", {});
  $("dailyNote").value = data.date === new Date().toLocaleDateString() ? data.value || "" : "";
}

$("addMusicBtn")?.addEventListener("click", () => {
  const input = $("musicInput");
  const value = input?.value.trim();
  if (!value) return;

  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) throw new Error();
    const songs = DB.get("music");
    songs.push({ id: uid(), url: url.href });
    DB.set("music", songs);
    input.value = "";
    renderMusic();
    toast("Music link added ♡");
  } catch {
    toast("Please enter a valid link.");
  }
});

function renderMusic() {
  if (!$("musicList")) return;
  const songs = DB.get("music");
  $("musicList").innerHTML = songs.map(song => `
    <div class="plan-row">
      <a href="${escapeHTML(song.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--sky-accent);flex:1;overflow-wrap:anywhere">
        ♫ Open music
      </a>
      <button class="delete-btn" data-delete-music="${song.id}">Delete</button>
    </div>
  `).join("");
}

$("saveAboutBtn")?.addEventListener("click", () => {
  DB.set("about", $("aboutText")?.value || "");
  toast("Our description saved ♡");
});

function renderAbout() {
  if (!$("aboutText")) return;
  $("aboutText").value = DB.get("about", "");
}

/* =========================================
   DASHBOARD & GLOBAL ACTIONS
========================================= */

function renderDashboard() {
  const memories = DB.get("memories");
  const letters = DB.get("letters");
  const kisses = DB.get("kisses");
  const wishes = DB.get("wishes");
  const plans = DB.get("plans");
  const promises = DB.get("promises");

  if ($("memoryCount")) $("memoryCount").textContent = memories.length;
  if ($("letterCount")) $("letterCount").textContent = letters.length;
  if ($("kissCount")) $("kissCount").textContent = kisses.length;
  if ($("promiseCount")) $("promiseCount").textContent = promises.length;

  if ($("statMemories")) $("statMemories").textContent = memories.length;
  if ($("statLetters")) $("statLetters").textContent = letters.length;
  if ($("statWishes")) $("statWishes").textContent = wishes.length;
  if ($("statPlans")) $("statPlans").textContent = plans.length;
  if ($("statPromises")) $("statPromises").textContent = promises.length;

  const latest = memories[0];
  if ($("homeMemory")) {
    $("homeMemory").innerHTML = latest
      ? `
        ${
          latest.media
            ? latest.type === "video"
              ? `<video src="${latest.media}" controls style="width:100%;max-height:200px;border-radius:14px;margin-bottom:10px"></video>`
              : `<img src="${latest.media}" alt="${escapeHTML(latest.title)}" style="width:100%;max-height:200px;object-fit:cover;border-radius:14px;margin-bottom:10px">`
            : `<div class="empty-art">✧</div>`
        }
        <h3>${escapeHTML(latest.title)}</h3>
        <p>${escapeHTML(latest.description)}</p>
      `
      : `<div class="empty-art">✧</div><p>Our next beautiful memory belongs here.</p>`;
  }

  if ($("latestMemoryPreview")) {
    $("latestMemoryPreview").innerHTML = latest
      ? `
        ${
          latest.media
            ? latest.type === "video"
              ? `<video src="${latest.media}" controls style="width:100%;max-height:220px;border-radius:14px;margin-bottom:12px"></video>`
              : `<img src="${latest.media}" alt="${escapeHTML(latest.title)}" style="width:100%;max-height:220px;object-fit:cover;border-radius:14px;margin-bottom:12px">`
            : ""
        }
        <h3>${escapeHTML(latest.title)}</h3>
        <p>${escapeHTML(latest.description)}</p>
      `
      : `<p class="muted">No memory saved yet. Every beginning starts with one moment.</p>`;
  }

  const lastLetter = letters[0];
  if ($("homeLetterPreview")) {
    $("homeLetterPreview").innerHTML = lastLetter
      ? `
        <span class="promise-badge">From ${escapeHTML(lastLetter.from || "Love")}</span>
        <h3 style="margin-top:8px">${escapeHTML(lastLetter.title)}</h3>
        <p style="margin-top:6px">${escapeHTML(lastLetter.body)}</p>
        <small class="muted">${escapeHTML(lastLetter.date || "")}</small>
      `
      : `<p class="muted">No letter written yet.</p>`;
  }
}

function renderAll() {
  renderDashboard();
  renderMemories();
  renderChildhood();
  renderTimeline();
  renderLetters();
  renderKisses();
  renderSafe();
  renderHealth();
  renderAchievements();
  renderPlans();
  renderPromises();
  renderFood();
  renderWishes();
  renderWedding();
  renderMood();
  renderWater();
  renderSleep();
  renderDaily();
  renderMusic();
  renderAbout();
  updateRelationshipCounter();
}

document.addEventListener("click", event => {
  const target = event.target;

  if (target.dataset.deleteMemory) return deleteItem("memories", target.dataset.deleteMemory);
  if (target.dataset.deleteTimeline) return deleteItem("timeline", target.dataset.deleteTimeline);
  if (target.dataset.deleteLetter) return deleteItem("letters", target.dataset.deleteLetter);
  if (target.dataset.deleteKiss) return deleteItem("kisses", target.dataset.deleteKiss);
  if (target.dataset.deleteSafe) return deleteItem("safe", target.dataset.deleteSafe);
  if (target.dataset.deleteAchievement) return deleteItem("achievements", target.dataset.deleteAchievement);
  if (target.dataset.deleteAnniversary) return deleteItem("anniversary", target.dataset.deleteAnniversary);
  if (target.dataset.deletePlan) return deleteItem("plans", target.dataset.deletePlan);
  if (target.dataset.deletePromise) return deleteItem("promises", target.dataset.deletePromise);
  if (target.dataset.deleteWish) return deleteItem("wishes", target.dataset.deleteWish);
  if (target.dataset.deleteMusic) return deleteItem("music", target.dataset.deleteMusic);

  if (target.dataset.deleteHealth) {
    const [hKey, hId] = target.dataset.deleteHealth.split(":");
    if (hKey && hId) {
      const updated = DB.get(hKey, []).filter(item => item.id !== hId);
      DB.set(hKey, updated);
      renderHealth();
      toast("Removed");
    }
    return;
  }

  if (target.dataset.toggleFood) {
    const foods = DB.get("foods").map(item =>
      item.id === target.dataset.toggleFood
        ? { ...item, status: item.status === "done" ? "planned" : "done" }
        : item
    );
    DB.set("foods", foods);
    renderAll();
  }

  if (target.dataset.addReply) {
    const letterId = target.dataset.addReply;
    const senderEl = $("replySender-" + letterId);
    const inputEl = $("replyInput-" + letterId);
    const text = inputEl?.value.trim();
    if (!text) return toast("Write a reply first.");

    const letters = DB.get("letters").map(item => {
      if (item.id !== letterId) return item;
      const replies = Array.isArray(item.replies) ? item.replies : [];
      replies.push({
        id: uid(),
        sender: senderEl?.value || "Love",
        text,
        date: new Date().toLocaleDateString()
      });
      return { ...item, replies };
    });

    DB.set("letters", letters);
    renderLetters();
    toast("Reply sent ♡");
  }

  if (target.dataset.deleteReply) {
    const [letterId, replyId] = target.dataset.deleteReply.split(":");
    const letters = DB.get("letters").map(item => {
      if (item.id !== letterId) return item;
      return {
        ...item,
        replies: (item.replies || []).filter(r => r.id !== replyId)
      };
    });
    DB.set("letters", letters);
    renderLetters();
    toast("Reply removed");
  }
});

document.addEventListener("change", event => {
  const target = event.target;

  if (target.dataset.checkAnniversary) {
    const items = DB.get("anniversary").map(item =>
      item.id === target.dataset.checkAnniversary ? { ...item, done: target.checked } : item
    );
    DB.set("anniversary", items);
    renderPlans();
  }

  if (target.dataset.checkPlan) {
    const items = DB.get("plans").map(item =>
      item.id === target.dataset.checkPlan ? { ...item, done: target.checked } : item
    );
    DB.set("plans", items);
    renderPlans();
  }
});

function bootUniverseApp() {
  initLoginGate();
  initRelationshipCounter();
  renderAll();
  DB.syncAllFromCloud();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootUniverseApp);
} else {
  bootUniverseApp();
}

setInterval(() => DB.syncAllFromCloud(), 5000);



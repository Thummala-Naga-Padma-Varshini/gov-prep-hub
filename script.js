"use strict";

/* =========================================================
   Gov Prep Hub — script.js
   Handles: authentication, user profile, icons, state,
            persistence, progress, goals, exam cards,
            daily goals, achievements and quotes.
   ========================================================= */


/* ---------- 1. Tiny Helpers ---------- */

const $ = (id) => document.getElementById(id);

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

const val = (v, s = "") =>
  (v === null || v === "" ? "\u2014" : v + s);


/* ---------- 2. Authentication ---------- */

function checkAuthentication() {
  const token = localStorage.getItem("token");

  if (!token) {
    window.location.replace("auth.html");
    return false;
  }

  return true;
}


/* Display logged-in user */

function displayUserProfile() {
  const savedUser = localStorage.getItem("user");

  const nameElement = $("profileName");
  const emailElement = $("profileEmail");

  if (!savedUser) {
    if (nameElement) nameElement.textContent = "Student";
    if (emailElement) emailElement.textContent = "";
    return;
  }

  try {
    const user = JSON.parse(savedUser);

    if (nameElement) {
      nameElement.textContent = user.name || "Student";
    }

    if (emailElement) {
      emailElement.textContent = user.email || "";
    }

  } catch (error) {
    console.error("Unable to load user profile:", error);
  }
}


/* Logout functionality */

function bindLogout() {
  $("logoutBtn")?.addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    window.location.replace("auth.html");
  });
}
/* Redirect cleanly if login token expired (HTTP 401) */

function handleUnauthorized(response) {
  if (response.status === 401) {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.replace("auth.html");
    return true;
  }

  return false;
}

/* ---------- 3. Local Date Helper ---------- */

function localDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");

  return `${y}-${m}-${day}`;
}


/* ---------- 4. Icons ---------- */

const P = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',

  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',

  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',

  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',

  spark: '<path d="M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3z"/>',

  book: '<path d="M3 5h7a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H3zM21 5h-7a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h7z"/>',

  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',

  doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',

  chev: '<path d="M9 6l6 6-6 6"/>',

  bank: '<path d="M3 9l9-5 9 5H3zM5 9v9M10 9v9M14 9v9M19 9v9M3 21h18"/>',

  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',

  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',

  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',

  file: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 13h6M9 17h6"/>',

  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 13v4M8 21h8M10 17h4"/>',

  brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3M3 13h18"/>',

  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',

  flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',

  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>'
};


const icon = (name) => {
  const inner = P[name];

  if (!inner) return "";

  return (
    `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor"` +
    ` stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"` +
    ` aria-hidden="true" focusable="false">${inner}</svg>`
  );
};


/* Hydrate every data-icon placeholder */

const hydrate = (root = document) => {
  root
    .querySelectorAll("[data-icon]:not([data-hydrated])")
    .forEach((el) => {
      el.innerHTML = icon(el.dataset.icon);
      el.dataset.hydrated = "1";
    });
};


/* ---------- 5. Persistence ---------- */

const STORAGE_KEY = "govPrepHub.v1";
const PROGRESS_API = `${window.GPH_CONFIG.USERS_API}/progress`;

const DEFAULTS = {
  exam: null,

  goals: {
    exam: "",
    job: "",
    start: "",
    date: "",
    daily: ""
  },

  stats: {
    hours: null,
    topics: null,
    quizzes: null,
    mocks: null,
    accuracy: null,
    best: null
  },

  activity: [0, 0, 0, 0, 0, 0, 0],

  completion: 0
};


function cloneDefaults() {
  return JSON.parse(JSON.stringify(DEFAULTS));
}


/* Normalize stored data */

function normalize(s) {
  const out = cloneDefaults();

  if (!s || typeof s !== "object") {
    return out;
  }

  if (typeof s.exam === "string" && s.exam.trim()) {
    out.exam = s.exam.trim();
  }

  if (s.goals && typeof s.goals === "object") {
    for (const k of Object.keys(out.goals)) {
      if (typeof s.goals[k] === "string") {
        out.goals[k] = s.goals[k];
      }
    }
  }

  if (s.stats && typeof s.stats === "object") {
    for (const k of Object.keys(out.stats)) {
      const v = s.stats[k];

      if (
        v === null ||
        (typeof v === "number" && Number.isFinite(v))
      ) {
        out.stats[k] = v;
      }
    }
  }

  if (Array.isArray(s.activity)) {
    out.activity = out.activity.map((_, i) => {
      const v = s.activity[i];

      return typeof v === "number" && v >= 0 ? v : 0;
    });
  }

  if (
    typeof s.completion === "number" &&
    s.completion >= 0 &&
    s.completion <= 100
  ) {
    out.completion = s.completion;
  }

  return out;
}


function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    return normalize(raw ? JSON.parse(raw) : null);
  } catch {
    return cloneDefaults();
  }
}


const state = loadState();


/* Save data */


let saveTimer;
let progressSyncTimer;

function save() {
  clearTimeout(saveTimer);

  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(state)
      );
    } catch (error) {
      console.error("Local save error:", error);
    }

    // Also schedule MongoDB synchronization
    clearTimeout(progressSyncTimer);

    progressSyncTimer = setTimeout(() => {
      syncProgressToMongoDB();
    }, 500);

  }, 150);
}


/* ---------- 6. Render Statistics ---------- */


/* ---------- MongoDB Progress Synchronization ---------- */

// LOAD PROGRESS FROM MONGODB
async function loadProgressFromMongoDB() {
  const token = localStorage.getItem("token");

  if (!token) return;

  try {
    const response = await fetch(PROGRESS_API, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token}`
      }
    });
     
    if (handleUnauthorized(response)) return;
    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Unable to load progress"
      );
    }

    const progress = result.progress;

    // Map MongoDB fields to dashboard fields
    state.stats.hours = progress.studyHours ?? null;
    state.stats.topics = progress.completedTopics ?? null;
    state.stats.quizzes = progress.quizCount ?? null;
    state.stats.mocks = progress.mocks ?? null;
    state.stats.accuracy = progress.accuracy ?? null;
    state.stats.best = progress.best ?? null;

    if (Array.isArray(progress.activity)) {
      state.activity = progress.activity;
    }

    state.completion = progress.completion ?? 0;

    // Restore selected exam
    if (progress.selectedExam) {
      state.exam = progress.selectedExam;
      state.goals.exam = progress.selectedExam;

      const savedUser = localStorage.getItem("user");

      if (savedUser) {
        const user = JSON.parse(savedUser);

        user.selectedExam = progress.selectedExam;

        localStorage.setItem(
          "user",
          JSON.stringify(user)
        );
      }
    }

    // Update local backup without triggering another API call
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state)
    );

    console.log("Progress loaded from MongoDB.");

  } catch (error) {
    console.error(
      "MongoDB progress loading error:",
      error
    );
  }
}


// SAVE PROGRESS TO MONGODB
async function syncProgressToMongoDB() {
  const token = localStorage.getItem("token");

  if (!token) return;

  const progressData = {
    studyHours: state.stats.hours,
    completedTopics: state.stats.topics,
    quizCount: state.stats.quizzes,
    mocks: state.stats.mocks,
    accuracy: state.stats.accuracy,
    best: state.stats.best,
    activity: state.activity,
    completion: state.completion
  };

  // Send only valid numeric values
  Object.keys(progressData).forEach((key) => {
    const value = progressData[key];

    if (
      key !== "activity" &&
      (
        typeof value !== "number" ||
        !Number.isFinite(value)
      )
    ) {
      delete progressData[key];
    }
  });

  try {
    const response = await fetch(PROGRESS_API, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify(progressData)
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Unable to save progress"
      );
    }

    console.log("Progress saved to MongoDB.");

  } catch (error) {
    console.error(
      "MongoDB progress saving error:",
      error
    );
  }
}

const statDefs = [
  ["hours", "clock", "Total study hours", "h"],
  ["topics", "check", "Topics completed", ""],
  ["quizzes", "bolt", "Quizzes attempted", ""],
  ["mocks", "file", "Mock tests completed", ""],
  ["accuracy", "target", "Current accuracy", "%"],
  ["best", "trophy", "Personal best score", ""]
];


function renderStats() {
  const host = $("stats");

  if (!host) return;

  host.innerHTML = statDefs
    .map(([k, ic, label, s]) => `
      <div class="stat">
        <div class="top">
          <span class="ic">${icon(ic)}</span>
          <b>${esc(val(state.stats[k], s))}</b>
        </div>

        <span class="cap">${esc(label)}</span>
      </div>
    `)
    .join("");
}


/* ---------- 7. Render Progress ---------- */

function renderProgress() {
  const pct = state.exam ? state.completion : 0;

  const fill = $("barFill");
  const pctEl = $("pct");
  const msgEl = $("barMsg");
  const wrap = $("barFillWrap");

  if (fill) {
    fill.style.width = pct + "%";
  }

  if (pctEl) {
    pctEl.textContent = state.exam
      ? state.completion + "%"
      : "\u2014";
  }

  if (msgEl) {
    msgEl.textContent = state.exam
      ? `${state.completion}% of the ${state.exam} syllabus covered.`
      : "Choose a target exam to start tracking.";
  }

  if (wrap) {
    wrap.setAttribute("aria-valuenow", String(pct));
  }
}


/* ---------- 8. Render Chart ---------- */

function renderChart() {
  const daysHost = $("days");
  const chartHost = $("chart");

  if (!daysHost || !chartHost) return;

  const days = [
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
    "Sat",
    "Sun"
  ];

  daysHost.innerHTML = days
    .map((d) => `<span>${esc(d)}</span>`)
    .join("");

  const max = Math.max(0, ...state.activity);

  chartHost.innerHTML = "";

  if (max === 0) {
    chartHost.classList.add("is-empty");

    const empty = document.createElement("div");

    empty.className = "empty";

    empty.innerHTML =
      `${icon("chart")}<span>No study sessions logged yet</span>`;

    chartHost.append(empty);

    return;
  }

  chartHost.classList.remove("is-empty");

  state.activity.forEach((h, i) => {
    const bar = document.createElement("div");

    bar.className = "b";

    bar.style.height = `${(h / max) * 100}%`;

    bar.title = `${h}h \u00B7 ${days[i]}`;

    chartHost.append(bar);
  });
}


/* ---------- 9. Render Goals ---------- */

const goalDefs = [
  ["exam", "target", "My Target Exam", "Not selected"],
  ["job", "brief", "My Dream Job", "Not set"],
  ["start", "cal", "My Preparation Start Date", "Not set"],
  ["date", "flag", "My Target Date", "Not set"],
  ["daily", "book", "Personal study goal", "Not set"]
];


function renderGoals() {
  const host = $("goals");

  if (!host) return;

  host.innerHTML = goalDefs
    .map(([k, ic, label, empty]) => `
      <li>
        <span class="ic">${icon(ic)}</span>

        <div>
          <span class="cap">${esc(label)}</span>
          <strong>${esc(state.goals[k] || empty)}</strong>
        </div>
      </li>
    `)
    .join("");
}


/* ---------- 10. Achievements ---------- */

const ACHIEVEMENTS = [
  {
    id: "first-quiz",
    title: "First Quiz",
    desc: "Complete your first practice quiz.",
    icon: "bolt",
    test: (s) => (s.stats.quizzes || 0) >= 1
  },

  {
    id: "streak-7",
    title: "7-Day Streak",
    desc: "Study for 7 days in a row.",
    icon: "cal",
    test: (s) => s.activity.filter((h) => h > 0).length >= 7
  },

  {
    id: "topic-master",
    title: "Topic Master",
    desc: "Finish 100 syllabus topics.",
    icon: "book",
    test: (s) => (s.stats.topics || 0) >= 100
  },

  {
    id: "mock-champ",
    title: "Mock Test Champ",
    desc: "Complete 10 full mock tests.",
    icon: "doc",
    test: (s) => (s.stats.mocks || 0) >= 10
  },

  {
    id: "sharpshooter",
    title: "Sharpshooter",
    desc: "Reach 80% accuracy in a quiz.",
    icon: "target",
    test: (s) => (s.stats.accuracy || 0) >= 80
  },

  {
    id: "top-10",
    title: "Top 10",
    desc: "Rank in the top 10 of the arena.",
    icon: "trophy",
    test: (s) => (s.stats.best || 0) >= 90
  }
];


function renderAchievements() {
  const section = document.querySelector(
    'section[aria-labelledby="achTitle"]'
  );

  const grid = section?.querySelector(".ach-grid");
  const pill = section?.querySelector(".pill");

  if (!grid) return;

  const unlocked = ACHIEVEMENTS.filter((a) => a.test(state));

  grid.innerHTML = ACHIEVEMENTS
    .map((a) => {
      const on = a.test(state);

      return `
        <article class="ach-card${on ? "" : " locked"}">
          <span class="ic">${icon(a.icon)}</span>

          <div>
            <h4>${esc(a.title)}</h4>
            <p>${esc(a.desc)}</p>
          </div>
        </article>
      `;
    })
    .join("");

  if (pill) {
    pill.textContent =
      `${unlocked.length} of ${ACHIEVEMENTS.length} unlocked`;
  }
}


/* ---------- 11. Render Everything ---------- */

function renderAll() {
  renderStats();
  renderProgress();
  renderChart();
  renderGoals();
  renderAchievements();
}


/* ---------- 12. Exam Selection ---------- */

// SAVE SELECTED EXAM TO MONGODB
async function setExam(name) {
  const clean = (name || "").trim();

  if (!clean) {
    alert("Please select a valid exam.");
    return false;
  }

  const token = localStorage.getItem("token");

  if (!token) {
    window.location.href = "auth.html";
    return false;
  }

  try {
    const response = await fetch(
            `${window.GPH_CONFIG.USERS_API}/update-exam`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          selectedExam: clean
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to save exam.");
    }

    // Update dashboard state
    state.exam = clean;
    state.goals.exam = clean;

    // Update localStorage
    localStorage.setItem("selectedExam", clean);

    // Update logged-in user information
    const savedUser = localStorage.getItem("user");

    if (savedUser) {
      const user = JSON.parse(savedUser);
      user.selectedExam = clean;
      localStorage.setItem("user", JSON.stringify(user));
    }

    // Update dashboard display
    const chip = $("targetChip");
    const hint = $("hint");

    if (chip) {
      chip.textContent = "Target exam: " + clean;
    }

    if (hint) {
      hint.textContent = "Welcome back. Keep going.";
    }

    renderProgress();
    renderGoals();
    save();

    const selectedElement = $("selected-exam");

    if (selectedElement) {
      selectedElement.textContent = `Your selected exam: ${clean}`;
    }

    console.log("Exam successfully saved to MongoDB.");

    return true;

  } catch (error) {
    console.error("Exam saving error:", error);
    alert("Could not save your exam. Please check your server connection and try again.");
    return false;
  }
}


// CONNECT EXAM CARDS TO MONGODB
function bindExamCards() {
  document.querySelectorAll("[data-exam]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const selectedExam = btn.dataset.exam;

      const success = await setExam(selectedExam);

      if (!success) return;

      if (btn.classList.contains("choose-exam-btn")) {
        window.location.href = "index.html";
      } else {
        $("goals")?.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });
      }
    });
  });
}
function displaySelectedExam() {
  let exam = state.exam;

  try {
    const savedUser = localStorage.getItem("user");

    if (savedUser) {
      const user = JSON.parse(savedUser);

      if (user.selectedExam) {
        exam = user.selectedExam;
      }
    }
  } catch (error) {
    console.error("Unable to load selected exam:", error);
  }

  if (exam) {
    state.exam = exam;
    state.goals.exam = exam;
  }

  const chip = $("targetChip");
  const hint = $("hint");

  if (chip) {
    chip.textContent = exam
      ? `Target exam: ${exam}`
      : "Target exam: Not selected";
  }

  if (hint) {
    hint.textContent = exam
      ? "Welcome back. Keep going."
      : "Pick an exam to get started.";
  }

  const element = $("selected-exam");

  if (element) {
    element.textContent = exam
      ? `Your selected exam: ${exam}`
      : "No exam selected";
  }
}

/* ---------- 13. Daily Goals & MongoDB Goals Sync ---------- */

const DAILY_KEY_PREFIX = "gph.daily.";
const GOALS_API = `${window.GPH_CONFIG.USERS_API}/goals`;
const DAILY_GOALS_API = `${window.GPH_CONFIG.USERS_API}/daily-goals`;

async function loadGoalsFromMongoDB() {
  const token = localStorage.getItem("token");
  if (!token) return;

  try {
    const response = await fetch(GOALS_API, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` }
    });

    if (handleUnauthorized(response)) return;
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load goals.");
    }

    if (data.goals && typeof data.goals === "object") {
      ["job", "start", "date", "daily"].forEach((key) => {
        if (typeof data.goals[key] === "string") {
          state.goals[key] = data.goals[key];
        }
      });
    }

    if (data.selectedExam) {
      state.exam = data.selectedExam;
      state.goals.exam = data.selectedExam;
    }

    const today = localDateKey();
    const todayRecord = Array.isArray(data.dailyGoals)
      ? data.dailyGoals.find((item) => item.date === today)
      : null;

    if (todayRecord) {
      ["chapters", "quiz", "revise", "ca"].forEach((goal) => {
        if (typeof todayRecord[goal] === "boolean") {
          localStorage.setItem(
            DAILY_KEY_PREFIX + goal,
            JSON.stringify({ date: today, checked: todayRecord[goal] })
          );
        }
      });
    }
  } catch (error) {
    console.error("MongoDB goals loading error:", error);
  }
}

async function saveGoalsToMongoDB() {
  const token = localStorage.getItem("token");
  if (!token) return;

  try {
    const response = await fetch(GOALS_API, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        job: state.goals.job || "",
        start: state.goals.start || "",
        date: state.goals.date || "",
        daily: state.goals.daily || ""
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to save goals.");
    }

    console.log("Goals saved to MongoDB.");
  } catch (error) {
    console.error("MongoDB goals saving error:", error);
  }
}

async function saveDailyGoalToMongoDB(goal, checked) {
  const token = localStorage.getItem("token");
  if (!token) return;

  try {
    const response = await fetch(DAILY_GOALS_API, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        date: localDateKey(),
        [goal]: checked
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to save daily goal.");
    }
  } catch (error) {
    console.error("MongoDB daily goal saving error:", error);
  }
}

function bindDailyGoals() {
  const today = localDateKey();

  document
    .querySelectorAll(".daily-goal input[data-goal]")
    .forEach((cb) => {
      const goal = cb.dataset.goal;
      const key = DAILY_KEY_PREFIX + goal;

      try {
        const raw = localStorage.getItem(key);

        if (raw) {
          const data = JSON.parse(raw);

          cb.checked =
            data && data.date === today
              ? !!data.checked
              : false;
        }
      } catch {
        cb.checked = false;
      }

      cb.addEventListener("change", () => {
        try {
          localStorage.setItem(
            key,
            JSON.stringify({
              date: localDateKey(),
              checked: cb.checked
            })
          );
        } catch {
          // Ignore storage errors.
        }

        saveDailyGoalToMongoDB(goal, cb.checked);
      });
    });
}

/* ---------- 14. Goals Dialog ---------- */

function openGoalsDialog() {
  document.querySelector("dialog.goal-dialog")?.close();

  const dlg = document.createElement("dialog");

  dlg.className = "goal-dialog";

  dlg.setAttribute("aria-labelledby", "goalDialogTitle");

  dlg.innerHTML = `
    <form method="dialog">
      <h2 id="goalDialogTitle">Edit goals</h2>

      ${goalDefs.map(([k, , label]) => `
        <label>
          <span>${esc(label)}</span>

          <input
            name="${esc(k)}"
            type="text"
            autocomplete="off"
            value="${esc(state.goals[k] || "")}"
          >
        </label>
      `).join("")}

      <div class="dialog-actions">
        <button
          type="submit"
          value="cancel"
          class="btn-ghost"
        >
          Cancel
        </button>

        <button
          type="submit"
          value="save"
          class="btn-primary"
        >
          Save goals
        </button>
      </div>
    </form>
  `;

  document.body.append(dlg);

    dlg.addEventListener("close", async () => {
    if (dlg.returnValue === "save") {
      const fd = new FormData(dlg.querySelector("form"));

      goalDefs.forEach(([k]) => {
        state.goals[k] = String(fd.get(k) ?? "").trim();
      });

      if (state.goals.exam) {
        await setExam(state.goals.exam);
      }

      await saveGoalsToMongoDB();

      renderGoals();

      save();
    }

    dlg.remove();
  });

  dlg.showModal();
}


/* ---------- 15. Quotes ---------- */

const quotes = [
  {
    text: "Your dream deserves your daily effort.",
    source: "Daily Motivation"
  },
  {
    text: "Focus on your actions and responsibilities; don't let the outcome be your only concern.",
    source: "Bhagavad Gita 2.47 — Paraphrase"
  },
  {
    text: "Small steps every day become big results.",
    source: "Daily Motivation"
  },
  {
    text: "Stay steady in success and failure, and perform your duty with balance.",
    source: "Bhagavad Gita 2.48 — Paraphrase"
  },
  {
    text: "Discipline today, success tomorrow.",
    source: "Daily Motivation"
  },
  {
    text: "Lift yourself through your own effort; never lose faith in yourself.",
    source: "Bhagavad Gita 6.5 — Paraphrase"
  },
  {
    text: "One more chapter, one step closer.",
    source: "Daily Motivation"
  },
  {
    text: "Whenever your mind wanders, gently bring it back to focus.",
    source: "Bhagavad Gita 6.26 — Paraphrase"
  },
  {
    text: "Consistency beats intensity.",
    source: "Daily Motivation"
  },
  {
    text: "Perform your duties with dedication and a balanced mind.",
    source: "Bhagavad Gita 3.19 — Paraphrase"
  },
  {
    text: "Believe in your preparation and keep moving forward.",
    source: "Daily Motivation"
  },
  {
    text: "A person with a steady mind remains balanced through life's changes.",
    source: "Bhagavad Gita 2.56 — Paraphrase"
  }
];


const dayNumber = Math.floor(
  Date.UTC(
    new Date().getFullYear(),
    new Date().getMonth(),
    new Date().getDate()
  ) / 86400000
);


let currentQuoteIndex = quotes.length
  ? ((dayNumber % quotes.length) + quotes.length) % quotes.length
  : 0;

let quoteEl = null;


function showQuote(index) {
  if (!quoteEl) return;

  const q = quotes[index];

  if (!q) return;

  quoteEl.style.opacity = "0";

  clearTimeout(showQuote._t);

  showQuote._t = setTimeout(() => {
    quoteEl.innerHTML =
      `<p>\u201C${esc(q.text)}\u201D</p>` +
      `<footer>\u2014 ${esc(q.source)}</footer>`;

    quoteEl.style.opacity = "1";
  }, 180);
}


function wireRefreshQuote() {
  let btn = $("refreshQuote");

  if (!btn && quoteEl?.parentElement) {
    btn = document.createElement("button");

    btn.id = "refreshQuote";
    btn.type = "button";
    btn.className = "edit quote-refresh";

    btn.innerHTML = `${icon("spark")}New quote`;

    quoteEl.after(btn);
  }

  btn?.addEventListener("click", () => {
    if (quotes.length <= 1) return;

    let next;

    do {
      next = Math.floor(Math.random() * quotes.length);
    } while (next === currentQuoteIndex);

    currentQuoteIndex = next;

    showQuote(currentQuoteIndex);
  });
}


/* ---------- 16. Navigation ---------- */
/* ---------- 16. Navigation ---------- */

function bindEvents() {

  $("continueBtn")?.addEventListener("click", () => {
    if (!state.exam) {
      const name = prompt(
        "Which exam are you preparing for?"
      );

      const clean = (name || "").trim();

      if (clean) {
        setExam(clean);
      }
    } else {
      alert("Resuming " + state.exam + " preparation…");
    }
  });


  $("editGoals")?.addEventListener(
    "click",
    openGoalsDialog
  );


  // Dashboard quick links
  document.querySelectorAll(".link-card").forEach((b) => {

    b.addEventListener("click", () => {

      const page = b.dataset.go;

      if (page === "practice") {

        window.location.href = "quiz.html?type=practice";

      } else if (page === "mock test") {

        window.location.href = "quiz.html?type=chapter-mock";

      } else {

        alert("Opening: " + page);

      }

    });

  });


  // Sidebar navigation
  $("navLinks")?.addEventListener("click", (e) => {

    const a = e.target.closest("a");

    if (!a) return;

    const href = a.getAttribute("href") || "";

    if (href.startsWith("#") && href.length > 1) {
      return;
    }

    e.preventDefault();

    $("navLinks").querySelectorAll("a").forEach((x) => {

      const on = x === a;

      x.classList.toggle("active", on);

      if (on) {
        x.setAttribute("aria-current", "page");
      } else {
        x.removeAttribute("aria-current");
      }

    });


    if (a.dataset.go) {

      const page = a.dataset.go;

      if (page === "practice") {

        window.location.href = "quiz.html?type=practice";

      } else if (page === "mock test") {

        window.location.href = "quiz.html?type=chapter-mock";

      } else {

        alert("Opening: " + page);

      }

    }

  });

}

/* ---------- Quiz History ---------- */

const QUIZ_HISTORY_API = `${window.GPH_CONFIG.QUIZ_API}/results`;

// Load quiz history from MongoDB
async function loadQuizHistory() {

  const message = $("quizHistoryMessage");
  const historyList = $("quizHistoryList");

  if (!message || !historyList) return;

  const token = localStorage.getItem("token");

  if (!token) {
    message.textContent = "Please log in to view quiz history.";
    return;
  }

  message.textContent = "Loading quiz history...";
  historyList.replaceChildren();

  try {

    const response = await fetch(QUIZ_HISTORY_API, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to load quiz history."
      );
    }

    const results = data.results || [];

    if (results.length === 0) {
      message.textContent = "No quiz attempts found yet.";
      return;
    }

    message.textContent =
      `${results.length} quiz attempt(s) found.`;

    results.forEach((result, index) => {

      const card = document.createElement("article");
      card.className = "inner tint";

      const title = document.createElement("h3");
      title.textContent =
        `Attempt ${results.length - index}`;

      const details = document.createElement("p");
      details.className = "small";

      details.textContent =
        `Exam: ${result.exam || "—"} | ` +
        `Subject: ${result.subject || "—"} | ` +
        `Topic: ${result.chapter || "—"}`;

      const score = document.createElement("p");
      score.textContent =
        `Score: ${result.score ?? 0}/${result.totalQuestions ?? 0}`;

      const accuracy = document.createElement("p");
      accuracy.textContent =
        `Accuracy: ${result.accuracy ?? 0}%`;

      const date = document.createElement("p");
      date.className = "small";

      date.textContent = result.createdAt
        ? `Date: ${new Date(result.createdAt).toLocaleString()}`
        : "Date: Not available";

      card.append(title, details, score, accuracy, date);

      historyList.appendChild(card);

    });

  } catch (error) {

    console.error("Quiz history error:", error);

    message.textContent = error.message;

  }
}


// Refresh history button
function bindQuizHistory() {

  $("refreshQuizHistoryBtn")?.addEventListener(
    "click",
    loadQuizHistory
  );

}


/* ---------- Subject-wise Accuracy ---------- */

function renderSubjectAccuracy(results) {
    const container = $("subjectAccuracyList");
    const message = $("subjectAnalyticsMessage");

    if (!container || !message) return;

    container.replaceChildren();

    if (!results.length) {
        message.textContent = "No quiz attempts available yet.";
        return;
    }

    const subjects = {};

    results.forEach(result => {
        const subject = result.subject || "Other";

        if (!subjects[subject]) {
            subjects[subject] = {
                total: 0,
                correct: 0
            };
        }

        subjects[subject].total += result.totalQuestions || 0;
        subjects[subject].correct += result.correctAnswers || 0;
    });

    Object.entries(subjects).forEach(([subject, stats]) => {
        const accuracy = stats.total
            ? Math.round((stats.correct / stats.total) * 100)
            : 0;

        const card = document.createElement("div");
        card.className = "inner tint";

        const heading = document.createElement("h3");
        heading.textContent = subject;

        const details = document.createElement("p");
        details.textContent =
            `${stats.correct} correct out of ${stats.total} questions`;

        const percentage = document.createElement("p");
        percentage.textContent = `Accuracy: ${accuracy}%`;

        const progress = document.createElement("progress");
        progress.max = 100;
        progress.value = accuracy;
        progress.style.width = "100%";

        card.append(heading, details, percentage, progress);
        container.appendChild(card);
    });

    message.textContent = "Subject-wise performance updated.";
}

/* ---------- Dashboard Quiz Analytics ---------- */

async function loadQuizAnalytics() {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
        const response = await fetch(
                        QUIZ_HISTORY_API,
            {
                method: "GET",
                headers: { Authorization: `Bearer ${token}` }
            }
        );

        if (handleUnauthorized(response)) return null;
        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Unable to load quiz analytics."
            );
        }

        const results = data.results || [];

        renderSubjectAccuracy(results);
        renderRecentPerformance(results);

        const totalQuestions = results.reduce(
            (sum, item) => sum + (item.totalQuestions || 0), 0
        );
        const totalCorrect = results.reduce(
            (sum, item) => sum + (item.correctAnswers || 0), 0
        );

        state.stats.quizzes = results.length;
        state.stats.mocks = results.filter(
            item => ["chapter-mock", "full-mock"].includes(item.quizType)
        ).length;
        state.stats.accuracy = totalQuestions
            ? Number(((totalCorrect / totalQuestions) * 100).toFixed(2))
            : 0;
        state.stats.best = results.length
            ? Math.max(...results.map(item => item.score || 0))
            : 0;

        console.log("Dashboard quiz analytics loaded.");

    } catch (error) {
        console.error("Quiz analytics error:", error);
    }
}


/* ---------- Recent Performance Chart ---------- */

function renderRecentPerformance(results) {
    const canvas = $("performanceChart");
    const message = $("performanceMessage");
    if (!canvas || !message) return;

    const ctx = canvas.getContext("2d");

    const recentResults = [...results]
        .filter(item => item.totalQuestions > 0)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
        .slice(-10);

    if (!recentResults.length) {
        message.textContent = "Complete a quiz to see your performance.";
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
    }

    message.textContent =
        `Showing your latest ${recentResults.length} quiz attempts.`;

    const width = canvas.clientWidth || 600;
    const height = 220;
    const ratio = window.devicePixelRatio || 1;

    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const padding = { top: 20, right: 20, bottom: 40, left: 40 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    ctx.font = "12px Arial";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = "#d1d5db";
    ctx.fillStyle = "#64748b";

    [0, 25, 50, 75, 100].forEach(value => {
        const y = padding.top + chartHeight * (1 - value / 100);
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(width - padding.right, y);
        ctx.stroke();
        ctx.fillText(`${value}%`, padding.left - 8, y);
    });

    const points = recentResults.map((item, index) => ({
        x: recentResults.length === 1
            ? padding.left + chartWidth / 2
            : padding.left + (index / (recentResults.length - 1)) * chartWidth,
        y: padding.top + chartHeight * (1 - Math.max(0, Math.min(100,
            (item.correctAnswers / item.totalQuestions) * 100)) / 100),
        accuracy: Math.round(
            (item.correctAnswers / item.totalQuestions) * 100
        ),
        label: `Q${index + 1}`
    }));

    ctx.beginPath();
    points.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
    });
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 3;
    ctx.stroke();

    points.forEach(point => {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = "#2563eb";
        ctx.fill();

        ctx.fillStyle = "#64748b";
        ctx.textAlign = "center";
        ctx.fillText(point.label, point.x, height - 15);
    });
}


/* ---------- Friend Arena ---------- */

function bindFriendArena() {
    if (typeof io !== "function") {
        console.error("Socket.IO library is not loaded.");
        return;
    }

        const socket = io(window.GPH_CONFIG.API_BASE_URL);

    const status = $("arenaStatus");
    const lobby = $("arenaLobby");
    const roomView = $("arenaRoom");
    const playersContainer = $("arenaPlayers");
    const stage = $("arenaStage");

    const waiting = $("arenaWaiting");
    const quizContent = $("arenaQuizContent");
    const questionProgress = $("arenaQuestionProgress");
    const questionText = $("arenaQuestionText");
    const optionsContainer = $("arenaOptions");
    const nextButton = $("nextArenaQuestionBtn");
    const startButton = $("startArenaQuizBtn");
    const leaderboard = $("arenaLeaderboard");
    const leaderboardList = $("arenaLeaderboardList");

    let currentRoomCode = "";
    let currentQuestions = [];
    let currentQuestionIndex = 0;
    let selectedOption = null;
    let answerSubmitted = false;
    let quizStarted = false;

    function setStatus(message) {
        if (status) status.textContent = message;
    }

    function getPlayerName() {
        try {
            const user = JSON.parse(
                localStorage.getItem("user") || "{}"
            );

            return String(user.name || "Student")
                .trim()
                .slice(0, 30);
        } catch {
            return "Student";
        }
    }

    function renderPlayers(players = []) {
        if (!playersContainer) return;

        playersContainer.replaceChildren();

        const heading = document.createElement("h3");
        heading.textContent = `Players (${players.length})`;

        playersContainer.appendChild(heading);

        players.forEach((player, index) => {
            const card = document.createElement("div");
            card.className = "arena-player";

            const name = document.createElement("span");
            name.textContent = `${index + 1}. ${player.name}`;

            card.appendChild(name);
            playersContainer.appendChild(card);
        });
    }

    function showRoom(data) {
    currentRoomCode = data.roomCode;

    if ($("roomCodeDisplay")) {
        $("roomCodeDisplay").textContent = data.roomCode;
    }

    if ($("roomSubjectDisplay")) {
        $("roomSubjectDisplay").textContent = data.subject;
    }

    lobby.hidden = true;
    roomView.hidden = false;

    renderPlayers(data.players || []);

    // Keep the waiting section and Start Quiz button visible.
    resetQuizDisplay();

    setStatus("Waiting for friends to join...");
}

    function showLobby(message) {
        currentRoomCode = "";
        currentQuestions = [];
        quizStarted = false;

        roomView.hidden = true;
        lobby.hidden = false;

        if (playersContainer) playersContainer.replaceChildren();

        if ($("roomCodeDisplay")) {
            $("roomCodeDisplay").textContent = "";
        }

        if ($("roomSubjectDisplay")) {
            $("roomSubjectDisplay").textContent = "";
        }

        resetQuizDisplay();
        setStatus(message);
    }

    function resetQuizDisplay() {
        if (waiting) waiting.hidden = false;
        if (quizContent) quizContent.hidden = true;
        if (leaderboard) leaderboard.hidden = true;

        if (startButton) startButton.hidden = false;
        if (nextButton) nextButton.hidden = true;

        if (questionText) questionText.textContent = "";
        if (questionProgress) questionProgress.textContent = "";

        if (optionsContainer) optionsContainer.replaceChildren();
        if (leaderboardList) leaderboardList.replaceChildren();
    }

    function renderQuestion() {
        const question = currentQuestions[currentQuestionIndex];

        if (!question) return;

        selectedOption = null;
        answerSubmitted = false;

        if (waiting) waiting.hidden = true;
        if (quizContent) quizContent.hidden = false;
        if (leaderboard) leaderboard.hidden = false;

        if (startButton) startButton.hidden = true;
        if (nextButton) nextButton.hidden = true;

        questionProgress.textContent =
            `Question ${currentQuestionIndex + 1} of ${currentQuestions.length}`;

        questionText.textContent = question.question;

        optionsContainer.replaceChildren();

        question.options.forEach((option, index) => {
            const button = document.createElement("button");

            button.type = "button";
            button.className = "arena-option";
            button.textContent =
                `${String.fromCharCode(65 + index)}. ${option}`;

            button.addEventListener("click", () => {
                if (answerSubmitted) return;

                selectedOption = index;

                optionsContainer.querySelectorAll("button")
                    .forEach(item => {
                        item.classList.remove("selected");
                    });

                button.classList.add("selected");
            });

            optionsContainer.appendChild(button);
        });

        const submitButton = document.createElement("button");

        submitButton.type = "button";
        submitButton.className = "btn-primary";
        submitButton.textContent = "Submit Answer";
        submitButton.id = "submitArenaAnswerBtn";

        submitButton.addEventListener("click", submitCurrentAnswer);

        optionsContainer.appendChild(submitButton);

        setStatus("Quiz in progress");
    }

    function submitCurrentAnswer() {
        if (answerSubmitted || selectedOption === null) {
            if (selectedOption === null) {
                setStatus("Please select an answer first.");
            }
            return;
        }

        const question = currentQuestions[currentQuestionIndex];

        if (!question) return;

        const submitButton = $("submitArenaAnswerBtn");

        if (submitButton) submitButton.disabled = true;

        socket.emit(
            "arena:submitAnswer",
            {
                questionId: question.questionId,
                selectedOption
            },
            response => {
                if (!response?.success) {
                    if (submitButton) submitButton.disabled = false;

                    setStatus(
                        response?.message || "Answer submission failed."
                    );
                    return;
                }

                answerSubmitted = true;

                if (nextButton) {
                    nextButton.hidden = false;
                    nextButton.textContent =
                        currentQuestionIndex === currentQuestions.length - 1
                            ? "Finish"
                            : "Next Question";
                }

                if (submitButton) {
                    submitButton.hidden = true;
                }

                optionsContainer.querySelectorAll("button")
                    .forEach(button => {
                        button.disabled = true;
                    });

                setStatus("Answer submitted. Waiting for next question.");
            }
        );
    }

    function renderLeaderboard(players = []) {
        if (!leaderboardList) return;

        leaderboardList.replaceChildren();

        players.forEach((player, index) => {
            const row = document.createElement("div");

            row.className = "arena-player";

            const name = document.createElement("span");
            name.textContent =
                `${index + 1}. ${player.name}`;

            const score = document.createElement("strong");
            score.textContent =
                `${player.score}/${player.totalQuestions}`;

            row.append(name, score);
            leaderboardList.appendChild(row);
        });
    }

    // SOCKET CONNECTION
    socket.on("connect", () => {
        setStatus("Connected to Friends Arena");

        console.log("Friends Arena connected:", socket.id);
    });

    socket.on("connect_error", error => {
        console.error("Arena connection error:", error);
        setStatus("Unable to connect to Arena");
    });

    socket.on("disconnect", () => {
        setStatus("Connection lost. Reconnecting...");
    });

    // PLAYER UPDATES
    socket.on("arena:playersUpdated", players => {
        renderPlayers(players);
    });

    // CREATE ROOM
    $("createRoomBtn")?.addEventListener("click", () => {
        if (!socket.connected) {
            setStatus("Please wait for the server connection.");
            return;
        }

        const subject = $("arenaSubject").value;

        setStatus("Creating room...");

        socket.emit(
            "arena:createRoom",
            {
                subject,
                playerName: getPlayerName()
            },
            response => {
                if (!response?.success) {
                    setStatus(
                        response?.message || "Could not create room."
                    );
                    return;
                }

                showRoom(response);
            }
        );
    });

    // JOIN ROOM
    $("joinRoomBtn")?.addEventListener("click", () => {
        if (!socket.connected) {
            setStatus("Please wait for the server connection.");
            return;
        }

        const roomCode = $("joinCodeInput").value
            .trim()
            .toUpperCase();

        if (!/^[A-Z0-9]{6}$/.test(roomCode)) {
            setStatus("Enter a valid 6-character room code.");
            return;
        }

        setStatus("Joining room...");

        socket.emit(
            "arena:joinRoom",
            {
                roomCode,
                playerName: getPlayerName()
            },
            response => {
                if (!response?.success) {
                    setStatus(
                        response?.message || "Could not join room."
                    );
                    return;
                }

                showRoom(response);
                $("joinCodeInput").value = "";
            }
        );
    });

    $("joinCodeInput")?.addEventListener("input", event => {
        event.target.value = event.target.value
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "")
            .slice(0, 6);
    });

    // COPY INVITE LINK
    $("copyInviteBtn")?.addEventListener("click", async () => {
        if (!currentRoomCode) return;

        const inviteURL = new URL(window.location.href);

        inviteURL.searchParams.set("room", currentRoomCode);

        try {
            await navigator.clipboard.writeText(inviteURL.href);
            setStatus("Invite link copied!");
        } catch (error) {
            console.error("Copy invite error:", error);
            setStatus("Unable to copy invite link.");
        }
    });

    // LEAVE ROOM
    $("leaveRoomBtn")?.addEventListener("click", () => {
        socket.emit("arena:leaveRoom", response => {
            if (response?.success) {
                showLobby("You left the room.");
            } else {
                setStatus("Unable to leave the room.");
            }
        });
    });

    // START QUIZ — HOST ONLY
    startButton?.addEventListener("click", () => {
        if (!socket.connected) {
            setStatus("Server connection unavailable.");
            return;
        }

        startButton.disabled = true;
        setStatus("Starting quiz...");

        socket.emit("arena:startQuiz", response => {
            if (!response?.success) {
                startButton.disabled = false;

                setStatus(
                    response?.message || "Unable to start quiz."
                );
                return;
            }

            setStatus("Quiz started!");
        });
    });

    // RECEIVE SAME QUESTIONS FROM SERVER
    socket.on("arena:quizStarted", data => {
        currentQuestions = data.questions || [];
        currentQuestionIndex = 0;
        selectedOption = null;
        answerSubmitted = false;
        quizStarted = true;

        if (currentQuestions.length !== 5) {
            setStatus("Invalid quiz question data received.");
            return;
        }

        if (waiting) waiting.hidden = true;
        if (leaderboard) leaderboard.hidden = false;

        renderQuestion();
    });

    // RECEIVE ANSWER FEEDBACK
    socket.on("arena:answerResult", result => {
        if (!result) return;

        setStatus(
            result.correct
                ? "Correct answer!"
                : "Incorrect answer."
        );
    });

    // RECEIVE LIVE LEADERBOARD
    socket.on("arena:leaderboardUpdated", players => {
        renderLeaderboard(players);
    });

    // NEXT QUESTION
    nextButton?.addEventListener("click", () => {
        if (!answerSubmitted) {
            setStatus("Submit your answer first.");
            return;
        }

        if (currentQuestionIndex < currentQuestions.length - 1) {
            currentQuestionIndex++;
            renderQuestion();
        } else {
            if (quizContent) quizContent.hidden = true;

            setStatus("You have completed all questions. Waiting for others...");
        }
    });

    // FINAL RESULTS
    socket.on("arena:quizFinished", data => {
        if (quizContent) quizContent.hidden = true;
        if (waiting) waiting.hidden = true;
        if (leaderboard) leaderboard.hidden = false;

        renderLeaderboard(data.leaderboard || []);

        setStatus("Quiz completed!");

        const message = document.createElement("p");
        message.textContent = "Everyone has completed the quiz!";

        leaderboardList?.appendChild(message);
    });

    // INVITE LINK AUTO-FILL
    const invitedCode =
        new URLSearchParams(window.location.search).get("room");

    if (invitedCode && $("joinCodeInput")) {
        $("joinCodeInput").value = invitedCode
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "")
            .slice(0, 6);
    }
}

/* ---------- Page Scroll Animations ---------- */

function initPageAnimations() {

    const elements = document.querySelectorAll(
        ".page > .section, " +
        ".page > .grid > .card, " +
        ".page > .grid > .col > .card, " +
        ".page > .jump, " +
        ".page > .jump-row"
    );

    if (!elements.length) return;

    const reduceMotion = window.matchMedia &&
        window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

    if (
        reduceMotion ||
        !("IntersectionObserver" in window)
    ) {
        elements.forEach(element => {
            element.classList.add("is-visible");
        });
        return;
    }

    const observer = new IntersectionObserver(
        (entries, currentObserver) => {

            entries.forEach(entry => {

                if (entry.isIntersecting) {

                    entry.target.classList.add("is-visible");

                    currentObserver.unobserve(entry.target);
                }

            });

        },
        {
            threshold: 0.12,
            rootMargin: "0px 0px -35px 0px"
        }
    );

    elements.forEach(element => {

        element.classList.add("scroll-reveal");

        observer.observe(element);

    });

}
/* ---------- 17. Initialize Application ---------- */


async function init() {

    // Load saved goals and daily checkboxes from MongoDB
  await loadGoalsFromMongoDB();

  // Authentication check first
  if (!checkAuthentication()) {
    return;
  }

  // Load latest progress from MongoDB
  await loadProgressFromMongoDB();
  // Load quiz analytics from saved attempts
await loadQuizAnalytics();
  // Existing dashboard functionality
  hydrate();

  renderAll();

  displaySelectedExam();

  bindEvents();
  bindFriendArena();

  bindExamCards();

  bindDailyGoals();

  // User profile and logout
  displayUserProfile();

  bindLogout();
  // Quiz history
bindQuizHistory();
await loadQuizHistory();
  // Daily quote
  quoteEl = $("quote");

  showQuote(currentQuoteIndex);

  wireRefreshQuote();
     initPageAnimations();
}


/* ---------- 18. Start Application ---------- */

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}


/* ---------- 19. Public API ---------- */

window.__gph = {
  state,
  save,
  setExam,
  renderAll
};

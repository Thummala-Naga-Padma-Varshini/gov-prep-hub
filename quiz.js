"use strict";

/* Gov Prep Hub: Interactive Quiz */

const API_URL = window.GPH_CONFIG?.QUIZ_API;
const $ = (id) => document.getElementById(id);

let questions = [];
let answers = [];
let currentIndex = 0;
let timerInterval = null;
let startTime = 0;
let endTime = 0;
let submitting = false;
let quizSettings = {};
let filterRequest = 0; // ignores slow, outdated filter responses

/* ---------- Helpers ---------- */

// Reads JSON safely and turns server errors into readable messages
async function fetchJSON(url, options, fallbackMessage) {
    const response = await fetch(url, options);
    const data = await response.json().catch(() => null);

    if (!response.ok || !data) {
        const error = new Error(data?.message || fallbackMessage);
        error.status = response.status;
        throw error;
    }
    return data;
}

function goToLogin() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.replace("auth.html");
}

function getSavedExam() {
    try {
        return JSON.parse(localStorage.getItem("user"))?.selectedExam || "";
    } catch {
        return "";
    }
}

/* ---------- Filters ---------- */

function populateSelect(selectEl, items, defaultLabel, preferredValue = "") {
    selectEl.replaceChildren();

    if (defaultLabel !== null) {
        selectEl.add(new Option(defaultLabel, ""));
    }

    items.forEach((value) => selectEl.add(new Option(value, value)));

    if (items.includes(preferredValue)) {
        selectEl.value = preferredValue;
    }
}

async function loadQuizFilters({ updateExams = false, updateSubjects = false } = {}) {
    const examSelect = $("quizExam");
    const subjectSelect = $("quizSubject");
    const topicSelect = $("quizTopic");

    if (!examSelect || !subjectSelect || !topicSelect) return;

    const requestId = ++filterRequest;
    const params = new URLSearchParams();

    if (!updateExams && examSelect.value) {
        params.set("exam", examSelect.value);
    }
    if (!updateExams && !updateSubjects && subjectSelect.value) {
        params.set("subject", subjectSelect.value);
    }

    try {
        const data = await fetchJSON(
            `${API_URL}/filters?${params}`,
            {},
            "Unable to load quiz options."
        );

        if (requestId !== filterRequest) return;

        if (updateExams && data.exams?.length) {
            const saved = getSavedExam();
            const preferred = data.exams.includes(saved) ? saved : data.exams[0];

            populateSelect(examSelect, data.exams, null, preferred);
            await loadQuizFilters({ updateSubjects: true });
            return;
        }

        if (updateSubjects && Array.isArray(data.subjects)) {
            populateSelect(subjectSelect, data.subjects, "All Subjects");
        }
        if (Array.isArray(data.topics)) {
            populateSelect(topicSelect, data.topics, "All Topics");
        }

        $("setupMessage").textContent = "";
    } catch (error) {
        console.error("Filter loading error:", error);
        if (requestId === filterRequest) {
            $("setupMessage").textContent =
                "Could not load quiz filters from the server.";
        }
    }
}

/* ---------- Start Quiz ---------- */

async function startQuiz() {
    const exam = $("quizExam").value;
    const subject = $("quizSubject").value;
    const topic = $("quizTopic").value.trim();
    const quizType = $("quizType").value;
    const duration = Number($("quizDuration").value);
    const startButton = $("startQuizBtn");
    const originalLabel = startButton.innerHTML; // keeps the arrow span

    $("setupMessage").textContent = "";
    startButton.disabled = true;
    startButton.textContent = "Loading...";

    try {
        const params = new URLSearchParams({ exam });
        if (subject) params.set("subject", subject);
        if (topic) params.set("topic", topic);

        const data = await fetchJSON(
            `${API_URL}/questions?${params}`,
            {},
            "Failed to load questions."
        );

        if (!data.questions?.length) {
            $("setupMessage").textContent =
                "No questions found. Try another subject or topic.";
            return;
        }

        questions = data.questions;
        answers = new Array(questions.length).fill(null);
        currentIndex = 0;
        quizSettings = {
            exam,
            subject: subject || "All Subjects",
            topic: topic || "All Topics",
            quizType,
            duration
        };

        $("quizSetup").hidden = true;
        $("quizResult").hidden = true;
        $("quizArea").hidden = false;

        startTime = Date.now();
        endTime = startTime + duration * 1000;

        showQuestion();
        startTimer();
    } catch (error) {
        $("setupMessage").textContent = error.message;
    } finally {
        startButton.disabled = false;
        startButton.innerHTML = originalLabel;
    }
}

/* ---------- Questions ---------- */

function showQuestion() {
    const question = questions[currentIndex];
    const container = $("optionsContainer");

    $("questionNumber").textContent =
        `Question ${currentIndex + 1} of ${questions.length}`;
    $("questionText").textContent = question.question;
    container.replaceChildren();

    question.options.forEach((option, index) => {
        const label = document.createElement("label");
        label.className = "quiz-option";

        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "quizAnswer";
        radio.value = index;
        radio.className = "quiz-radio";
        radio.checked = answers[currentIndex] === index;
        label.classList.toggle("selected", radio.checked);

        const text = document.createElement("span");
        text.className = "option-text";
        text.textContent = option;

        radio.addEventListener("change", () => {
            answers[currentIndex] = index;
            container.querySelectorAll(".quiz-option")
                .forEach((item) => item.classList.remove("selected"));
            label.classList.add("selected");
        });

        label.append(radio, text);
        container.appendChild(label);
    });

    $("prevBtn").disabled = currentIndex === 0;
    $("nextBtn").disabled = currentIndex === questions.length - 1;
    $("quizProgressBar").style.width =
        `${((currentIndex + 1) / questions.length) * 100}%`;

    const content = document.querySelector(".question-content");
    if (content) {
        content.classList.remove("question-enter");
        void content.offsetWidth; // restarts the animation
        content.classList.add("question-enter");
    }
}

function changeQuestion(step) {
    const nextIndex = currentIndex + step;
    if (nextIndex < 0 || nextIndex >= questions.length) return;

    currentIndex = nextIndex;
    showQuestion();
}

/* ---------- Timer ---------- */

function startTimer() {
    clearInterval(timerInterval);
    timerInterval = setInterval(updateTimer, 1000);
    updateTimer();
}

function updateTimer() {
    const remaining = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
    const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
    const seconds = String(remaining % 60).padStart(2, "0");
    const timer = $("timer");

    timer.textContent = `${minutes}:${seconds}`;
    timer.classList.toggle("timer-warning", remaining <= 60);

    if (remaining === 0) {
        clearInterval(timerInterval);
        submitQuiz();
    }
}

/* ---------- Submit ---------- */

function confirmSubmit() {
    const unanswered = answers.filter((answer) => answer === null).length;
    const message = unanswered
        ? `You have ${unanswered} unanswered questions. Submit anyway?`
        : "Are you sure you want to submit the quiz?";

    if (confirm(message)) submitQuiz();
}

async function submitQuiz() {
    if (submitting || !questions.length) return;

    const token = localStorage.getItem("token");
    if (!token) {
        clearInterval(timerInterval);
        alert("Please log in to save your quiz result.");
        goToLogin();
        return;
    }

    const submitButton = $("submitQuizBtn");
    submitting = true;
    clearInterval(timerInterval);
    submitButton.disabled = true;
    submitButton.textContent = "Submitting...";

    const payload = {
        exam: quizSettings.exam,
        subject: quizSettings.subject,
        chapter: quizSettings.topic,
        quizType: quizSettings.quizType,
        timeTaken: Math.min(
            quizSettings.duration,
            Math.floor((Date.now() - startTime) / 1000)
        ),
        answers: questions.map((question, index) => ({
            questionId: question._id,
            selectedOption: answers[index]
        }))
    };

    try {
        const data = await fetchJSON(
            `${API_URL}/submit`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            },
            "Failed to save result."
        );

        showResult(data);
    } catch (error) {
        if (error.status === 401) {
            alert("Your login session expired. Please sign in again.");
            goToLogin();
            return;
        }

        alert(error.message);
        if (Date.now() < endTime) startTimer();
    } finally {
        submitting = false;
        submitButton.disabled = false;
        submitButton.textContent = "Submit Quiz";
    }
}

/* ---------- Results ---------- */

function createElement(tag, text, className = "") {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    return element;
}

function showResult({ result, review = [] }) {
    $("quizArea").hidden = true;
    $("quizResult").hidden = false;
    $("resultDetails").replaceChildren();
    $("answerReview").replaceChildren(createElement("h3", "Answer Review"));

    const stats = [
        ["Total Questions", result.totalQuestions],
        ["Correct Answers", result.correctAnswers],
        ["Wrong Answers", result.wrongAnswers],
        ["Skipped Questions", result.skippedQuestions],
        ["Score", result.score],
        ["Accuracy", `${result.accuracy}%`],
        ["Time Taken", `${result.timeTaken} seconds`]
    ];

    stats.forEach(([label, value]) => {
        const card = createElement("div", "", "result-stat");
        card.append(createElement("span", label), createElement("strong", value));
        $("resultDetails").appendChild(card);
    });

    const reviewMap = new Map(
        review.map((item) => [String(item.questionId), item])
    );

    questions.forEach((question, index) => {
        const item = reviewMap.get(String(question._id));
        if (!item) return;

        const yourAnswer = item.selectedOption == null
            ? "Skipped"
            : question.options[item.selectedOption] ?? item.selectedOption;
        const correctAnswer =
            question.options[item.correctOption] ?? item.correctOption;

        const card = createElement("div", "", "review-item");
        card.append(
            createElement("h4", `${index + 1}. ${question.question}`),
            createElement("p", `Your answer: ${yourAnswer}`),
            createElement("p", `Correct answer: ${correctAnswer}`, "correct-answer"),
            createElement("p", `Explanation: ${item.explanation || "Not available"}`)
        );
        $("answerReview").appendChild(card);
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------- Retry ---------- */

function resetQuiz() {
    clearInterval(timerInterval);
    questions = [];
    answers = [];
    currentIndex = 0;

    $("quizResult").hidden = true;
    $("quizArea").hidden = true;
    $("quizSetup").hidden = false;
    $("setupMessage").textContent = "";
}

/* ---------- Initialization ---------- */

function init() {
    if (!localStorage.getItem("token")) {
        window.location.replace("auth.html");
        return;
    }

    if (!API_URL) {
        $("setupMessage").textContent =
            "Quiz settings are missing. Load your config file before quiz.js.";
        return;
    }

    // Pre-select quiz type from the URL, e.g. quiz.html?type=chapter-mock
    const type = new URLSearchParams(window.location.search).get("type");
    if (["practice", "chapter-mock", "full-mock"].includes(type) && $("quizType")) {
        $("quizType").value = type;
    }

    $("quizExam")?.addEventListener("change", () =>
        loadQuizFilters({ updateSubjects: true })
    );
    $("quizSubject")?.addEventListener("change", () => loadQuizFilters());

    $("startQuizBtn").addEventListener("click", startQuiz);
    $("prevBtn").addEventListener("click", () => changeQuestion(-1));
    $("nextBtn").addEventListener("click", () => changeQuestion(1));
    $("submitQuizBtn").addEventListener("click", confirmSubmit);
    $("retryQuizBtn").addEventListener("click", resetQuiz);

    loadQuizFilters({ updateExams: true, updateSubjects: true });
}

init();

/* ---------- Searchable Dropdown ---------- */

(function () {
    const css = `
    .sd { position: relative; }
    .sd select { display: none; }
    .sd-trigger { width: 100%; height: 56px; padding: 0 18px; display: flex; align-items: center;
        justify-content: space-between; border: 1.5px solid rgba(139,124,255,.35); border-radius: 16px;
        background: #171e38; color: #f4f6ff; font: 600 14px Inter, sans-serif; cursor: pointer; }
    .sd-trigger::after { content: ""; width: 8px; height: 8px; border: solid #a99aff;
        border-width: 0 2px 2px 0; transform: rotate(45deg); }
    .sd.open .sd-trigger, .sd-trigger:focus-visible { border-color: #8b7cff; outline: none;
        box-shadow: 0 0 0 4px rgba(139,124,255,.18); }
    .sd.open .sd-trigger::after { transform: rotate(225deg); }
    .sd-panel { margin-top: 8px; padding: 10px; border: 1px solid rgba(139,124,255,.35);
        border-radius: 16px; background: #121831; }
    .sd-search { box-sizing: border-box; width: 100%; height: 44px; padding: 0 14px; border-radius: 10px;
        border: 1px solid rgba(255,255,255,.12); background: #1d2447; color: #fff;
        font: 14px Inter, sans-serif; outline: none; }
    .sd-search:focus { border-color: #48b8ff; }
    .sd-list { max-height: 240px; overflow-y: auto; margin-top: 8px; scrollbar-width: thin;
        scrollbar-color: #4a4f80 transparent; }
    .sd-option { display: block; width: 100%; padding: 11px 14px; border: 0; border-radius: 10px;
        background: none; color: #d0d6ed; text-align: left; font: 14px Inter, sans-serif; cursor: pointer; }
    .sd-option:hover, .sd-option:focus-visible { background: rgba(139,124,255,.18); outline: none; }
    .sd-option.active { background: linear-gradient(110deg, #806aff, #4b9fff); color: #fff; }
    .sd-empty { margin: 0; padding: 14px; color: #9ba7c5; font-size: 13px; }
    `;
    document.head.insertAdjacentHTML("beforeend", "<style>" + css + "</style>");

    function enhance(select) {
        const box = document.createElement("div");
        box.className = "sd";
        select.before(box);
        box.innerHTML = `
            <button type="button" class="sd-trigger" aria-expanded="false"><span></span></button>
            <div class="sd-panel" hidden>
                <input type="text" class="sd-search" placeholder="Search..." aria-label="Search options">
                <div class="sd-list"></div>
            </div>`;
        box.append(select);

        const trigger = box.querySelector(".sd-trigger");
        const panel = box.querySelector(".sd-panel");
        const search = box.querySelector(".sd-search");
        const list = box.querySelector(".sd-list");

        const sync = () => {
            trigger.firstChild.textContent = select.selectedOptions[0]?.text || "Select";
            trigger.disabled = select.disabled;
        };

        const close = () => {
            panel.hidden = true;
            box.classList.remove("open");
            trigger.setAttribute("aria-expanded", "false");
        };

        const render = () => {
            const term = search.value.trim().toLowerCase();
            list.innerHTML = "";
            [...select.options]
                .filter(o => o.text.toLowerCase().includes(term))
                .forEach(o => {
                    const item = document.createElement("button");
                    item.type = "button";
                    item.className = "sd-option" + (o.selected ? " active" : "");
                    item.textContent = o.text;
                    item.onclick = () => {
                        select.value = o.value;
                        select.dispatchEvent(new Event("change", { bubbles: true }));
                        close();
                        trigger.focus();
                    };
                    list.append(item);
                });
            if (!list.children.length) {
                list.innerHTML = '<p class="sd-empty">No matches. Try another word.</p>';
            }
        };

        trigger.onclick = () => {
            if (!panel.hidden) return close();
            search.value = "";
            render();
            panel.hidden = false;
            box.classList.add("open");
            trigger.setAttribute("aria-expanded", "true");
            search.focus();
        };

        search.oninput = render;
        search.onkeydown = e => {
            if (e.key === "Enter") {
                e.preventDefault();
                list.querySelector(".sd-option")?.click();
            }
        };
        box.onkeydown = e => {
            if (e.key === "Escape") { close(); trigger.focus(); }
        };
        document.addEventListener("click", e => {
            if (!e.composedPath().includes(box)) close();
        });

        // Keep in step when your quiz code changes the options
        select.addEventListener("change", sync);
        new MutationObserver(() => { sync(); if (!panel.hidden) render(); })
            .observe(select, { childList: true, subtree: true, attributes: true });
        sync();
    }

    document.querySelectorAll(".form-group select").forEach(enhance);
})();

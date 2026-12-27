
"use strict";

/* Gov Prep Hub — Interactive Quiz */

const API_URL = window.GPH_CONFIG.QUIZ_API;

const $ = (id) => document.getElementById(id);

let questions = [];
let answers = [];
let currentIndex = 0;
let timerInterval = null;
let endTime = 0;
let startTime = 0;
let submitting = false;
let quizSettings = {};

/* ---------- Page Initialization & Live Filters ---------- */

function populateSelect(selectEl, items, defaultLabel, preferredValue = "") {
    selectEl.replaceChildren();

    if (defaultLabel !== null) {
        const defaultOpt = document.createElement("option");
        defaultOpt.value = "";
        defaultOpt.textContent = defaultLabel;
        selectEl.appendChild(defaultOpt);
    }

    items.forEach((value) => {
        const opt = document.createElement("option");
        opt.value = value;
        opt.textContent = value;
        selectEl.appendChild(opt);
    });

    if (preferredValue && items.includes(preferredValue)) {
        selectEl.value = preferredValue;
    }
}

async function loadQuizFilters({ updateExams = false, updateSubjects = false } = {}) {
    const examSelect = $("quizExam");
    const subjectSelect = $("quizSubject");
    const topicSelect = $("quizTopic");

    if (!examSelect || !subjectSelect || !topicSelect) return;

    const currentExam = examSelect.value;
    const currentSubject = subjectSelect.value;

    try {
        const params = new URLSearchParams();
        if (!updateExams && currentExam) params.set("exam", currentExam);
        if (!updateExams && !updateSubjects && currentSubject) {
            params.set("subject", currentSubject);
        }

        const response = await fetch(`${API_URL}/filters?${params}`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load quiz options.");
        }

        if (updateExams && Array.isArray(data.exams) && data.exams.length > 0) {
            let preferredExam = data.exams[0];

            try {
                const savedUser = JSON.parse(localStorage.getItem("user") || "{}");
                if (
                    savedUser.selectedExam &&
                    data.exams.includes(savedUser.selectedExam)
                ) {
                    preferredExam = savedUser.selectedExam;
                }
            } catch {
                // Keep first available exam
            }

            populateSelect(examSelect, data.exams, null, preferredExam);
            await loadQuizFilters({ updateExams: false, updateSubjects: true });
            return;
        }

        if (updateSubjects && Array.isArray(data.subjects)) {
            populateSelect(subjectSelect, data.subjects, "All Subjects");
        }

        if (Array.isArray(data.topics)) {
            populateSelect(topicSelect, data.topics, "All Topics");
        }
    } catch (error) {
        console.error("Filter loading error:", error);
        $("setupMessage").textContent =
            "Could not load quiz filters from server.";
    }
}

const savedToken = localStorage.getItem("token");

if (!savedToken) {
    window.location.replace("auth.html");
} else {
    // Pre-select quiz type from URL (e.g., quiz.html?type=chapter-mock)
    const urlParams = new URLSearchParams(window.location.search);
    const requestedType = urlParams.get("type");
    const validTypes = ["practice", "chapter-mock", "full-mock"];

    if (requestedType && validTypes.includes(requestedType) && $("quizType")) {
        $("quizType").value = requestedType;
    }

    // Load real exams, subjects, and topics from MongoDB
    loadQuizFilters({ updateExams: true, updateSubjects: true });

    $("quizExam")?.addEventListener("change", () => {
        loadQuizFilters({ updateExams: false, updateSubjects: true });
    });

    $("quizSubject")?.addEventListener("change", () => {
        loadQuizFilters({ updateExams: false, updateSubjects: false });
    });
}
/* ---------- Start Quiz ---------- */

$("startQuizBtn").addEventListener("click", startQuiz);

async function startQuiz() {
    const exam = $("quizExam").value;
    const subject = $("quizSubject").value;
    const topic = $("quizTopic").value.trim();
    const quizType = $("quizType").value;
    const duration = Number($("quizDuration").value);
    

    $("setupMessage").textContent = "";
    $("startQuizBtn").disabled = true;
    $("startQuizBtn").textContent = "Loading...";

    try {
        const params = new URLSearchParams({ exam });

        if (subject) params.set("subject", subject);
        if (topic) params.set("topic", topic);

        const response = await fetch(
            `${API_URL}/questions?${params}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Failed to load questions."
            );
        }

        if (!data.questions || data.questions.length === 0) {
            $("setupMessage").textContent =
                "No questions found. Try another subject or topic.";
            return;
        }

        questions = data.questions;
        answers = new Array(questions.length).fill(null);

        quizSettings = {
            exam,
            subject: subject || "All Subjects",
            topic: topic || "All Topics",
            quizType,
            duration
        };

        currentIndex = 0;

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
        $("startQuizBtn").disabled = false;
        $("startQuizBtn").textContent = "Start Quiz";
    }
}

/* ---------- Display Question ---------- */


function showQuestion() {
    const question = questions[currentIndex];

    $("questionNumber").textContent =
        `Question ${currentIndex + 1} of ${questions.length}`;

    $("questionText").textContent = question.question;

    const container = $("optionsContainer");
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

        const text = document.createElement("span");
        text.className = "option-text";
        text.textContent = option;

        if (radio.checked) {
            label.classList.add("selected");
        }

        radio.addEventListener("change", () => {
            answers[currentIndex] = index;

            container.querySelectorAll(".quiz-option")
                .forEach(item => item.classList.remove("selected"));

            label.classList.add("selected");
        });

        label.append(radio, text);
        container.appendChild(label);
    });

    $("prevBtn").disabled = currentIndex === 0;

    $("nextBtn").disabled =
        currentIndex === questions.length - 1;

    const progress =
        ((currentIndex + 1) / questions.length) * 100;

    $("quizProgressBar").style.width = `${progress}%`;

    // Smooth question transition
    const content = document.querySelector(".question-content");

    if (content) {
        content.classList.remove("question-enter");
        void content.offsetWidth;
        content.classList.add("question-enter");
    }
}


/* ---------- Navigation ---------- */

$("prevBtn").addEventListener("click", () => {
    if (currentIndex > 0) {
        currentIndex--;
        showQuestion();
    }
});

$("nextBtn").addEventListener("click", () => {
    if (currentIndex < questions.length - 1) {
        currentIndex++;
        showQuestion();
    }
});

/* ---------- Countdown Timer ---------- */

function startTimer() {
    clearInterval(timerInterval);

    updateTimer();

    timerInterval = setInterval(updateTimer, 1000);
}


function updateTimer() {
    const remaining = Math.max(
        0,
        Math.ceil((endTime - Date.now()) / 1000)
    );

    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;

    const timer = $("timer");

    timer.textContent =
        `${String(minutes).padStart(2, "0")}:` +
        `${String(seconds).padStart(2, "0")}`;

    // Visual warning during the final minute
    timer.classList.toggle("timer-warning", remaining <= 60);

    if (remaining <= 0) {
        clearInterval(timerInterval);
        submitQuiz();
    }
}


/* ---------- Submit Quiz ---------- */

$("submitQuizBtn").addEventListener("click", () => {
    const unanswered = answers.filter(
        answer => answer === null
    ).length;

    const message = unanswered > 0
        ? `You have ${unanswered} unanswered questions. Submit anyway?`
        : "Are you sure you want to submit the quiz?";

    if (confirm(message)) {
        submitQuiz();
    }
});

async function submitQuiz() {
    if (submitting) return;

    const token = localStorage.getItem("token");

    if (!token) {
        clearInterval(timerInterval);

        alert("Please log in to save your quiz result.");
        return;
    }

    submitting = true;
    clearInterval(timerInterval);

    $("submitQuizBtn").disabled = true;
    $("submitQuizBtn").textContent = "Submitting...";

    const timeTaken = Math.min(
        quizSettings.duration,
        Math.floor((Date.now() - startTime) / 1000)
    );

    const payload = {
    exam: quizSettings.exam,
    subject: quizSettings.subject,
    chapter: quizSettings.topic,
    quizType: quizSettings.quizType,
    timeTaken,
    answers: questions.map((question, index) => ({
        questionId: question._id,
                selectedOption: answers[index]
    }))
};

    try {
        const response = await fetch(`${API_URL}/submit`, {
            method: "POST",

            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },

            body: JSON.stringify(payload)
        });

               if (response.status === 401) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            alert("Your login session expired. Please sign in again.");
            window.location.replace("auth.html");
            return;
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Failed to save result."
            );
        }

        showResult(data);

    } catch (error) {
        alert(error.message);

        if (Date.now() < endTime) {
            startTimer();
        }

    } finally {
        submitting = false;
        $("submitQuizBtn").disabled = false;
        $("submitQuizBtn").textContent = "Submit Quiz";
    }
}

/* ---------- Display Results ---------- */

function showResult(data) {
    const result = data.result;

    $("quizArea").hidden = true;
    $("quizResult").hidden = false;

    $("resultDetails").replaceChildren();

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
    const card = document.createElement("div");

    card.className = "result-stat";

    const heading = document.createElement("span");
    heading.textContent = label;

    const resultValue = document.createElement("strong");
    resultValue.textContent = value;

    card.append(heading, resultValue);

    $("resultDetails").appendChild(card);
});

    $("answerReview").replaceChildren();

    const heading = document.createElement("h3");
    heading.textContent = "Answer Review";
    $("answerReview").appendChild(heading);

    const reviewMap = new Map(
        data.review.map(item => [
            String(item.questionId),
            item
        ])
    );

    questions.forEach((question, index) => {
        const item = reviewMap.get(String(question._id));

        if (!item) return;

        const card = document.createElement("div");
        card.className = "review-item";

        const title = document.createElement("h4");
        title.textContent =
            `${index + 1}. ${question.question}`;

        const selected = document.createElement("p");
selected.textContent = item.selectedOption == null
    ? "Your answer: Skipped"
    : `Your answer: ${question.options[item.selectedOption] ?? item.selectedOption}`;

        const correct = document.createElement("p");
        correct.className = "correct-answer";
        correct.textContent =
            `Correct answer: ${question.options[item.correctOption]}`;

        const explanation = document.createElement("p");
        explanation.textContent =
            `Explanation: ${item.explanation}`;

        card.append(title, selected, correct, explanation);

        $("answerReview").appendChild(card);
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------- Retry Quiz ---------- */

$("retryQuizBtn").addEventListener("click", () => {
    clearInterval(timerInterval);

    questions = [];
    answers = [];
    currentIndex = 0;

    $("quizResult").hidden = true;
    $("quizArea").hidden = true;
    $("quizSetup").hidden = false;
    $("setupMessage").textContent = "";
});

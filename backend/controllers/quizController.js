"use strict";

const mongoose = require("mongoose");
const Question = require("../models/Question");
const QuizResult = require("../models/QuizResult");

function shuffleArray(items) {
    const shuffled = [...items];

    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled;
}

// Get available exams, subjects, and topics from MongoDB
const getQuizFilters = async (req, res) => {
    try {
        const { exam, subject } = req.query;

        const exams = (await Question.distinct("exam"))
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b));

        const subjectFilter = {};
        if (typeof exam === "string" && exam.trim()) {
            subjectFilter.exam = exam.trim();
        }

        const subjects = (await Question.distinct("subject", subjectFilter))
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b));

        const topicFilter = { ...subjectFilter };
        if (typeof subject === "string" && subject.trim()) {
            topicFilter.subject = subject.trim();
        }

        const topics = (await Question.distinct("topic", topicFilter))
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b));

        return res.status(200).json({
            exams,
            subjects,
            topics
        });
    } catch (error) {
        console.error("Failed to load quiz filters:", error);

        return res.status(500).json({
            message: "Failed to load quiz filters"
        });
    }
};

// Get quiz questions (answers remain hidden)
const getQuizQuestions = async (req, res) => {
    try {
        const { exam, subject, topic, limit } = req.query;

        if (typeof exam !== "string" || !exam.trim()) {
            return res.status(400).json({
                message: "Exam is required"
            });
        }

        const filter = { exam: exam.trim() };

        if (typeof subject === "string" && subject.trim()) {
            filter.subject = subject.trim();
        }

        if (typeof topic === "string" && topic.trim()) {
            filter.topic = topic.trim();
        }

        const questions = await Question.find(filter)
            .select("exam subject chapter topic question options difficulty")
            .lean();

        let selected = shuffleArray(questions);

        const parsedLimit = Number.parseInt(limit, 10);
        if (Number.isInteger(parsedLimit) && parsedLimit > 0) {
            selected = selected.slice(0, Math.min(parsedLimit, 50));
        }

        return res.status(200).json({
            count: selected.length,
            questions: selected
        });
    } catch (error) {
        console.error("Failed to load quiz questions:", error);

        return res.status(500).json({
            message: "Failed to load quiz questions"
        });
    }
};

// Submit quiz and save result
const submitQuiz = async (req, res) => {
    try {
        const {
            exam,
            subject,
            chapter,
            quizType,
            answers,
            timeTaken
        } = req.body || {};

        if (
            typeof exam !== "string" ||
            !exam.trim() ||
            !Array.isArray(answers) ||
            answers.length === 0
        ) {
            return res.status(400).json({
                message: "Exam and answers are required"
            });
        }

        const cleanExam = exam.trim();
        const cleanSubject =
            typeof subject === "string" && subject.trim()
                ? subject.trim()
                : "All Subjects";
        const cleanChapter =
            typeof chapter === "string" && chapter.trim()
                ? chapter.trim()
                : "All Topics";

        const questionIds = answers.map((item) => String(item?.questionId || ""));

        if (questionIds.some((id) => !mongoose.isValidObjectId(id))) {
            return res.status(400).json({
                message: "Invalid question ID provided"
            });
        }

        if (new Set(questionIds).size !== questionIds.length) {
            return res.status(400).json({
                message: "Duplicate questions are not allowed"
            });
        }

        const filter = {
            _id: { $in: questionIds },
            exam: cleanExam
        };

        if (cleanSubject !== "All Subjects") {
            filter.subject = cleanSubject;
        }

        if (cleanChapter !== "All Topics") {
            filter.topic = cleanChapter;
        }

        const questions = await Question.find(filter)
            .select("+answer +explanation")
            .lean();

        if (questions.length !== answers.length) {
            return res.status(400).json({
                message: "Invalid quiz questions"
            });
        }

        let correctAnswers = 0;
        let wrongAnswers = 0;
        let skippedQuestions = 0;

        const answerMap = new Map(
            answers.map((item) => [
                String(item.questionId),
                item.selectedOption
            ])
        );

        const review = questions.map((question) => {
            const selected = answerMap.get(String(question._id));

            const isCorrect =
                (Number.isInteger(selected) && selected === question.answer) ||
                (typeof selected === "string" &&
                    selected === question.options[question.answer]);

            if (selected === null || selected === undefined) {
                skippedQuestions++;
            } else if (isCorrect) {
                correctAnswers++;
            } else {
                wrongAnswers++;
            }

            return {
                questionId: question._id,
                selectedOption: selected,
                correctOption: question.answer,
                explanation: question.explanation
            };
        });

        const totalQuestions = questions.length;
        const accuracy = Number(
            ((correctAnswers / totalQuestions) * 100).toFixed(2)
        );
        const score = correctAnswers;

        const result = await QuizResult.create({
            userId: req.userId,
            exam: cleanExam,
            subject: cleanSubject,
            chapter: cleanChapter,
            quizType: quizType || "practice",
            totalQuestions,
            correctAnswers,
            wrongAnswers,
            skippedQuestions,
            score,
            accuracy,
            timeTaken:
                typeof timeTaken === "number" && timeTaken >= 0
                    ? timeTaken
                    : 0
        });

        return res.status(201).json({
            message: "Quiz result saved successfully",
            result,
            review
        });
    } catch (error) {
        console.error("Quiz submission error:", error);

        return res.status(500).json({
            message: "Failed to save quiz result"
        });
    }
};

module.exports = {
    getQuizFilters,
    getQuizQuestions,
    submitQuiz
};
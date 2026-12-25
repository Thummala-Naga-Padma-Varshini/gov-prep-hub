const express = require("express");
const router = express.Router();

const {
    getQuizFilters,
    getQuizQuestions,
    submitQuiz
} = require("../controllers/quizController");

const authMiddleware = require("../middleware/authMiddleware");
const QuizResult = require("../models/QuizResult");

// Get available exams, subjects, and topics
router.get("/filters", getQuizFilters);

// Get quiz questions
router.get("/questions", getQuizQuestions);

// Submit quiz and save result
router.post("/submit", authMiddleware, submitQuiz);

// Get logged-in user's quiz results
router.get("/results", authMiddleware, async (req, res) => {
    try {
        const results = await QuizResult.find({
            userId: req.userId
        }).sort({ createdAt: -1 });

        return res.status(200).json({
            count: results.length,
            results
        });

    } catch (error) {
        return res.status(500).json({
            message: "Failed to fetch quiz results"
        });
    }
});

module.exports = router;
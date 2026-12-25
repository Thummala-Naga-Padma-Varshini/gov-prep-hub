const mongoose = require("mongoose");

const quizResultSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    exam: {
        type: String,
        required: true
    },

    subject: {
        type: String,
        required: true
    },

    chapter: {
        type: String,
        required: true
    },

    quizType: {
        type: String,
        enum: ["practice", "chapter-mock", "full-mock"],
        default: "practice"
    },

    totalQuestions: {
        type: Number,
        required: true
    },

    correctAnswers: {
        type: Number,
        default: 0
    },

    wrongAnswers: {
        type: Number,
        default: 0
    },

    skippedQuestions: {
        type: Number,
        default: 0
    },

    score: {
        type: Number,
        default: 0
    },

    accuracy: {
        type: Number,
        default: 0
    },

    timeTaken: {
        type: Number,
        default: 0
    }

}, { timestamps: true });

module.exports = mongoose.model(
    "QuizResult",
    quizResultSchema
);
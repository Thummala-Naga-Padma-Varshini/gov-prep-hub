const mongoose = require("mongoose");

const arenaMatchResultSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true
    },

    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudyRoom",
      required: true
    },

    roomCode: {
      type: String,
      required: true,
      uppercase: true
    },

    exam: {
      type: String,
      required: true,
      default: "SSC CHSL"
    },

    subject: {
      type: String,
      required: true
    },

    player: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    playerName: {
      type: String,
      required: true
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
  },
  { timestamps: true }
);

arenaMatchResultSchema.index(
  { matchId: 1, player: 1 },
  { unique: true }
);

arenaMatchResultSchema.index({ player: 1, createdAt: -1 });

module.exports = mongoose.model(
  "ArenaMatchResult",
  arenaMatchResultSchema
);
const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    exam: {
      type: String,
      required: true,
      trim: true
    },
    subject: {
      type: String,
      required: true,
      trim: true
    },
    chapter: {
      type: String,
      trim: true
    },
    topic: {
      type: String,
      required: true,
      trim: true
    },
    question: {
      type: String,
      required: true,
      trim: true
    },
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (options) =>
          options.length === 4 &&
          options.every((option) => option.trim().length > 0),
        message: "Exactly 4 non-empty options are required."
      }
    },
    answer: {
      type: Number,
      required: true,
      min: 0,
      max: 3,
      validate: Number.isInteger,
      select: false
    },
    explanation: {
      type: String,
      required: true,
      select: false
    },
    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard"]
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Question", questionSchema);
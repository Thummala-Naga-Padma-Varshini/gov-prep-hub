const mongoose = require("mongoose");

const dailyGoalSchema = new mongoose.Schema(
  {
    date: {
      type: String,          // "YYYY-MM-DD"
      required: true
    },
    chapters: { type: Boolean, default: false },
    quiz: { type: Boolean, default: false },
    revise: { type: Boolean, default: false },
    ca: { type: Boolean, default: false }
  },
  { _id: false }            // no need for separate _id on each daily entry
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true
    },

    selectedExam: {
      type: String,
      default: ""
    },

    // Editable Goals
    goals: {
      job: { type: String, default: "" },
      start: { type: String, default: "" },
      date: { type: String, default: "" },
      daily: { type: String, default: "" }
    },

    // Progress / Statistics
    studyHours: { type: Number, default: 0, min: 0 },
    completedTopics: { type: Number, default: 0, min: 0 },
    quizCount: { type: Number, default: 0, min: 0 },
    mocks: { type: Number, default: 0, min: 0 },
    accuracy: { type: Number, default: 0, min: 0, max: 100 },
    best: { type: Number, default: 0, min: 0 },
    activity: {
      type: [Number],
      default: () => [0, 0, 0, 0, 0, 0, 0],
      validate: {
        validator: (v) => v.length === 7,
        message: "Activity array must contain exactly 7 numbers"
      }
    },
    completion: { type: Number, default: 0, min: 0, max: 100 },

    // Daily Goals (embedded)
    dailyGoals: [dailyGoalSchema]
  },
  { timestamps: true }
);

// Helpful index for faster daily goal lookups
userSchema.index({ "dailyGoals.date": 1 });

module.exports = mongoose.model("User", userSchema);
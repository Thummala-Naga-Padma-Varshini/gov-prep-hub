
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/User");

const router = express.Router();

// Register a new user
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body || {};

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "All fields are required"
      });
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password) {
      return res.status(400).json({
        message: "All fields are required"
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        message: "Please enter a valid email address"
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must contain at least 8 characters"
      });
    }

    const existingUser = await User.findOne({ email: cleanEmail });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword
    });

    res.status(201).json({
      message: "Registration successful",
      userId: user._id
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    console.error("Registration error:", error);
    res.status(500).json({
      message: "Registration failed"
    });
  }
});

// Login an existing user
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({
        message: "Email and password are required"
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      return res.status(400).json({
        message: "Email and password are required"
      });
    }

    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    const validPassword = await bcrypt.compare(
      password,
      user.password
    );

    if (!validPassword) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        selectedExam: user.selectedExam
      }
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      message: "Login failed"
    });
  }
});
const authMiddleware = require("../middleware/authMiddleware");

// Save selected exam
router.put("/update-exam", authMiddleware, async (req, res) => {
  try {
    const { selectedExam } = req.body;

    if (
      typeof selectedExam !== "string" ||
      !selectedExam.trim()
    ) {
      return res.status(400).json({
        message: "Valid exam selection is required"
      });
    }

    const user = await User.findByIdAndUpdate(
      req.userId,
      { selectedExam: selectedExam.trim() },
      { returnDocument: "after", runValidators: true }
    ).select("name email selectedExam");

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    res.json({
      message: "Exam saved successfully",
      selectedExam: user.selectedExam
    });

  } catch (error) {
    res.status(500).json({
      message: "Failed to save selected exam"
    });
  }
});


// SAVE DASHBOARD PROGRESS
router.put("/progress", authMiddleware, async (req, res) => {
    try {
        const allowedFields = [
            "studyHours",
            "completedTopics",
            "quizCount",
            "mocks",
            "accuracy",
            "best",
            "activity",
            "completion"
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No progress data provided"
            });
        }

        for (const field of [
            "studyHours",
            "completedTopics",
            "quizCount",
            "mocks",
            "accuracy",
            "best",
            "completion"
        ]) {
            if (
                updates[field] !== undefined &&
                (
                    typeof updates[field] !== "number" ||
                    !Number.isFinite(updates[field]) ||
                    updates[field] < 0
                )
            ) {
                return res.status(400).json({
                    message: `Invalid value for ${field}`
                });
            }
        }

        if (
            updates.accuracy !== undefined &&
            updates.accuracy > 100
        ) {
            return res.status(400).json({
                message: "Accuracy cannot exceed 100"
            });
        }

        if (
            updates.completion !== undefined &&
            updates.completion > 100
        ) {
            return res.status(400).json({
                message: "Completion cannot exceed 100"
            });
        }

        if (
            updates.activity !== undefined &&
            (
                !Array.isArray(updates.activity) ||
                updates.activity.length !== 7 ||
                updates.activity.some(
                    value =>
                        typeof value !== "number" ||
                        !Number.isFinite(value) ||
                        value < 0
                )
            )
        ) {
            return res.status(400).json({
                message: "Activity must contain 7 non-negative numbers"
            });
        }

        const user = await User.findByIdAndUpdate(
            req.userId,
            { $set: updates },
            {
                returnDocument: "after",
                runValidators: true
            }
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json({
            message: "Progress saved successfully",
            progress: user
        });

    } catch (error) {
        console.error("Progress update error:", error);

        res.status(500).json({
            message: "Failed to save progress"
        });
    }
});


// GET DASHBOARD PROGRESS
router.get("/progress", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.userId)
            .select("-password");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json({
            message: "Progress retrieved successfully",
            progress: user
        });

    } catch (error) {
        console.error("Progress retrieval error:", error);

        res.status(500).json({
            message: "Failed to retrieve progress"
        });
    }
});

/* ---------- SAVE EDITABLE GOALS ---------- */

router.put("/goals", authMiddleware, async (req, res) => {
    try {
        const allowedFields = [
            "job",
            "start",
            "date",
            "daily"
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                if (typeof req.body[field] !== "string") {
                    return res.status(400).json({
                        message: `Invalid value for ${field}`
                    });
                }

                updates[`goals.${field}`] =
                    req.body[field].trim();
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No goal data provided"
            });
        }

        const user = await User.findByIdAndUpdate(
            req.userId,
            { $set: updates },
            {
                returnDocument: "after",
                runValidators: true
            }
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json({
            message: "Goals saved successfully",
            goals: user.goals
        });

    } catch (error) {
        console.error("Goals saving error:", error);

        res.status(500).json({
            message: "Failed to save goals"
        });
    }
});


/* ---------- SAVE DAILY GOAL CHECKBOXES ---------- */

router.put("/daily-goals", authMiddleware, async (req, res) => {
    try {
        const { date, chapters, quiz, revise, ca } = req.body;

        if (
            typeof date !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(date)
        ) {
            return res.status(400).json({
                message: "A valid date is required"
            });
        }

        const checkboxValues = {
            chapters,
            quiz,
            revise,
            ca
        };

        const updates = {};

        for (const [key, value] of Object.entries(checkboxValues)) {
            if (value !== undefined) {
                if (typeof value !== "boolean") {
                    return res.status(400).json({
                        message: `Invalid value for ${key}`
                    });
                }

                updates[key] = value;
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No daily goal values provided"
            });
        }

        const user = await User.findById(req.userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        let dailyRecord = user.dailyGoals.find(
            item => item.date === date
        );

        if (!dailyRecord) {
    user.dailyGoals.push({
        date,
        chapters: false,
        quiz: false,
        revise: false,
        ca: false
    });

    dailyRecord = user.dailyGoals[
        user.dailyGoals.length - 1
    ];
}

        Object.assign(dailyRecord, updates);

        await user.save();

        res.json({
            message: "Daily goals saved successfully",
            dailyGoal: dailyRecord
        });

    } catch (error) {
        console.error("Daily goals saving error:", error);

        res.status(500).json({
            message: "Failed to save daily goals"
        });
    }
});


/* ---------- GET SAVED GOALS AND DAILY RECORDS ---------- */

router.get("/goals", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.userId)
                        .select("goals dailyGoals selectedExam");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json({
            message: "Goals retrieved successfully",
            goals: user.goals,
            dailyGoals: user.dailyGoals,
            selectedExam: user.selectedExam
        });

    } catch (error) {
        console.error("Goals retrieval error:", error);

        res.status(500).json({
            message: "Failed to retrieve goals"
        });
    }
});

module.exports = router;

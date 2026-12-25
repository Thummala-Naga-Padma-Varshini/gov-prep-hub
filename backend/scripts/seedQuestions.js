
require("dotenv").config({
    path: require("path").resolve(__dirname, "../../.env")
});

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Question = require("../models/Question");
const questions = require("../../questions");

const seedQuestions = async () => {
    try {
        await connectDB();

        if (!Array.isArray(questions) || questions.length === 0) {
            throw new Error("Question bank is empty or invalid.");
        }

        let inserted = 0;
        let updated = 0;

        for (const item of questions) {
            const {
                exam,
                subject,
                topic,
                question,
                options,
                answer,
                explanation
            } = item;

            if (
                !exam ||
                !subject ||
                !topic ||
                !question ||
                !Array.isArray(options) ||
                options.length !== 4 ||
                !Number.isInteger(answer) ||
                answer < 0 ||
                answer > 3 ||
                !explanation
            ) {
                throw new Error(`Invalid question: ${question || "Unknown"}`);
            }

            const result = await Question.updateOne(
                { exam, subject, topic, question },
                {
                    $set: {
                        options,
                        answer,
                        explanation
                    },
                    $setOnInsert: {
                        exam,
                        subject,
                        topic,
                        question
                    }
                },
                { upsert: true }
            );

            if (result.upsertedCount > 0) {
                inserted++;
                console.log(`Imported: ${question}`);
            } else if (result.modifiedCount > 0) {
                updated++;
                console.log(`Updated: ${question}`);
            } else {
                console.log(`Already up to date: ${question}`);
            }
        }

        const total = await Question.countDocuments({
            exam: "SSC CHSL"
        });

        console.log("\nQuestion bank import completed!");
        console.log("New questions:", inserted);
        console.log("Updated questions:", updated);
        console.log("Total SSC CHSL questions in MongoDB:", total);

    } catch (error) {
        console.error("Import failed:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

seedQuestions();
